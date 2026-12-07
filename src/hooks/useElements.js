import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { A4_W, A4_H, GRID } from '../constants/layout';
import { generateId } from '../utils/id';
import { countEquipment } from '../utils/format';
import { useHistory } from './useHistory';

const NUDGE_DEBOUNCE_MS = 350;

function snapCoord(val, snap) {
  return snap ? Math.round(val / GRID) * GRID : val;
}

function normalizeElement(el) {
  return {
    ...el,
    id: el?.id || generateId(),
    x: el?.x ?? A4_W / 2,
    y: el?.y ?? A4_H / 2,
    locked: el?.locked ?? false,
    opacity: el?.opacity ?? 1,
    rotation: el?.rotation ?? 0,
    scaleX: el?.scaleX ?? 1,
    scaleY: el?.scaleY ?? 1,
  };
}

export function useElements(notify) {
  const [els, setEls] = useState([]);
  const elsRef = useRef(els);
  const [selIds, setSelIdsState] = useState([]);
  const selIdsRef = useRef(selIds);
  const clipRef = useRef([]);
  const nudgeTimerRef = useRef(null);

  const {
    canUndo,
    canRedo,
    push: pushHistory,
    undo: undoHistory,
    redo: redoHistory,
    reset: resetHistory,
  } = useHistory([]);

  const selIdSet = useMemo(() => new Set(selIds), [selIds]);
  const equipmentCounts = useMemo(() => countEquipment(els), [els]);

  const setSelIds = useCallback((nextOrUpdater) => {
    setSelIdsState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      selIdsRef.current = next;
      return next;
    });
  }, []);

  const clearNudgeTimer = useCallback(() => {
    if (nudgeTimerRef.current !== null) {
      clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearNudgeTimer(), [clearNudgeTimer]);

  const applyChange = useCallback((updater, recordHistory = true) => {
    const nextEls = typeof updater === 'function' ? updater(elsRef.current) : updater;
    elsRef.current = nextEls;
    setEls(nextEls);
    if (recordHistory) {
      clearNudgeTimer();
      pushHistory(nextEls);
    }
    return nextEls;
  }, [clearNudgeTimer, pushHistory]);

  const updateElement = useCallback((nextEl, { snap = false, recordHistory = true } = {}) => {
    const updated = snap
      ? { ...nextEl, x: snapCoord(nextEl.x, true), y: snapCoord(nextEl.y, true) }
      : { ...nextEl };
    applyChange((prev) => prev.map((el) => (el.id === updated.id ? updated : el)), recordHistory);
  }, [applyChange]);

  const addElement = useCallback((el) => {
    const created = normalizeElement({ ...el, id: generateId() });
    applyChange((prev) => [...prev, created], true);
    setSelIds([created.id]);
    return created;
  }, [applyChange, setSelIds]);

  const addElements = useCallback((items, labelMsg, { replace = false } = {}) => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const created = items.map((item) => normalizeElement(item));
    applyChange((prev) => (replace ? created : [...prev, ...created]), true);
    setSelIds([]);
    if (labelMsg) notify?.(labelMsg);
    return created;
  }, [applyChange, setSelIds, notify]);

  const deleteSelected = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;

    let deletedCount = 0;
    let lockedCount = 0;
    const remaining = [];

    for (const el of elsRef.current) {
      if (selectedSet.has(el.id)) {
        if (el.locked) {
          lockedCount += 1;
          remaining.push(el);
        } else {
          deletedCount += 1;
        }
      } else {
        remaining.push(el);
      }
    }

    if (deletedCount > 0) {
      applyChange(remaining, true);
      setSelIds(
        lockedCount > 0
          ? remaining.filter((el) => selectedSet.has(el.id)).map((el) => el.id)
          : []
      );
    }

    if (lockedCount > 0) {
      notify?.('ロック中の要素は削除できません', 'err');
    }
  }, [applyChange, setSelIds, notify]);

  const rotateSelected = useCallback((deg) => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;

    let rotatedCount = 0;
    let lockedCount = 0;
    const nextEls = elsRef.current.map((el) => {
      if (!selectedSet.has(el.id)) return el;
      if (el.locked) {
        lockedCount += 1;
        return el;
      }
      rotatedCount += 1;
      return { ...el, rotation: (el.rotation || 0) + deg };
    });

    if (rotatedCount > 0) {
      applyChange(nextEls, true);
    } else if (lockedCount > 0) {
      notify?.('ロック中の要素は回転できません', 'err');
    }
  }, [applyChange, notify]);

  const alignSelected = useCallback((mode) => {
    const selectedSet = new Set(selIdsRef.current);
    const targets = elsRef.current.filter((el) => selectedSet.has(el.id) && !el.locked);
    if (targets.length < 2) return;

    const patchById = new Map();
    if (mode === 'left') {
      const minX = Math.min(...targets.map((el) => el.x));
      for (const el of targets) patchById.set(el.id, { x: minX });
    } else if (mode === 'right') {
      const maxX = Math.max(...targets.map((el) => el.x));
      for (const el of targets) patchById.set(el.id, { x: maxX });
    } else if (mode === 'top') {
      const minY = Math.min(...targets.map((el) => el.y));
      for (const el of targets) patchById.set(el.id, { y: minY });
    } else if (mode === 'bottom') {
      const maxY = Math.max(...targets.map((el) => el.y));
      for (const el of targets) patchById.set(el.id, { y: maxY });
    } else if (mode === 'ch') {
      const avgX = targets.reduce((sum, el) => sum + el.x, 0) / targets.length;
      for (const el of targets) patchById.set(el.id, { x: avgX });
    } else if (mode === 'cv') {
      const avgY = targets.reduce((sum, el) => sum + el.y, 0) / targets.length;
      for (const el of targets) patchById.set(el.id, { y: avgY });
    } else if (mode === 'dx') {
      const sorted = [...targets].sort((a, b) => a.x - b.x);
      const minX = sorted[0].x;
      const maxX = sorted[sorted.length - 1].x;
      const step = (maxX - minX) / (sorted.length - 1);
      sorted.forEach((el, index) => {
        patchById.set(el.id, { x: minX + step * index });
      });
    } else if (mode === 'dy') {
      const sorted = [...targets].sort((a, b) => a.y - b.y);
      const minY = sorted[0].y;
      const maxY = sorted[sorted.length - 1].y;
      const step = (maxY - minY) / (sorted.length - 1);
      sorted.forEach((el, index) => {
        patchById.set(el.id, { y: minY + step * index });
      });
    } else {
      return;
    }

    applyChange(
      (prev) => prev.map((el) => {
        const patch = patchById.get(el.id);
        return patch ? { ...el, ...patch } : el;
      }),
      true
    );
  }, [applyChange]);

  const bringToFront = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;
    const rest = [];
    const front = [];
    for (const el of elsRef.current) {
      if (selectedSet.has(el.id)) front.push(el);
      else rest.push(el);
    }
    if (front.length > 0 && rest.length > 0) {
      applyChange([...rest, ...front], true);
      notify?.('最前面へ移動しました');
    }
  }, [applyChange, notify]);

  const sendToBack = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;
    const back = [];
    const rest = [];
    for (const el of elsRef.current) {
      if (selectedSet.has(el.id)) back.push(el);
      else rest.push(el);
    }
    if (back.length > 0 && rest.length > 0) {
      applyChange([...back, ...rest], true);
      notify?.('最背面へ移動しました');
    }
  }, [applyChange, notify]);

  const updateSelectedProps = useCallback((patchOrBuilder) => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;
    let changed = false;
    const nextEls = elsRef.current.map((el) => {
      if (!selectedSet.has(el.id) || el.locked) return el;
      const patch = typeof patchOrBuilder === 'function' ? patchOrBuilder(el) : patchOrBuilder;
      if (!patch || typeof patch !== 'object') return el;
      changed = true;
      return { ...el, ...patch };
    });
    if (changed) {
      applyChange(nextEls, true);
    }
  }, [applyChange]);

  const toggleLockSelected = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;

    const selected = elsRef.current.filter((el) => selectedSet.has(el.id));
    if (selected.length === 0) return;

    const shouldLock = selected.some((el) => !el.locked);
    applyChange(
      (prev) => prev.map((el) => (selectedSet.has(el.id) ? { ...el, locked: shouldLock } : el)),
      true
    );
    notify?.(shouldLock ? '位置をロックしました' : 'ロックを解除しました');
  }, [applyChange, notify]);

  const selectAll = useCallback(() => {
    const allIds = elsRef.current.map((el) => el.id);
    setSelIds(allIds);
    notify?.(`${allIds.length}件を選択`);
  }, [setSelIds, notify]);

  const clearSelection = useCallback(() => {
    setSelIds([]);
  }, [setSelIds]);

  const duplicateSelected = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) {
      notify?.('複製する対象を選択してください', 'err');
      return;
    }

    const copies = elsRef.current
      .filter((el) => selectedSet.has(el.id))
      .map((el) => ({
        ...el,
        id: generateId(),
        x: el.x + 25,
        y: el.y + 25,
        locked: false,
      }));

    if (copies.length === 0) return;
    applyChange((prev) => [...prev, ...copies], true);
    setSelIds(copies.map((el) => el.id));
    notify?.(`${copies.length}件を複製`);
  }, [applyChange, setSelIds, notify]);

  const copySelected = useCallback(() => {
    const selectedSet = new Set(selIdsRef.current);
    const copied = elsRef.current
      .filter((el) => selectedSet.has(el.id))
      .map((el) => ({ ...el }));

    if (copied.length === 0) return;
    clipRef.current = copied;
    notify?.(`${copied.length}件をコピー`);
  }, [notify]);

  const pasteClipboard = useCallback(() => {
    if (clipRef.current.length === 0) return;
    const pasted = clipRef.current.map((el) => ({
      ...el,
      id: generateId(),
      x: el.x + 20,
      y: el.y + 20,
      locked: false,
    }));
    applyChange((prev) => [...prev, ...pasted], true);
    setSelIds(pasted.map((el) => el.id));
    notify?.(`${pasted.length}件を貼り付け`);
  }, [applyChange, setSelIds, notify]);

  const nudgeSelected = useCallback((dx, dy) => {
    const selectedSet = new Set(selIdsRef.current);
    if (selectedSet.size === 0) return;

    let moved = false;
    const nextEls = elsRef.current.map((el) => {
      if (!selectedSet.has(el.id) || el.locked) return el;
      moved = true;
      return { ...el, x: el.x + dx, y: el.y + dy };
    });

    if (!moved) return;

    applyChange(nextEls, false);
    clearNudgeTimer();
    nudgeTimerRef.current = setTimeout(() => {
      nudgeTimerRef.current = null;
      pushHistory(elsRef.current);
    }, NUDGE_DEBOUNCE_MS);
  }, [applyChange, clearNudgeTimer, pushHistory]);

  const handleSelect = useCallback((id, additive = false) => {
    if (additive) {
      setSelIds((prev) => (
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      ));
    } else {
      setSelIds([id]);
    }
  }, [setSelIds]);

  const handleGroupDragEnd = useCallback((draggedId, dx, dy, snap = false) => {
    const selectedSet = new Set(selIdsRef.current);
    const isGroup = selectedSet.has(draggedId) && selectedSet.size > 1;
    const targetIds = isGroup ? selectedSet : new Set([draggedId]);

    let changed = false;
    const nextEls = elsRef.current.map((el) => {
      if (!targetIds.has(el.id) || el.locked) return el;
      const nextX = snapCoord(el.x + dx, snap);
      const nextY = snapCoord(el.y + dy, snap);
      if (nextX !== el.x || nextY !== el.y) changed = true;
      return { ...el, x: nextX, y: nextY };
    });

    if (changed) {
      applyChange(nextEls, true);
    }
    return nextEls;
  }, [applyChange]);

  const undo = useCallback(() => {
    if (nudgeTimerRef.current !== null) {
      clearNudgeTimer();
      pushHistory(elsRef.current);
    }
    const snapshot = undoHistory();
    if (!snapshot) return false;
    elsRef.current = snapshot;
    setEls(snapshot);
    const validIds = new Set(snapshot.map((el) => el.id));
    setSelIds((prev) => prev.filter((id) => validIds.has(id)));
    return true;
  }, [clearNudgeTimer, pushHistory, undoHistory, setSelIds]);

  const redo = useCallback(() => {
    clearNudgeTimer();
    const snapshot = redoHistory();
    if (!snapshot) return false;
    elsRef.current = snapshot;
    setEls(snapshot);
    const validIds = new Set(snapshot.map((el) => el.id));
    setSelIds((prev) => prev.filter((id) => validIds.has(id)));
    return true;
  }, [clearNudgeTimer, redoHistory, setSelIds]);

  const replaceAllElements = useCallback((nextEls = []) => {
    clearNudgeTimer();
    elsRef.current = nextEls;
    setEls(nextEls);
    resetHistory(nextEls);
    setSelIds([]);
  }, [clearNudgeTimer, resetHistory, setSelIds]);

  return {
    els,
    elsRef,
    selIds,
    selIdsRef,
    selIdSet,
    setSelIds,
    equipmentCounts,
    canUndo,
    canRedo,
    updateElement,
    addElement,
    addElements,
    deleteSelected,
    rotateSelected,
    alignSelected,
    bringToFront,
    sendToBack,
    updateSelectedProps,
    toggleLockSelected,
    selectAll,
    clearSelection,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    nudgeSelected,
    handleSelect,
    handleGroupDragEnd,
    undo,
    redo,
    replaceAllElements,
  };
}
