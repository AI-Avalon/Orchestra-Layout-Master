export const PROJECT_ID_RE =
  /^(?:[0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export const REPO_PART_RE = /^[A-Za-z0-9_.-]{1,100}$/;
export const KV_KEY_PREFIX = 'project:';

const BG_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const BG_IMAGE_RE = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

export function hasKvBinding(env) {
  return Boolean(
    env &&
      typeof env === 'object' &&
      env.LAYOUTS_KV &&
      typeof env.LAYOUTS_KV.get === 'function' &&
      typeof env.LAYOUTS_KV.put === 'function' &&
      typeof env.LAYOUTS_KV.list === 'function' &&
      typeof env.LAYOUTS_KV.delete === 'function'
  );
}

export function validateEnv(env) {
  if (!env || typeof env !== 'object') return false;
  if (typeof env.GH_TOKEN !== 'string' || env.GH_TOKEN.length === 0) return false;
  if (typeof env.GH_OWNER !== 'string' || !REPO_PART_RE.test(env.GH_OWNER)) return false;
  if (typeof env.GH_REPO !== 'string' || !REPO_PART_RE.test(env.GH_REPO)) return false;
  return true;
}

export function getStorageBackend(env) {
  if (hasKvBinding(env)) return 'kv';
  if (validateEnv(env)) return 'github';
  return null;
}

export function getKvTtl(env) {
  const raw = env?.SHARE_TTL_SECONDS;
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 60) return num;
  return null;
}

export function buildCorsHeaders(request, env, methods, extra = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
    Vary: 'Origin',
  };

  const origin = request?.headers?.get('Origin');
  if (origin) {
    let requestOrigin = '';
    try {
      requestOrigin = new URL(request.url).origin;
    } catch {
      requestOrigin = '';
    }

    const allowedOrigins =
      typeof env?.ALLOWED_ORIGINS === 'string'
        ? env.ALLOWED_ORIGINS.split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    if (origin === requestOrigin || allowedOrigins.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
    }
  }

  return { ...headers, ...extra };
}

export function optionsResponse(request, env, methods) {
  const headers = buildCorsHeaders(request, env, methods, {
    'Access-Control-Max-Age': '86400',
  });
  delete headers['Content-Type'];
  return new Response(null, { status: 204, headers });
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers });
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    const byteA = i < bufA.length ? bufA[i] : 0;
    const byteB = i < bufB.length ? bufB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

export function checkAuth(request, env, corsHeaders = { 'Content-Type': 'application/json' }) {
  if (!env?.API_AUTH_TOKEN) return null;

  let token = '';
  const authHeader = request?.headers?.get('Authorization');
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match) token = match[1].trim();
  }
  if (!token) {
    const apiKey = request?.headers?.get('X-API-Key');
    if (apiKey) token = apiKey.trim();
  }

  if (!token || !constantTimeEqual(token, env.API_AUTH_TOKEN)) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401, corsHeaders);
  }
  return null;
}

export function ghHeaders(env, extra = {}) {
  return {
    Authorization: `Bearer ${env.GH_TOKEN}`,
    'User-Agent': 'Orchestra-Layout-Master-Worker',
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

export async function fetchWithTimeout(url, options = {}, ms = 10000) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' && !options.signal) {
    return fetch(url, { ...options, signal: AbortSignal.timeout(ms) });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Request timeout')), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function encodeBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function decodeBase64Utf8(b64) {
  const clean = String(b64).replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function sanitizeCommitText(str, maxLen = 80) {
  if (typeof str !== 'string') return '';
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out += code < 0x20 || code === 0x7f ? ' ' : str[i];
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function isValidProjectId(id) {
  return typeof id === 'string' && PROJECT_ID_RE.test(id);
}

export function buildContentsUrl(env, path) {
  return `https://api.github.com/repos/${encodeURIComponent(env.GH_OWNER)}/${encodeURIComponent(env.GH_REPO)}/contents/${path}`;
}

export function validateSavePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Payload must be a JSON object' };
  }

  if (!isValidProjectId(body.id)) {
    return { ok: false, error: 'Invalid project ID' };
  }

  if (!Array.isArray(body.elements) || body.elements.length > 1000) {
    return { ok: false, error: 'Invalid elements' };
  }

  let name = '無題の図面';
  if (body.name !== undefined && body.name !== null) {
    if (typeof body.name !== 'string') {
      return { ok: false, error: 'Invalid project name' };
    }
    const sanitized = sanitizeCommitText(body.name, 100);
    if (sanitized) name = sanitized;
  }

  let bgColor = '#ffffff';
  if (body.bgColor !== undefined && body.bgColor !== null) {
    if (typeof body.bgColor !== 'string' || !BG_COLOR_RE.test(body.bgColor)) {
      return { ok: false, error: 'Invalid background color' };
    }
    bgColor = body.bgColor;
  }

  let bgOpacity = 0.4;
  if (body.bgOpacity !== undefined && body.bgOpacity !== null) {
    if (
      typeof body.bgOpacity !== 'number' ||
      !Number.isFinite(body.bgOpacity) ||
      body.bgOpacity < 0 ||
      body.bgOpacity > 1
    ) {
      return { ok: false, error: 'Invalid background opacity' };
    }
    bgOpacity = body.bgOpacity;
  }

  let bgImage = null;
  if (body.bgImage !== undefined && body.bgImage !== null) {
    if (typeof body.bgImage !== 'string' || !BG_IMAGE_RE.test(body.bgImage)) {
      return { ok: false, error: 'Invalid background image' };
    }
    bgImage = body.bgImage;
  }

  let settings = {};
  if (body.settings !== undefined) {
    if (typeof body.settings !== 'object' || body.settings === null || Array.isArray(body.settings)) {
      return { ok: false, error: 'Invalid settings' };
    }
    settings = body.settings;
  }

  let timestamp = new Date().toISOString();
  if (body.timestamp !== undefined && body.timestamp !== null) {
    if (typeof body.timestamp !== 'string' || body.timestamp.length > 64) {
      return { ok: false, error: 'Invalid timestamp' };
    }
    timestamp = body.timestamp;
  }

  return {
    ok: true,
    data: {
      id: body.id,
      name,
      elements: body.elements,
      bgImage,
      bgOpacity,
      bgColor,
      settings,
      timestamp,
      updatedAt: new Date().toISOString(),
    },
  };
}
