import { A4_H, A4_W, DEFAULT_SHAPE_COLOR } from '../constants/layout.js';
import { countEquipment, sanitizeFilename } from './format.js';
import { getCachedImageEntry, preloadImageEntry } from './imageCache.js';
import { downloadXlsx } from './xlsxWriter.js';

const SLIDE_W = 11.69;
const SLIDE_H = 8.27;

function normalizeHex(color, fallback = '000000') {
  if (typeof color !== 'string') return fallback;
  const cleaned = color.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  }
  return fallback;
}

function triggerDownload(dataUrl, filename) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = dataUrl;
  a.click();
}

function resolveCanvasImageData(entry) {
  if (!entry?.image) return null;
  if (typeof entry.image.toDataURL === 'function') {
    return entry.image.toDataURL('image/png');
  }
  return null;
}

export async function exportToPPTX(stageRef, projectName, els = [], bg = null, bgColor = '#ffffff') {
  const pptxMod = await import('pptxgenjs');
  const PptxGenJS = pptxMod.default || pptxMod;

  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: 'A4_LANDSCAPE', width: SLIDE_W, height: SLIDE_H });
  pptx.layout = 'A4_LANDSCAPE';

  const slide = pptx.addSlide();
  slide.background = { color: normalizeHex(bgColor, 'ffffff') };

  if (bg) {
    slide.addImage({ data: bg, x: 0, y: 0, w: SLIDE_W, h: SLIDE_H });
  }

  const pxToInch = SLIDE_W / A4_W;

  for (const el of els) {
    if (!el) continue;
    try {
      const sx = el.scaleX || 1;
      const sy = el.scaleY || 1;

      if (el.type === 'image') {
        let entry = getCachedImageEntry(el.src);
        if (!entry && el.src) {
          entry = await preloadImageEntry(el.src);
        }
        let bw = 80;
        let bh = 80;
        if (Number.isFinite(el.w) && el.w > 0 && Number.isFinite(el.h) && el.h > 0) {
          bw = el.w;
          bh = el.h;
        } else if (entry?.naturalWidth && entry?.naturalHeight) {
          const r = entry.naturalWidth / entry.naturalHeight;
          if (r >= 1) {
            bw = 80;
            bh = 80 / r;
          } else {
            bh = 80;
            bw = 80 * r;
          }
        }
        const w = bw * Math.abs(sx) * pxToInch;
        const h = bh * Math.abs(sy) * pxToInch;
        const x = Math.max(0, el.x * pxToInch - w / 2);
        const y = Math.max(0, el.y * pxToInch - h / 2);

        const pngData = resolveCanvasImageData(entry);
        if (pngData) {
          slide.addImage({ data: pngData, x, y, w, h, rotate: el.rotation || 0 });
        } else if (el.src) {
          const absUrl = el.src.startsWith('data:')
            ? { data: el.src }
            : { path: new URL(el.src, window.location.origin).href };
          slide.addImage({ ...absUrl, x, y, w, h, rotate: el.rotation || 0 });
        }

        if (el.label) {
          slide.addText(el.label, {
            x: Math.max(0, x - 0.1),
            y: Math.max(0, y - 0.22),
            w: Math.max(0.6, w + 0.2),
            h: 0.2,
            fontSize: 9,
            bold: true,
            align: 'center',
            color: normalizeHex(el.labelColor, '000000'),
          });
        }
      } else if (el.type === 'shape') {
        const bw = el.shapeType === 'circle' || el.shapeType === 'star' ? 60 : 80;
        const bh = el.shapeType === 'line' || el.shapeType === 'arrow' ? 12 : el.shapeType === 'rect' ? 60 : 60;
        const w = bw * Math.abs(sx) * pxToInch;
        const h = bh * Math.abs(sy) * pxToInch;
        const x = Math.max(0, el.x * pxToInch - w / 2);
        const y = Math.max(0, el.y * pxToInch - h / 2);
        const colorHex = normalizeHex(el.color, DEFAULT_SHAPE_COLOR.replace('#', ''));

        if (el.shapeType === 'line' || el.shapeType === 'arrow') {
          slide.addShape(pptx.ShapeType.line, {
            x,
            y: y + h / 2,
            w,
            h: 0,
            line: {
              color: colorHex,
              width: 3,
              endArrowType: el.shapeType === 'arrow' ? 'triangle' : 'none',
            },
            rotate: el.rotation || 0,
          });
        } else {
          const shapeMap = {
            rect: pptx.ShapeType.roundRect,
            circle: pptx.ShapeType.ellipse,
            star: pptx.ShapeType.star5,
          };
          slide.addShape(shapeMap[el.shapeType] || pptx.ShapeType.rect, {
            x,
            y,
            w,
            h,
            fill: { color: colorHex, transparency: 20 },
            line: { color: colorHex, width: 1 },
            rotate: el.rotation || 0,
          });
        }

        if (el.label) {
          slide.addText(el.label, {
            x,
            y,
            w,
            h,
            fontSize: 9,
            bold: true,
            align: 'center',
            valign: 'middle',
            color: normalizeHex(el.labelColor, 'ffffff'),
          });
        }
      } else if (el.type === 'text') {
        const w = 140 * Math.abs(sx) * pxToInch;
        const h = 36 * Math.abs(sy) * pxToInch;
        const x = Math.max(0, el.x * pxToInch - w / 2);
        const y = Math.max(0, el.y * pxToInch - h / 2);
        slide.addText(el.text || '', {
          x,
          y,
          w,
          h,
          fontSize: (el.fontSize || 24) * 0.75,
          color: normalizeHex(el.color, '000000'),
          rotate: el.rotation || 0,
          align: 'center',
          valign: 'middle',
        });
      }
    } catch {}
  }

  await pptx.writeFile({ fileName: `${sanitizeFilename(projectName)}.pptx` });
}

