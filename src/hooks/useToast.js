import { useState, useRef, useCallback, useEffect } from 'react';

export function useToast() {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const notify = useCallback((text, type = 'ok', duration = 3200) => {
    clearTimer();
    setToast({ text, type });
    if (duration > 0) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setToast(null);
      }, duration);
    }
  }, [clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  return { toast, notify, dismissToast };
}
