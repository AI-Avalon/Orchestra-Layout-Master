import { useState, useRef, useCallback } from 'react';
import { MAX_HIST } from '../constants/layout';

export function useHistory(initial = []) {
  const histRef = useRef({ stack: [initial], idx: 0 });
  const [flags, setFlags] = useState({ canUndo: false, canRedo: false });

  const syncFlags = useCallback(() => {
    const { stack, idx } = histRef.current;
    const canUndo = idx > 0;
    const canRedo = idx < stack.length - 1;
    setFlags((prev) => (
      prev.canUndo === canUndo && prev.canRedo === canRedo
        ? prev
        : { canUndo, canRedo }
    ));
  }, []);

  const push = useCallback((nextEls) => {
    const { stack, idx } = histRef.current;
    const nextStack = stack.slice(0, idx + 1);
    nextStack.push(nextEls);
    if (nextStack.length > MAX_HIST) {
      nextStack.shift();
    }
    histRef.current = { stack: nextStack, idx: nextStack.length - 1 };
    syncFlags();
  }, [syncFlags]);

  const undo = useCallback(() => {
    const { stack, idx } = histRef.current;
    if (idx <= 0) return null;
    const nextIdx = idx - 1;
    histRef.current = { stack, idx: nextIdx };
    syncFlags();
    return stack[nextIdx];
  }, [syncFlags]);

  const redo = useCallback(() => {
    const { stack, idx } = histRef.current;
    if (idx >= stack.length - 1) return null;
    const nextIdx = idx + 1;
    histRef.current = { stack, idx: nextIdx };
    syncFlags();
    return stack[nextIdx];
  }, [syncFlags]);

  const reset = useCallback((nextEls = []) => {
    histRef.current = { stack: [nextEls], idx: 0 };
    syncFlags();
  }, [syncFlags]);

  return {
    canUndo: flags.canUndo,
    canRedo: flags.canRedo,
    push,
    undo,
    redo,
    reset,
  };
}
