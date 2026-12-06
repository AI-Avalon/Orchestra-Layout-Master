import { useState, useEffect, useCallback, useRef } from 'react';
import { A4_W, A4_H, MIN_ZOOM_SCALE, MAX_ZOOM_SCALE } from '../constants/layout';

const ZOOM_STEP = 0.1;

function calcFitZoom(width, height) {
  if (!width || !height || width <= 0 || height <= 0) return 1;
  const raw = Math.min((width - 24) / A4_W, (height - 24) / A4_H, 1);
  return Math.max(0.2, Math.round(raw * 1000) / 1000);
}

function clampZoom(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.min(MAX_ZOOM_SCALE, Math.max(MIN_ZOOM_SCALE, Math.round(num * 100) / 100));
}

export function useViewportZoom(containerRef) {
  const [fitZoom, setFitZoom] = useState(1);
  const [userZoom, setUserZoom] = useState(null);
  const fitZoomRef = useRef(fitZoom);
  fitZoomRef.current = fitZoom;

  useEffect(() => {
    const el = containerRef?.current;
    if (!el) return undefined;

    const updateFromSize = (width, height) => {
      if (width > 0 && height > 0) {
        setFitZoom(calcFitZoom(width, height));
      }
    };

    updateFromSize(el.clientWidth, el.clientHeight);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          updateFromSize(width, height);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    const onResize = () => updateFromSize(el.clientWidth, el.clientHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef]);

  const setZoomClamped = useCallback((value) => {
    if (value === null) {
      setUserZoom(null);
      return;
    }
    setUserZoom(clampZoom(value));
  }, []);

  const zoomIn = useCallback(() => {
    setUserZoom((prev) => clampZoom((prev ?? fitZoomRef.current) + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setUserZoom((prev) => clampZoom((prev ?? fitZoomRef.current) - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setUserZoom(null);
  }, []);

  return {
    zoom: userZoom ?? fitZoom,
    fitZoom,
    isAutoFit: userZoom === null,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomClamped,
  };
}