export function exportToExcel(els, projectName) {
  const rows = countEquipment(els);
  downloadXlsx(rows, `${sanitizeFilename(projectName)}_list.xlsx`);
}

export async function exportToPDF(stageRef, projectName) {
  if (!stageRef?.current) {
    throw new Error('キャンバスが準備できていません');
  }
  const { jsPDF } = await import('jspdf');
  const stageScale = stageRef.current.scaleX() || 1;
  const dataUrl = stageRef.current.toDataURL({
    pixelRatio: 2 / stageScale,
    mimeType: 'image/png',
    quality: 1,
  });
  const pdf = new jsPDF('l', 'px', [A4_W, A4_H]);
  pdf.addImage(dataUrl, 'PNG', 0, 0, A4_W, A4_H);
  pdf.save(`${sanitizeFilename(projectName)}.pdf`);
}

export function exportToJPEG(stageRef, projectName) {
  if (!stageRef?.current) {
    throw new Error('キャンバスが準備できていません');
  }
  const stageScale = stageRef.current.scaleX() || 1;
  const dataUrl = stageRef.current.toDataURL({
    pixelRatio: 2 / stageScale,
    mimeType: 'image/jpeg',
    quality: 1,
  });
  triggerDownload(dataUrl, `${sanitizeFilename(projectName)}.jpg`);
}

export function exportToPNG(stageRef, projectName, options = {}) {
  if (!stageRef?.current) {
    throw new Error('キャンバスが準備できていません');
  }
  const opts = typeof options === 'number' ? { pixelRatio: options } : options;
  const {
    pixelRatio = 2,
    transparent = false,
    bgRectRef = null,
    gridNodeRef = null,
  } = opts;

  const bgNode = bgRectRef?.current || null;
  const gridNode = gridNodeRef?.current || null;
  const prevBgVisible = bgNode ? bgNode.visible() : true;
  const prevGridVisible = gridNode ? gridNode.visible() : true;

  try {
    if (transparent) {
      if (bgNode) bgNode.visible(false);
      if (gridNode) gridNode.visible(false);
      if (bgNode || gridNode) {
        stageRef.current.batchDraw();
      }
    }
    const stageScale = stageRef.current.scaleX() || 1;
    const dataUrl = stageRef.current.toDataURL({
      pixelRatio: pixelRatio / stageScale,
      mimeType: 'image/png',
    });
    triggerDownload(dataUrl, `${sanitizeFilename(projectName)}.png`);
  } finally {
    if (transparent) {
      if (bgNode) bgNode.visible(prevBgVisible);
      if (gridNode) gridNode.visible(prevGridVisible);
      if (bgNode || gridNode) {
        stageRef.current.batchDraw();
      }
    }
  }
}
