import {
  DEFAULT_BG_COLOR,
  DEFAULT_PROJECT_NAME,
  DEFAULT_SHAPE_COLOR,
  DEFAULT_STAGE_SCALE,
  STAGE_SCALES,
} from '../constants/layout.js';
import { generateId } from './id.js';

export const PROJECT_ID_RE = /^(?:[0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const VALID_TYPES = new Set(['image', 'shape', 'text']);
const VALID_SHAPES = new Set(['rect', 'circle', 'star', 'arrow', 'line']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const BG_DATA_RE = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const ASSET_DATA_RE = /^data:image\/(png|jpeg|webp|gif|svg\+xml)(?:;charset=[^;,]+)?(?:;(base64))?,(.*)$/is;
const DANGEROUS_SVG_RE = /<script|javascript:|\bon[a-z]+\s*=|<foreignobject/i;

function decodeBase64(str) {
  const cleaned = str.replace(/\s+/g, '');
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(cleaned);
  }
  if (typeof globalThis.Buffer === 'function') {
    return globalThis.Buffer.from(cleaned, 'base64').toString('utf8');
  }
  throw new Error('Base64 decoder unavailable');
}

export function isValidProjectId(id) {
  return typeof id === 'string' && PROJECT_ID_RE.test(id);
}

/**
 * Validate an element image src: allows safe local /svg/ or legacy /assets/ paths,
 * and sanitized raster or SVG data URLs. Rejects external HTTP(S) and scriptable URLs.
 */
export function isSafeAssetSrc(src) {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  if (!s) return false;

  if (s.startsWith('/svg/') || s.startsWith('/assets/')) {
    if (s.includes('..') || s.includes('\\') || s.includes('\0') || /[\r\n]/.test(s)) {
      return false;
    }
    try {
      if (decodeURIComponent(s).includes('..')) return false;
    } catch {
      return false;
    }
    return true;
  }

  const m = ASSET_DATA_RE.exec(s);
  if (!m) return false;

  const subtype = m[1].toLowerCase();
  const isBase64 = Boolean(m[2]);
  const payload = m[3] || '';

  if (subtype === 'svg+xml') {
    let decoded = payload;
    try {
      decoded = isBase64 ? decodeBase64(payload) : decodeURIComponent(payload);
    } catch {
      return false;
    }
    if (DANGEROUS_SVG_RE.test(decoded) || DANGEROUS_SVG_RE.test(payload)) {
      return false;
    }
    return true;
  }

  if (isBase64) {
    return /^[A-Za-z0-9+/=\s]+$/.test(payload);
  }
  return false;
}

export function isSafeBgImage(src) {
  if (src === null || src === undefined) return true;
  if (typeof src !== 'string') return false;
  return BG_DATA_RE.test(src.trim());
}

function sanitizeColor(color, fallback) {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  if (SAFE_COLOR_RE.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizeKonvaId(id, idx) {
  if (typeof id === 'string') {
    const cleaned = id.replace(/[^A-Za-z0-9_-]/g, '');
    if (cleaned) return cleaned;
  }
  return `el-${idx}-${generateId()}`;
}

export function sanitizeElement(el, idx = 0) {
  if (!el || typeof el !== 'object' || Array.isArray(el)) return null;
  if (!VALID_TYPES.has(el.type)) return null;

  const x = typeof el.x === 'number' && Number.isFinite(el.x) ? el.x : 0;
  const y = typeof el.y === 'number' && Number.isFinite(el.y) ? el.y : 0;
  const rotation = typeof el.rotation === 'number' && Number.isFinite(el.rotation) ? el.rotation : 0;
  const scaleX =
    typeof el.scaleX === 'number' && Number.isFinite(el.scaleX) && el.scaleX !== 0
      ? Math.max(-20, Math.min(20, el.scaleX))
      : 1;
  const scaleY =
    typeof el.scaleY === 'number' && Number.isFinite(el.scaleY) && el.scaleY !== 0
      ? Math.max(-20, Math.min(20, el.scaleY))
      : 1;
  const opacity =
    typeof el.opacity === 'number' && Number.isFinite(el.opacity)
      ? Math.min(1, Math.max(0, el.opacity))
      : 1;
  const locked = Boolean(el.locked);
  const id = sanitizeKonvaId(el.id, idx);

  const rawLabel =
    typeof el.label === 'string' ? el.label : typeof el.name === 'string' ? el.name : '';
  const label = rawLabel.slice(0, 200);

  if (el.type === 'image') {
    if (!isSafeAssetSrc(el.src)) return null;
    const result = {
      id,
      type: 'image',
      src: el.src.trim(),
      label,
      x,
      y,
      rotation,
      scaleX,
      scaleY,
      opacity,
      locked,
    };
    if (typeof el.w === 'number' && Number.isFinite(el.w) && el.w >= 4 && el.w <= 2000) {
      result.w = el.w;
    }
    if (typeof el.h === 'number' && Number.isFinite(el.h) && el.h >= 4 && el.h <= 2000) {
      result.h = el.h;
    }
    if (el.labelColor) {
      result.labelColor = sanitizeColor(el.labelColor, '#000000');
    }
    return result;
  }

  if (el.type === 'shape') {
    const shapeType = VALID_SHAPES.has(el.shapeType) ? el.shapeType : 'rect';
    const result = {
      id,
      type: 'shape',
      shapeType,
      color: sanitizeColor(el.color, DEFAULT_SHAPE_COLOR),
      label,
      x,
      y,
      rotation,
      scaleX,
      scaleY,
      opacity,
      locked,
    };
    if (el.labelColor) {
      result.labelColor = sanitizeColor(el.labelColor, '#000000');
    }
    return result;
  }

  // type === 'text'
  return {
    id,
    type: 'text',
    text: typeof el.text === 'string' ? el.text.slice(0, 500) : '',
    fontSize:
      typeof el.fontSize === 'number' && Number.isFinite(el.fontSize)
        ? Math.min(200, Math.max(6, el.fontSize))
        : 24,
    color: sanitizeColor(el.color, '#000000'),
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    opacity,
    locked,
  };
}

export function validateProjectData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const id = isValidProjectId(raw.id) ? raw.id : generateId();
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 100)
      : DEFAULT_PROJECT_NAME;

  const elements = Array.isArray(raw.elements)
    ? raw.elements
        .slice(0, 1000)
        .map((el, idx) => sanitizeElement(el, idx))
        .filter(Boolean)
    : [];

  const bgImage = isSafeBgImage(raw.bgImage) ? raw.bgImage ?? null : null;
  const bgOpacity =
    typeof raw.bgOpacity === 'number' && Number.isFinite(raw.bgOpacity)
      ? Math.min(1, Math.max(0, raw.bgOpacity))
      : 0.4;
  const bgColor =
    typeof raw.bgColor === 'string' && HEX_COLOR_RE.test(raw.bgColor.trim())
      ? raw.bgColor.trim()
      : DEFAULT_BG_COLOR;

  const rawScale = raw.settings && typeof raw.settings === 'object' ? raw.settings.stageScale : null;
  const stageScale =
    typeof rawScale === 'string' && STAGE_SCALES[rawScale] ? rawScale : DEFAULT_STAGE_SCALE;

  const settings = {
    showLabelBg:
      raw.settings && typeof raw.settings === 'object' && raw.settings.showLabelBg !== undefined
        ? Boolean(raw.settings.showLabelBg)
        : true,
    snap:
      raw.settings && typeof raw.settings === 'object' ? Boolean(raw.settings.snap) : false,
    stageScale,
    showGuides:
      raw.settings && typeof raw.settings === 'object' && raw.settings.showGuides !== undefined
        ? Boolean(raw.settings.showGuides)
        : true,
  };

  const validated = {
    id,
    name,
    elements,
    bgImage,
    bgOpacity,
    bgColor,
    settings,
  };

  if (typeof raw.timestamp === 'string') {
    validated.timestamp = raw.timestamp;
  } else if (typeof raw.updatedAt === 'string') {
    validated.timestamp = raw.updatedAt;
  }

  return validated;
}
