import { useEffect, useState } from 'react';

const MAX_RASTER_EDGE = 400;
const imageCache = new Map();
const inFlightRequests = new Map();

function isSvgSource(src) {
  return /\.svg(?:$|[?#])/i.test(src) || src.startsWith('data:image/svg+xml');
}

export function getCachedImageEntry(src) {
  return src ? imageCache.get(src) || null : null;
}

/**
 * Load and cache an image (rasterizing SVGs onto a crisp offscreen canvas).
 */
export function preloadImageEntry(src) {
  if (!src || typeof src !== 'string') {
    return Promise.resolve(null);
  }
  const existing = imageCache.get(src);
  if (existing) {
    return Promise.resolve(existing);
  }
  const pending = inFlightRequests.get(src);
  if (pending) {
    return pending;
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      inFlightRequests.delete(src);
      const naturalWidth = img.naturalWidth || img.width || 100;
      const naturalHeight = img.naturalHeight || img.height || 100;

      if (isSvgSource(src)) {
        const ratio = naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
        const w = ratio >= 1 ? MAX_RASTER_EDGE : Math.max(1, Math.round(MAX_RASTER_EDGE * ratio));
        const h = ratio >= 1 ? Math.max(1, Math.round(MAX_RASTER_EDGE / ratio)) : MAX_RASTER_EDGE;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        const entry = { image: canvas, naturalWidth, naturalHeight };
        imageCache.set(src, entry);
        resolve(entry);
        return;
      }

      const entry = { image: img, naturalWidth, naturalHeight };
      imageCache.set(src, entry);
      resolve(entry);
    };

    img.onerror = () => {
      inFlightRequests.delete(src);
      resolve(null);
    };

    img.src = src;
  });

  inFlightRequests.set(src, promise);
  return promise;
}

/**
 * React hook returning `[imageSource, entry]` backed by the global image cache.
 */
export function useCachedImage(src) {
  const [entry, setEntry] = useState(() => (src ? imageCache.get(src) || null : null));

  useEffect(() => {
    if (!src) {
      setEntry(null);
      return undefined;
    }
    const cached = imageCache.get(src);
    if (cached) {
      setEntry(cached);
      return undefined;
    }

    let cancelled = false;
    preloadImageEntry(src).then((loaded) => {
      if (!cancelled) {
        setEntry(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return [entry?.image || null, entry];
}
