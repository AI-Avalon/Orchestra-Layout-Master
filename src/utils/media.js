import { MAX_UNDERLAY_EDGE } from '../constants/layout.js';

const RASTER_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
]);

let pdfjsLoaderPromise = null;

async function getPdfJs() {
  if (!pdfjsLoaderPromise) {
    pdfjsLoaderPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
      .then(([pdfjsLib, workerMod]) => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
        return pdfjsLib;
      })
      .catch((err) => {
        pdfjsLoaderPromise = null;
        throw err;
      });
  }
  return pdfjsLoaderPromise;
}

/**
 * Classify an uploaded underlay file as `'pdf'`, `'image'`, or `null` (rejecting SVG).
 */
export function classifyUnderlayFile(file) {
  if (!file) return null;
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  if (type === 'image/svg+xml' || name.endsWith('.svg')) {
    return null;
  }
  if (type === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (RASTER_MIME_TYPES.has(type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(name)) {
    return 'image';
  }
  return null;
}

/**
 * Compress a raster image file into an opaque white-backed JPEG data URL.
 */
export async function compressImage(file, maxEdge = MAX_UNDERLAY_EDGE) {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      im.src = url;
    });

    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w > maxEdge || h > maxEdge) {
      const ratio = maxEdge / Math.max(w, h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Render page 1 of a PDF file into a white-backed JPEG data URL.
 */
export async function pdfToImage(file, maxEdge = MAX_UNDERLAY_EDGE) {
  let loadingTask = null;
  let pdf = null;
  let page = null;
  const canvas = document.createElement('canvas');

  try {
    const pdfjsLib = await getPdfJs();
    const data = await file.arrayBuffer();
    loadingTask = pdfjsLib.getDocument({ data, isEvalSupported: false });
    pdf = await loadingTask.promise;
    page = await pdf.getPage(1);

    const baseVp = page.getViewport({ scale: 1 });
    const maxDim = Math.max(baseVp.width, baseVp.height) || 1;
    const scale = maxEdge / maxDim;
    const viewport = page.getViewport({ scale });

    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    try {
      page?.cleanup();
    } catch {}
    try {
      await pdf?.destroy();
    } catch {}
    try {
      await loadingTask?.destroy();
    } catch {}
    canvas.width = 0;
    canvas.height = 0;
  }
}
