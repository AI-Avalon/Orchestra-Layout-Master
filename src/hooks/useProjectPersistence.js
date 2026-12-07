import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import {
  SVG_BASE,
  MAX_FILE_BYTES,
  MAX_UNDERLAY_EDGE,
  DEFAULT_BG_COLOR,
  DEFAULT_PROJECT_NAME,
  DEFAULT_STAGE_SCALE,
  STAGE_SCALES,
} from '../constants/layout';
import { generateId } from '../utils/id';
import {
  API_TOKEN_KEY,
  THEME_KEY,
  CURRENT_PROJECT_KEY,
  STAGE_SCALE_KEY,
  STAGE_GUIDES_KEY,
  safeGet,
  safeSet,
  safeSessionGet,
  safeSessionSet,
  saveProjectOffline,
  loadProjectOffline,
  removeProjectOffline,
  listProjectsOffline,
} from '../utils/storage';
import { validateProjectData, isValidProjectId } from '../utils/validation';
import { parseManifest } from '../utils/manifest';
import { classifyUnderlayFile, compressImage, pdfToImage } from '../utils/media';
import { encodeLayoutToHash, decodeLayoutFromHash } from '../utils/urlShare';
import { exportProjectFile, readProjectFile } from '../utils/projectFile';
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
  const [stageScale, setStageScaleRaw] = useState(() => {
    const saved = safeGet(STAGE_SCALE_KEY, DEFAULT_STAGE_SCALE);
    return STAGE_SCALES[saved] ? saved : DEFAULT_STAGE_SCALE;
  });
  const [showGuides, setShowGuidesRaw] = useState(() => {
    const saved = safeGet(STAGE_GUIDES_KEY, '1');
    return saved !== '0';
  });
  const [theme, setTheme] = useState(() => safeGet(THEME_KEY, 'light') || 'light');
  const [apiToken, setApiTokenState] = useState(() => safeSessionGet(API_TOKEN_KEY, '') || '');

  const [dirty, setDirty] = useState(false);
  const [saveLocation, setSaveLocation] = useState('none'); // 'none' | 'local' | 'cloud'
  const [lastSaved, setLastSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('処理中…');
  const [manifest, setManifest] = useState(null);
  const [localProjects, setLocalProjects] = useState([]);
  const [cloudProjects, setCloudProjects] = useState([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(null);
  const [cloudBackend, setCloudBackend] = useState(null); // 'kv' | 'github' | null

  const suppressDirtyRef = useRef(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const apiTokenRef = useRef(apiToken);
  apiTokenRef.current = apiToken;
  const cloudAvailableRef = useRef(cloudAvailable);
  cloudAvailableRef.current = cloudAvailable;

  const { folders: assets, flat: allAssets } = useMemo(
    () => parseManifest(manifest),
    [manifest]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.add('theme-switching');
      root.dataset.theme = theme;
      void root.offsetHeight;
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => root.classList.remove('theme-switching'));
      } else {
        root.classList.remove('theme-switching');
      }
    }
    safeSet(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    safeSet(STAGE_SCALE_KEY, stageScale);
  }, [stageScale]);

  useEffect(() => {
    safeSet(STAGE_GUIDES_KEY, showGuides ? '1' : '0');
  }, [showGuides]);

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

  const setStageScale = useCallback((val) => {
    if (STAGE_SCALES[val]) {
      setStageScaleRaw(val);
      markDirty();
    }
  }, [markDirty]);

  const setShowGuides = useCallback((val) => {
    setShowGuidesRaw(Boolean(val));
    markDirty();
  }, [markDirty]);

  const toggleGuides = useCallback(() => {
    setShowGuidesRaw((prev) => !prev);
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

  const refreshLocalProjects = useCallback(async () => {
    const list = await listProjectsOffline();
    setLocalProjects(list);
    return list;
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

  const buildCurrentProjectData = useCallback(() => ({
    id: pid,
    name: pname,
    elements: elsRef.current,
    bgImage: bg,
    bgOpacity: bgOp,
    bgColor,
    timestamp: new Date().toISOString(),
    settings: { showLabelBg, snap, stageScale, showGuides },
  }), [pid, pname, elsRef, bg, bgOp, bgColor, showLabelBg, snap, stageScale, showGuides]);

  const applyLoadedProject = useCallback((validated, targetId, { closeModal, sourceLabel } = {}) => {
    const finalId = validated.id || targetId || generateId();
    const targetName = validated.name || DEFAULT_PROJECT_NAME;

    suppressDirtyRef.current = true;
    replaceAllElements(validated.elements || []);
    setBgRaw(validated.bgImage || null);
    setBgOpRaw(validated.bgOpacity ?? 0.4);
    setBgColorRaw(validated.bgColor || DEFAULT_BG_COLOR);
    setPnameRaw(targetName);
    setPid(finalId);
    if (validated.settings) {
      setShowLabelBgRaw(validated.settings.showLabelBg ?? true);
      setSnapRaw(validated.settings.snap ?? false);
      if (validated.settings.stageScale && STAGE_SCALES[validated.settings.stageScale]) {
        setStageScaleRaw(validated.settings.stageScale);
      }
      if (validated.settings.showGuides !== undefined) {
        setShowGuidesRaw(Boolean(validated.settings.showGuides));
      }
    }
    setDirty(false);
    setLastSaved(validated.timestamp ? new Date(validated.timestamp) : null);
    safeSet(CURRENT_PROJECT_KEY, finalId);
    closeModal?.();
    if (sourceLabel) {
      notify?.(`「${targetName}」を${sourceLabel}から開きました`);
    } else {
      notify?.(`「${targetName}」を開きました`);
    }
    queueMicrotask(() => {
      suppressDirtyRef.current = false;
    });
  }, [notify, replaceAllElements]);

  const save = useCallback(async (silent = false) => {
    if (!silent) {
      setBusyLabel('保存中…');
      setBusy(true);
    }

    try {
      const data = buildCurrentProjectData();
      const localRes = await saveProjectOffline(data);
      const localOk = Boolean(localRes?.ok);
      const strippedBg = Boolean(localRes?.strippedBg);
      await refreshLocalProjects();

      // When cloud backend is confirmed unavailable, skip unnecessary network POST
      if (cloudAvailableRef.current === false) {
        if (localOk) {
          setDirty(false);
          setSaveLocation('local');
          setLastSaved(new Date());
          if (!silent) {
            notify?.(
              strippedBg
                ? '端末の容量制限のため下絵を除きこの端末に保存しました'
                : 'この端末（ブラウザ）に保存しました'
            );
          }
          return true;
        }
        if (!silent) notify?.('この端末への保存に失敗しました', 'err');
        return false;
      }

      let cloudOk = false;
      let status = 0;
      let respBackend = null;
      try {
        const res = await fetch('/api/save', {
          method: 'POST',
          headers: getApiHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(data),
        });
        status = res.status;
        if (res.ok && isJsonResponse(res)) {
          const json = await res.json();
          cloudOk = Boolean(json?.ok);
          respBackend = json?.backend || null;
        }
      } catch {
        cloudOk = false;
      }

      if (cloudOk) {
        setDirty(false);
        setSaveLocation('cloud');
        setCloudAvailable(true);
        if (respBackend) setCloudBackend(respBackend);
        setLastSaved(new Date());
        window.history.replaceState({}, '', `?id=${encodeURIComponent(pid)}`);
        if (!silent) {
          notify?.(
            respBackend === 'kv'
              ? 'クラウド（KV）に保存しました'
              : 'クラウドに保存しました'
          );
        }
        return true;
      }

      if (status === 401) {
        setCloudAvailable(false);
        if (localOk) {
          setDirty(false);
          setSaveLocation('local');
          setLastSaved(new Date());
        }
        if (!silent) notify?.('認証エラー: APIトークンを確認してください（端末には保存済）', 'err');
      } else if (status === 409) {
        if (!silent) notify?.('保存が競合しました。再読み込みして確認してください', 'err');
      } else if (status === 413) {
        if (!silent) notify?.('データサイズが上限（5MB）を超えています', 'err');
      } else {
        setCloudAvailable(false);
        if (localOk) {
          setDirty(false);
          setSaveLocation('local');
          setLastSaved(new Date());
          if (!silent) notify?.('この端末に保存しました（クラウド未接続）');
          return true;
        }
        if (!silent) notify?.('保存に失敗しました', 'err');
      }
      return localOk;
    } catch {
      if (!silent) notify?.('保存エラーが発生しました', 'err');
      return false;
    } finally {
      if (!silent) setBusy(false);
    }
  }, [buildCurrentProjectData, getApiHeaders, notify, pid, refreshLocalProjects]);

  const saveRef = useRef(save);
  saveRef.current = save;

  const loadProject = useCallback(async (id, { closeModal } = {}) => {
    const trimmed = typeof id === 'string' ? id.trim() : '';
    if (!trimmed || !isValidProjectId(trimmed)) {
      notify?.('無効な図面IDです', 'err');
      return false;
    }

    setBusyLabel('読み込み中…');
    setBusy(true);
    try {
      let raw = null;
      let loadedFromCloud = false;

      try {
        const res = await fetch(`/api/load?id=${encodeURIComponent(trimmed)}`, {
          headers: getApiHeaders(),
        });
        if (res.ok && isJsonResponse(res)) {
          raw = await res.json();
          loadedFromCloud = true;
          setCloudAvailable(true);
        } else if (res.status === 401) {
          setCloudAvailable(false);
        }
      } catch {
        // Fallback to offline storage
      }

      if (!raw) {
        raw = await loadProjectOffline(trimmed);
      }

      if (!raw) {
        notify?.('図面が見つかりません', 'err');
        return false;
      }

      let validated;
      try {
        validated = validateProjectData(raw);
      } catch {
        validated = null;
      }

      if (!validated) {
        notify?.('図面データの形式が不正です', 'err');
        return false;
      }

      setSaveLocation(loadedFromCloud ? 'cloud' : 'local');
      applyLoadedProject(validated, trimmed, { closeModal });
      window.history.replaceState({}, '', `?id=${encodeURIComponent(validated.id || trimmed)}`);
      return true;
    } catch {
      notify?.('読込エラーが発生しました', 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }, [applyLoadedProject, getApiHeaders, notify]);

  const loadProjectRef = useRef(loadProject);
  loadProjectRef.current = loadProject;
  const applyLoadedRef = useRef(applyLoadedProject);
  applyLoadedRef.current = applyLoadedProject;

  useEffect(() => {
    const controller = new AbortController();

    refreshLocalProjects();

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
      .then(async (res) => {
        if (res.ok && isJsonResponse(res)) {
          const info = await res.json().catch(() => null);
          setCloudAvailable(Boolean(info?.ok ?? true));
          setCloudBackend(info?.backend || null);
        } else {
          setCloudAvailable(false);
          setCloudBackend(null);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setCloudAvailable(false);
          setCloudBackend(null);
        }
      });

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const urlId = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('id')
      : null;

    if (hash && (hash.startsWith('#d=') || hash.startsWith('#u='))) {
      decodeLayoutFromHash(hash)
        .then((decoded) => {
          if (decoded) {
            setSaveLocation('none');
            applyLoadedRef.current(decoded, generateId(), { sourceLabel: '共有URL' });
          } else {
            notify?.('共有URLのデータが破損しているか上限を超えています', 'err');
          }
        })
        .catch(() => {
          notify?.('共有URLの復元に失敗しました', 'err');
        });
    } else if (urlId) {
      loadProjectRef.current(urlId);
    }

    return () => controller.abort();
  }, [getApiHeaders, notify, refreshLocalProjects]);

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
      notify?.('無効な図面IDです', 'err');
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

    await removeProjectOffline(id);
    await refreshLocalProjects();
    if (source === 'local') {
      notify?.('端末の保存を削除しました');
    }

    return cloudDeleted;
  }, [getApiHeaders, notify, refreshLocalProjects]);

  const buildShareHashUrl = useCallback(async () => {
    const data = buildCurrentProjectData();
    const hash = await encodeLayoutToHash(data);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    return { url, hasBg: Boolean(data.bgImage), length: url.length };
  }, [buildCurrentProjectData]);

  const shareProject = useCallback(async () => {
    const ok = await save(true);
    const url = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(pid)}`;

    if (!ok || cloudAvailableRef.current === false) {
      return { ok: false, copied: false, url };
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        notify?.('クラウド共有URLをコピーしました');
        return { ok: true, copied: true, url };
      }
    } catch {
      // Fallback handled by caller dialog
    }

    return { ok: true, copied: false, url };
  }, [save, pid, notify]);

  const exportBackupFile = useCallback(() => {
    const data = buildCurrentProjectData();
    exportProjectFile(data);
    notify?.('図面ファイル (.olm.json) を保存しました');
  }, [buildCurrentProjectData, notify]);

  const importBackupFile = useCallback(async (file, { closeModal } = {}) => {
    setBusyLabel('図面ファイルを読込中…');
    setBusy(true);
    try {
      const validated = await readProjectFile(file);
      setSaveLocation('none');
      applyLoadedProject(validated, validated.id, {
        closeModal,
        sourceLabel: 'ファイル',
      });
      window.history.replaceState({}, '', window.location.pathname);
      return true;
    } catch (err) {
      notify?.(err?.message || '図面ファイルの読み込みに失敗しました', 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }, [applyLoadedProject, notify]);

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
    setSaveLocation('none');
    setLastSaved(null);
    safeSet(CURRENT_PROJECT_KEY, nextId);
    window.history.replaceState({}, '', `?id=${encodeURIComponent(nextId)}`);
    notify?.('新規図面を作成しました');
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
    setSaveLocation('none');
    notify?.('図面を全消去しました');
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
        notify?.('平面図を下絵に設定しました');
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
    if (type === 'OLM') {
      exportBackupFile();
      return true;
    }

    setBusyLabel(`${type} を書き出し中…`);
    setBusy(true);

    const bgRect = bgRectRef?.current;
    const gridNode = gridNodeRef?.current;
    const prevBgVisible = bgRect ? bgRect.visible() : null;
    const prevGridVisible = gridNode ? gridNode.visible() : null;

    const isTransparentPng = type === 'PNG' && Boolean(options.transparent);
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
  }, [bgRectRef, gridNodeRef, clearSelection, exportBackupFile, stageRef, pname, elsRef, bg, bgColor, notify]);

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
    stageScale,
    setStageScale,
    showGuides,
    setShowGuides,
    toggleGuides,
    theme,
    setTheme,
    toggleTheme,
    apiToken,
    setApiToken,
    dirty,
    markDirty,
    saveLocation,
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
    cloudBackend,
    refreshLocalProjects,
    refreshCloudProjects,
    save,
    loadProject,
    deleteProject,
    shareProject,
    buildShareHashUrl,
    exportBackupFile,
    importBackupFile,
    createNewProject,
    resetCanvas,
    importUnderlayFile,
    exportAs,
  };
}
