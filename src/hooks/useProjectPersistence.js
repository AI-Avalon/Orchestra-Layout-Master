import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  SVG_BASE,
  MAX_FILE_BYTES,
  MAX_UNDERLAY_EDGE,
  DEFAULT_BG_COLOR,
  DEFAULT_PROJECT_NAME,
} from '../constants/layout';
import { generateId } from '../utils/id';
import {
  API_TOKEN_KEY,
  THEME_KEY,
  CURRENT_PROJECT_KEY,
  safeGet,
  safeSet,
  safeSessionGet,
  safeSessionSet,
  getLocalProjectsList,
  saveLocalProject,
  removeLocalProject,
} from '../utils/storage';
import { validateProjectData, isValidProjectId } from '../utils/validation';
import { parseManifest } from '../utils/manifest';
import { classifyUnderlayFile, compressImage, pdfToImage } from '../utils/media';
import {
  exportToPPTX,
  exportToExcel,
  exportToPDF,
  exportToJPEG,
  exportToPNG,
} from '../utils/exporters';

const AUTOSAVE_INTERVAL_MS = 180000;

function isJsonResponse(res) {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

function nextAnimationFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

export function useProjectPersistence({
  elsRef,
  replaceAllElements,
  clearSelection,
  notify,
  stageRef,
  bgRectRef,
  gridNodeRef,
}) {
  const [pid, setPid] = useState(() => {
    const urlId = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('id')
      : null;
    if (urlId && isValidProjectId(urlId)) return urlId;
    const savedId = safeGet(CURRENT_PROJECT_KEY);
    if (savedId && isValidProjectId(savedId)) return savedId;
    return generateId();
  });

  const [pname, setPnameRaw] = useState(DEFAULT_PROJECT_NAME);
  const [bg, setBgRaw] = useState(null);
  const [bgOp, setBgOpRaw] = useState(0.4);
  const [bgColor, setBgColorRaw] = useState(DEFAULT_BG_COLOR);
  const [snap, setSnapRaw] = useState(false);
  const [showLabelBg, setShowLabelBgRaw] = useState(true);
  const [theme, setTheme] = useState(() => safeGet(THEME_KEY, 'light') || 'light');
  const [apiToken, setApiTokenState] = useState(() => safeSessionGet(API_TOKEN_KEY, '') || '');

  const [dirty, setDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('処理中…');
  const [manifest, setManifest] = useState(null);
  const [localProjects, setLocalProjects] = useState(() => getLocalProjectsList());
  const [cloudProjects, setCloudProjects] = useState([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(null);

  const suppressDirtyRef = useRef(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const apiTokenRef = useRef(apiToken);
  apiTokenRef.current = apiToken;

  const { folders: assets, flat: allAssets } = useMemo(
    () => parseManifest(manifest),
    [manifest]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme;
    }
    safeSet(THEME_KEY, theme);
  }, [theme]);

  const setApiToken = useCallback((nextToken) => {
    const normalized = typeof nextToken === 'string' ? nextToken : '';
    apiTokenRef.current = normalized;
    setApiTokenState(normalized);
    safeSessionSet(API_TOKEN_KEY, normalized);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const markDirty = useCallback(() => {
    if (suppressDirtyRef.current) return;
    setDirty(true);
  }, []);

  const setPname = useCallback((val) => {
    setPnameRaw(val);
    markDirty();
  }, [markDirty]);

  const setBg = useCallback((val) => {
    setBgRaw(val);
    markDirty();
  }, [markDirty]);

  const clearBg = useCallback(() => {
    setBgRaw(null);
    markDirty();
  }, [markDirty]);

  const setBgOp = useCallback((val) => {
    setBgOpRaw(val);
    markDirty();
  }, [markDirty]);

  const setBgColor = useCallback((val) => {
    setBgColorRaw(val);
    markDirty();
  }, [markDirty]);

  const setSnap = useCallback((val) => {
    setSnapRaw(val);
    markDirty();
  }, [markDirty]);

  const toggleSnap = useCallback(() => {
    setSnapRaw((prev) => !prev);
    markDirty();
  }, [markDirty]);

  const setShowLabelBg = useCallback((val) => {
    setShowLabelBgRaw(val);
    markDirty();
  }, [markDirty]);

  const getApiHeaders = useCallback((extra = {}) => {
    const headers = { ...extra };
    const token = apiTokenRef.current?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, []);

  const refreshLocalProjects = useCallback(() => {
    setLocalProjects(getLocalProjectsList());
  }, []);

  const refreshCloudProjects = useCallback(async () => {
    setCloudLoading(true);
    try {
      const res = await fetch('/api/list', { headers: getApiHeaders() });
      if (!res.ok || !isJsonResponse(res)) {
        setCloudAvailable(false);
        return false;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setCloudProjects(data);
        setCloudAvailable(true);
        return true;
      }
      setCloudAvailable(false);
      return false;
    } catch {
      setCloudAvailable(false);
      return false;
    } finally {
      setCloudLoading(false);
    }
  }, [getApiHeaders]);

  const save = useCallback(async (silent = false) => {
    if (!silent) {
      setBusyLabel('保存中…');
      setBusy(true);
    }

    try {
      const data = {
        id: pid,
        name: pname,
        elements: elsRef.current,
        bgImage: bg,
        bgOpacity: bgOp,
        bgColor,
        timestamp: new Date().toISOString(),
        settings: { showLabelBg, snap },
      };

      let localOk = false;
      let quotaExceeded = false;
      try {
        const localRes = saveLocalProject(data);
        if (typeof localRes === 'object' && localRes !== null) {
          localOk = !!localRes.ok;
          quotaExceeded = !!localRes.quotaExceeded;
        } else {
          localOk = !!localRes;
        }
      } catch (err) {
        if (err?.name === 'QuotaExceededError' || err?.code === 22) {
          quotaExceeded = true;
        }
      }
      refreshLocalProjects();

      let cloudOk = false;
      let status = 0;
      try {
        const res = await fetch('/api/save', {
          method: 'POST',
          headers: getApiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(data),
        });
        status = res.status;
        if (res.ok && isJsonResponse(res)) {
          const json = await res.json();
          cloudOk = !!json?.ok;
        }
      } catch {
        cloudOk = false;
      }

      if (cloudOk) {
        setDirty(false);
        setCloudAvailable(true);
        setLastSaved(new Date());
        safeSet(CURRENT_PROJECT_KEY, pid);
        window.history.replaceState({}, '', `?id=${encodeURIComponent(pid)}`);
        if (!silent) {
          notify?.(
            quotaExceeded
              ? 'クラウドに保存しました（端末の保存容量が上限に達しています）'
              : '保存しました'
          );
        }
        return true;
      }

      if (status === 401) {
        setCloudAvailable(false);
        if (!silent) notify?.('認証エラー: APIトークンを確認してください', 'err');
      } else if (status === 409) {
        if (!silent) notify?.('保存が競合しました。再読み込みして確認してください', 'err');
      } else if (status === 413) {
        if (!silent) notify?.('データサイズが上限を超えています', 'err');
      } else {
        setCloudAvailable(false);
        if (!silent) {
          if (quotaExceeded) {
            notify?.('保存に失敗しました（クラウド未接続・端末の保存容量不足）', 'err');
          } else if (localOk) {
            notify?.('GitHub保存に失敗（この端末には一時保存済）。接続設定を確認してください。', 'err');
          } else {
            notify?.('保存に失敗しました', 'err');
          }
        }
      }
      return false;
    } catch {
      if (!silent) notify?.('保存エラー', 'err');
      return false;
    } finally {
      if (!silent) setBusy(false);
    }
  }, [pid, pname, elsRef, bg, bgOp, bgColor, showLabelBg, snap, getApiHeaders, refreshLocalProjects, notify]);

  const saveRef = useRef(save);
  saveRef.current = save;

  const loadProject = useCallback(async (id, { closeModal } = {}) => {
    const trimmed = typeof id === 'string' ? id.trim() : '';
    if (!trimmed || !isValidProjectId(trimmed)) {
      notify?.('無効なプロジェクトIDです', 'err');
      return false;
    }

    setBusyLabel('読み込み中…');
    setBusy(true);
    try {
      let raw = null;

      try {
        const res = await fetch(`/api/load?id=${encodeURIComponent(trimmed)}`, {
          headers: getApiHeaders(),
        });
        if (res.ok && isJsonResponse(res)) {
          raw = await res.json();
          setCloudAvailable(true);
        } else if (res.status === 401) {
          setCloudAvailable(false);
        }
      } catch {
        // Fallback to local storage
      }

      if (!raw) {
        const localStr = safeGet(`olm-project-${trimmed}`);
        if (typeof localStr === 'string' && localStr) {
          try {
            raw = JSON.parse(localStr);
          } catch {
            raw = null;
          }
        }
      }

      if (!raw) {
        notify?.('プロジェクトが見つかりません', 'err');
        return false;
      }

      let validated;
      try {
        validated = validateProjectData(raw);
      } catch {
        validated = null;
      }

      if (!validated) {
        notify?.('プロジェクトデータの形式が不正です', 'err');
        return false;
      }

      const targetId = validated.id || trimmed;
      const targetName = validated.name || DEFAULT_PROJECT_NAME;

      suppressDirtyRef.current = true;
      replaceAllElements(validated.elements || []);
      setBgRaw(validated.bgImage || null);
      setBgOpRaw(validated.bgOpacity ?? 0.4);
      setBgColorRaw(validated.bgColor || DEFAULT_BG_COLOR);
      setPnameRaw(targetName);
      setPid(targetId);
      if (validated.settings) {
        setShowLabelBgRaw(validated.settings.showLabelBg ?? true);
        setSnapRaw(validated.settings.snap ?? false);
      }
      setDirty(false);
      setLastSaved(validated.timestamp ? new Date(validated.timestamp) : null);
      safeSet(CURRENT_PROJECT_KEY, targetId);
      window.history.replaceState({}, '', `?id=${encodeURIComponent(targetId)}`);
      closeModal?.();
      notify?.(`「${targetName}」を開きました`);
      queueMicrotask(() => {
        suppressDirtyRef.current = false;
      });
      return true;
    } catch {
      notify?.('読込エラー', 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }, [getApiHeaders, notify, replaceAllElements]);

  const loadProjectRef = useRef(loadProject);
  loadProjectRef.current = loadProject;

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${SVG_BASE}/manifest.json`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setManifest(data);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          console.error('Failed to load manifest:', err);
        }
      });

    fetch('/api/list?check=1', {
      headers: getApiHeaders(),
      signal: controller.signal,
    })
      .then((res) => {
        setCloudAvailable(res.ok && isJsonResponse(res));
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setCloudAvailable(false);
        }
      });

    const urlId = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('id')
      : null;
    if (urlId) {
      loadProjectRef.current(urlId);
    }

    return () => controller.abort();
  }, [getApiHeaders]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (elsRef.current.length > 0 && dirtyRef.current) {
        saveRef.current(true);
      }
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [elsRef]);

  const deleteProject = useCallback(async (id, source) => {
    if (!id || !isValidProjectId(id)) {
      notify?.('無効なプロジェクトIDです', 'err');
      return false;
    }

    let cloudDeleted = true;
    if (source === 'cloud') {
      try {
        const res = await fetch(`/api/delete?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getApiHeaders(),
        });
        if (res.ok) {
          setCloudProjects((prev) => prev.filter((item) => item.id !== id));
          notify?.('クラウドから削除しました');
        } else if (res.status === 401) {
          cloudDeleted = false;
          notify?.('認証エラー: APIトークンを確認してください', 'err');
        } else if (res.status === 409) {
          cloudDeleted = false;
          notify?.('削除が競合しました。再読み込みしてください', 'err');
        } else {
          cloudDeleted = false;
          notify?.('クラウドからの削除に失敗しました', 'err');
        }
      } catch {
        cloudDeleted = false;
        notify?.('クラウドからの削除に失敗しました', 'err');
      }
    }

    removeLocalProject(id);
    refreshLocalProjects();
    if (source === 'local') {
      notify?.('ローカル保存を削除しました');
    }

    return cloudDeleted;
  }, [getApiHeaders, notify, refreshLocalProjects]);

  const shareProject = useCallback(async () => {
    const ok = await save(true);
    const url = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(pid)}`;

    if (!ok) {
      notify?.('保存に失敗したため共有リンクを作成できませんでした', 'err');
      return { ok: false, copied: false, url };
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        notify?.('共有リンクをコピーしました');
        return { ok: true, copied: true, url };
      }
    } catch {
      // Fallback handled by caller dialog
    }

    return { ok: true, copied: false, url };
  }, [save, pid, notify]);

  const createNewProject = useCallback(() => {
    const nextId = generateId();
    suppressDirtyRef.current = true;
    setPid(nextId);
    setPnameRaw(DEFAULT_PROJECT_NAME);
    replaceAllElements([]);
    setBgRaw(null);
    setBgOpRaw(0.4);
    setBgColorRaw(DEFAULT_BG_COLOR);
    setDirty(false);
    setLastSaved(null);
    safeSet(CURRENT_PROJECT_KEY, nextId);
    window.history.replaceState({}, '', `?id=${encodeURIComponent(nextId)}`);
    notify?.('新規プロジェクトを作成しました');
    queueMicrotask(() => {
      suppressDirtyRef.current = false;
    });
  }, [notify, replaceAllElements]);

  const resetCanvas = useCallback(() => {
    suppressDirtyRef.current = true;
    replaceAllElements([]);
    setBgRaw(null);
    setBgOpRaw(0.4);
    setBgColorRaw(DEFAULT_BG_COLOR);
    setDirty(false);
    notify?.('キャンバスをリセットしました');
    queueMicrotask(() => {
      suppressDirtyRef.current = false;
    });
  }, [notify, replaceAllElements]);

  const importUnderlayFile = useCallback(async (file) => {
    if (!file) return false;
    if (file.size > MAX_FILE_BYTES) {
      notify?.('15MB制限を超えています', 'err');
      return false;
    }

    const kind = classifyUnderlayFile(file);
    if (kind !== 'pdf' && kind !== 'image') {
      notify?.('画像またはPDFファイルのみ対応しています', 'err');
      return false;
    }

    setBusyLabel('下絵を読み込み中…');
    setBusy(true);
    try {
      const dataUrl = kind === 'pdf'
        ? await pdfToImage(file, MAX_UNDERLAY_EDGE)
        : await compressImage(file, MAX_UNDERLAY_EDGE);
      if (dataUrl) {
        setBgRaw(dataUrl);
        setBgOpRaw(0.4);
        markDirty();
        notify?.('下絵を読み込みました');
        return true;
      }
      notify?.('下絵の読み込みに失敗しました', 'err');
      return false;
    } catch (err) {
      notify?.(`読込失敗: ${err?.message || '不明なエラー'}`, 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }, [markDirty, notify]);

  const exportAs = useCallback(async (type, options = {}) => {
    setBusyLabel(`${type} を書き出し中…`);
    setBusy(true);

    const bgRect = bgRectRef?.current;
    const gridNode = gridNodeRef?.current;
    const prevBgVisible = bgRect ? bgRect.visible() : null;
    const prevGridVisible = gridNode ? gridNode.visible() : null;

    const isTransparentPng = type === 'PNG' && !!options.transparent;
    const hideGrid = options.includeGrid !== undefined
      ? !options.includeGrid
      : isTransparentPng;

    try {
      clearSelection?.();

      if (isTransparentPng && bgRect) {
        bgRect.visible(false);
        bgRect.getLayer()?.batchDraw();
      }
      if (hideGrid && gridNode) {
        gridNode.visible(false);
        gridNode.getLayer()?.batchDraw();
      }

      await nextAnimationFrame();
      await nextAnimationFrame();

      if (type === 'PPTX') {
        await exportToPPTX(stageRef, pname, elsRef.current, bg, bgColor);
      } else if (type === 'PDF') {
        await exportToPDF(stageRef, pname);
      } else if (type === 'JPG' || type === 'JPEG') {
        await exportToJPEG(stageRef, pname);
      } else if (type === 'PNG') {
        await exportToPNG(stageRef, pname, options.pixelRatio ?? 2);
      } else if (type === 'EXCEL') {
        await exportToExcel(elsRef.current, pname);
      } else {
        throw new Error(`未対応の出力形式です: ${type}`);
      }

      notify?.(`${type} を書き出しました`);
      return true;
    } catch (err) {
      notify?.(`出力失敗: ${err?.message || '不明なエラー'}`, 'err');
      return false;
    } finally {
      if (bgRect && prevBgVisible !== null) {
        bgRect.visible(prevBgVisible);
        bgRect.getLayer()?.batchDraw();
      }
      if (gridNode && prevGridVisible !== null) {
        gridNode.visible(prevGridVisible);
        gridNode.getLayer()?.batchDraw();
      }
      setBusy(false);
    }
  }, [bgRectRef, gridNodeRef, clearSelection, stageRef, pname, elsRef, bg, bgColor, notify]);

  return {
    pid,
    pname,
    setPname,
    bg,
    setBg,
    clearBg,
    bgOp,
    setBgOp,
    bgColor,
    setBgColor,
    snap,
    setSnap,
    toggleSnap,
    showLabelBg,
    setShowLabelBg,
    theme,
    setTheme,
    toggleTheme,
    apiToken,
    setApiToken,
    dirty,
    markDirty,
    lastSaved,
    busy,
    busyLabel,
    manifest,
    assets,
    allAssets,
    localProjects,
    cloudProjects,
    cloudLoading,
    cloudAvailable,
    refreshLocalProjects,
    refreshCloudProjects,
    save,
    loadProject,
    deleteProject,
    shareProject,
    createNewProject,
    resetCanvas,
    importUnderlayFile,
    exportAs,
  };
}
