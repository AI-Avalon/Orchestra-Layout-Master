import { useEffect, useRef } from 'react';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function useKeyboardShortcuts(params) {
  const handlersRef = useRef(params);
  handlersRef.current = params;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.isComposing) return;

      const {
        isModalOpen = false,
        hasSelection = false,
        onEscape,
        onHelp,
        onDelete,
        onSelectAll,
        onDuplicate,
        onCopy,
        onPaste,
        onUndo,
        onRedo,
        onSave,
        onToggleSnap,
        onRotate,
        onToggleLock,
        onToggleSidebar,
        onZoomIn,
        onZoomOut,
        onZoomReset,
        onNudge,
      } = handlersRef.current || {};

      const key = e.key.toLowerCase();

      if (key === 'escape') {
        onEscape?.();
        return;
      }

      const active = document.activeElement;
      if (
        active
        && (EDITABLE_TAGS.has(active.tagName) || active.isContentEditable)
      ) {
        return;
      }

      if (isModalOpen) return;

      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (ctrlOrMeta && !e.altKey) {
        if (key === 'a') {
          e.preventDefault();
          onSelectAll?.();
        } else if (key === 'd') {
          e.preventDefault();
          if (!e.repeat) onDuplicate?.();
        } else if (key === 'c') {
          e.preventDefault();
          if (!e.repeat) onCopy?.();
        } else if (key === 'v') {
          e.preventDefault();
          if (!e.repeat) onPaste?.();
        } else if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) onRedo?.();
          else onUndo?.();
        } else if (key === 'y') {
          e.preventDefault();
          onRedo?.();
        } else if (key === 's') {
          e.preventDefault();
          if (!e.repeat) onSave?.();
        }
        return;
      }

      if (e.altKey) return;

      if (key === '?' || (key === '/' && e.shiftKey)) {
        e.preventDefault();
        if (!e.repeat) onHelp?.();
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        if (!e.repeat) onDelete?.();
      } else if (key === 'g') {
        if (!e.repeat) onToggleSnap?.();
      } else if (key === 'r') {
        if (!e.repeat) onRotate?.(e.shiftKey ? -15 : 45);
      } else if (key === 'l') {
        if (!e.repeat) onToggleLock?.();
      } else if (key === '[') {
        if (!e.repeat) onToggleSidebar?.();
      } else if (key === '+' || key === '=') {
        e.preventDefault();
        onZoomIn?.();
      } else if (key === '-') {
        e.preventDefault();
        onZoomOut?.();
      } else if (key === '0') {
        e.preventDefault();
        onZoomReset?.();
      } else if (
        hasSelection
        && (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (key === 'arrowup') onNudge?.(0, -step);
        else if (key === 'arrowdown') onNudge?.(0, step);
        else if (key === 'arrowleft') onNudge?.(-step, 0);
        else if (key === 'arrowright') onNudge?.(step, 0);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
