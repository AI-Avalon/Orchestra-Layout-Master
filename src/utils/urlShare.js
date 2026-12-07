import { DEFAULT_BG_COLOR, DEFAULT_PROJECT_NAME, DEFAULT_SHAPE_COLOR } from '../constants/layout.js';
import { validateProjectData } from './validation.js';

const MAX_HASH_LENGTH = 64000;
const MAX_DECOMPRESSED_BYTES = 2 * 1024 * 1024;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url) {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deflateRaw(bytes) {
  if (typeof globalThis.CompressionStream !== 'function') return null;
  const cs = new globalThis.CompressionStream('deflate-raw');
  const writer = cs.writable.getWriter();
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  const ab = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(ab);
}

async function inflateRaw(bytes) {
  if (typeof globalThis.DecompressionStream !== 'function') {
    throw new Error('DecompressionStream unavailable');
  }
  const ds = new globalThis.DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});

  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error('Shared URL payload exceeds size limit');
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function compactSrc(src) {
  if (typeof src !== 'string') return '';
  if (!src.startsWith('/svg/')) return src;
  const rest = src.slice(5);
  return rest
    .split('/')
    .map((seg) => {
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    })
    .join('/');
}

function expandSrc(entry) {
  if (typeof entry !== 'string' || !entry) return '';
  if (entry.startsWith('/') || entry.startsWith('data:')) return entry;
  const parts = entry.split('/').map((seg) => encodeURIComponent(seg));
  return `/svg/${parts.join('/')}`;
}

function roundNum(v) {
  return Math.round((Number(v) || 0) * 10) / 10;
}

function buildCompactPayload({ name, bgColor, elements, settings }) {
  const srcList = [];
  const srcIndexMap = new Map();
  const internSrc = (raw) => {
    const compacted = compactSrc(raw);
    let idx = srcIndexMap.get(compacted);
    if (idx === undefined) {
      idx = srcList.length;
      srcList.push(compacted);
      srcIndexMap.set(compacted, idx);
    }
    return idx;
  };

  const rows = (elements || []).slice(0, 1000).map((el) => {
    const x = roundNum(el.x);
    const y = roundNum(el.y);
    const rot = roundNum(el.rotation || 0);
    const extra = {};
    if (el.scaleX && el.scaleX !== 1) extra.sx = roundNum(el.scaleX);
    if (el.scaleY && el.scaleY !== 1) extra.sy = roundNum(el.scaleY);
    if (el.opacity !== undefined && el.opacity !== 1) extra.op = roundNum(el.opacity);
    if (el.locked) extra.lk = 1;
    if (el.w) extra.w = roundNum(el.w);
    if (el.h) extra.h = roundNum(el.h);
    if (el.labelColor) extra.lc = el.labelColor;

    if (el.type === 'image') {
      const row = ['i', internSrc(el.src), el.label || '', x, y, rot];
      if (Object.keys(extra).length > 0) row.push(extra);
      return row;
    }
    if (el.type === 'shape') {
      if (el.color && el.color !== DEFAULT_SHAPE_COLOR) extra.c = el.color;
      const row = ['s', el.shapeType || 'rect', el.label || '', x, y, rot];
      if (Object.keys(extra).length > 0) row.push(extra);
      return row;
    }
    if (el.color && el.color !== '#18181b') extra.c = el.color;
    if (el.fontSize && el.fontSize !== 24) extra.fs = el.fontSize;
    const row = ['t', el.text || '', '', x, y, rot];
    if (Object.keys(extra).length > 0) row.push(extra);
    return row;
  });

  const payload = {
    v: 1,
    n: name && name !== DEFAULT_PROJECT_NAME ? name : undefined,
    bg: bgColor && bgColor !== DEFAULT_BG_COLOR ? bgColor : undefined,
    st: settings,
    s: srcList,
    e: rows,
  };
  return JSON.stringify(payload);
}

function expandCompactPayload(parsed) {
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.e)) {
    return null;
  }
  const srcList = Array.isArray(parsed.s) ? parsed.s : [];
  const elements = parsed.e.map((row, idx) => {
    if (!Array.isArray(row) || row.length < 5) return null;
    const [kind, a, b, x, y, rot = 0, extra = {}] = row;
    const base = {
      id: `sh-${idx}`,
      x: Number(x) || 0,
      y: Number(y) || 0,
      rotation: Number(rot) || 0,
      scaleX: extra?.sx ?? 1,
      scaleY: extra?.sy ?? 1,
      opacity: extra?.op ?? 1,
      locked: Boolean(extra?.lk),
    };
    if (kind === 'i') {
      const rawSrc = typeof a === 'number' ? srcList[a] : a;
      const out = {
        ...base,
        type: 'image',
        src: expandSrc(rawSrc),
        label: typeof b === 'string' ? b : '',
      };
      if (extra?.w) out.w = extra.w;
      if (extra?.h) out.h = extra.h;
      if (extra?.lc) out.labelColor = extra.lc;
      return out;
    }
    if (kind === 's') {
      const out = {
        ...base,
        type: 'shape',
        shapeType: typeof a === 'string' ? a : 'rect',
        label: typeof b === 'string' ? b : '',
        color: extra?.c || DEFAULT_SHAPE_COLOR,
      };
      if (extra?.lc) out.labelColor = extra.lc;
      return out;
    }
    return {
      ...base,
      type: 'text',
      text: typeof a === 'string' ? a : '',
      color: extra?.c || '#18181b',
      fontSize: extra?.fs ?? 24,
    };
  }).filter(Boolean);

  return validateProjectData({
    name: parsed.n || DEFAULT_PROJECT_NAME,
    bgColor: parsed.bg || DEFAULT_BG_COLOR,
    bgImage: null,
    settings: parsed.st || {},
    elements,
  });
}

export async function encodeLayoutToHash(data) {
  const compactJson = buildCompactPayload(data);
  const rawBytes = textEncoder.encode(compactJson);
  try {
    const deflated = await deflateRaw(rawBytes);
    if (deflated) {
      return `#d=${bytesToBase64Url(deflated)}`;
    }
  } catch {
    // Fallback to uncompressed url-safe base64
  }
  return `#u=${bytesToBase64Url(rawBytes)}`;
}

export async function decodeLayoutFromHash(hash) {
  if (typeof hash !== 'string') return null;
  const trimmed = hash.trim();
  if (!trimmed || trimmed.length > MAX_HASH_LENGTH) return null;

  let jsonText = null;
  if (trimmed.startsWith('#d=')) {
    const bytes = base64UrlToBytes(trimmed.slice(3));
    const inflated = await inflateRaw(bytes);
    jsonText = textDecoder.decode(inflated);
  } else if (trimmed.startsWith('#u=')) {
    const bytes = base64UrlToBytes(trimmed.slice(3));
    if (bytes.byteLength > MAX_DECOMPRESSED_BYTES) return null;
    jsonText = textDecoder.decode(bytes);
  } else {
    return null;
  }

  const parsed = JSON.parse(jsonText);
  if (parsed && parsed.v === 1 && Array.isArray(parsed.e)) {
    return expandCompactPayload(parsed);
  }
  return validateProjectData(parsed);
}
