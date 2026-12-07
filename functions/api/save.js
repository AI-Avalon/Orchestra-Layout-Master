import {
  KV_KEY_PREFIX,
  buildContentsUrl,
  buildCorsHeaders,
  checkAuth,
  encodeBase64Utf8,
  fetchWithTimeout,
  getKvTtl,
  getStorageBackend,
  ghHeaders,
  jsonResponse,
  optionsResponse,
  sanitizeCommitText,
  validateSavePayload,
} from './_shared.js';

const MAX_BODY_BYTES = 5 * 1024 * 1024;

export async function onRequestOptions({ request, env }) {
  return optionsResponse(request, env, 'POST, OPTIONS');
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const headers = buildCorsHeaders(request, env, 'POST, OPTIONS');
  const backend = getStorageBackend(env);

  if (!backend) {
    return jsonResponse({ ok: false, error: 'Server storage is not configured' }, 503, headers);
  }

  const authError = checkAuth(request, env, headers);
  if (authError) return authError;

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse({ ok: false, error: 'Unsupported Media Type' }, 415, headers);
  }

  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Payload too large' }, 413, headers);
    }
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch (err) {
    console.error('Save API body read error:', err?.message);
    return jsonResponse({ ok: false, error: 'Failed to read request body' }, 400, headers);
  }

  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Payload too large' }, 413, headers);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON' }, 400, headers);
  }

  const validation = validateSavePayload(body);
  if (!validation.ok) {
    return jsonResponse({ ok: false, error: validation.error }, 400, headers);
  }

  const { data } = validation;
  const id = data.id;

  if (backend === 'kv') {
    try {
      const serialized = JSON.stringify(data);
      const ttl = getKvTtl(env);
      const kvOptions = {
        metadata: {
          id,
          name: data.name,
          timestamp: data.timestamp,
          updatedAt: data.updatedAt,
          itemCount: data.elements.length,
          size: serialized.length,
        },
      };
      if (ttl) {
        kvOptions.expirationTtl = ttl;
      }
      await env.LAYOUTS_KV.put(`${KV_KEY_PREFIX}${id}`, serialized, kvOptions);
      return jsonResponse({ ok: true, id, backend: 'kv' }, 200, headers);
    } catch (err) {
      console.error('Save API KV error:', err?.message);
      return jsonResponse({ ok: false, error: 'Failed to save project' }, 502, headers);
    }
  }

  const url = buildContentsUrl(env, `layouts/${encodeURIComponent(id)}.json`);

  try {
    let sha = null;
    const check = await fetchWithTimeout(url, { headers: ghHeaders(env) });
    if (check.status === 404) {
      sha = null;
    } else if (check.ok) {
      const existing = await check.json();
      sha = existing.sha || null;
    } else {
      console.error('Save API SHA check error:', check.status);
      return jsonResponse({ ok: false, error: 'Upstream storage check failed' }, 502, headers);
    }

    const content = encodeBase64Utf8(JSON.stringify(data, null, 2));
    const commitName = sanitizeCommitText(data.name || '無題の図面') || '無題の図面';

    const res = await fetchWithTimeout(url, {
      method: 'PUT',
      headers: ghHeaders(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        message: `Save: ${commitName} (${id.slice(0, 8)})`,
        content,
        ...(sha && { sha }),
      }),
    });

    if (res.ok) {
      return jsonResponse({ ok: true, id, backend: 'github' }, 200, headers);
    }
    if (res.status === 409) {
      return jsonResponse({ ok: false, error: 'Conflict: concurrent update' }, 409, headers);
    }

    console.error('Save API upstream error:', res.status);
    return jsonResponse({ ok: false, error: 'Failed to save project' }, 502, headers);
  } catch (err) {
    console.error('Save API error:', err?.message);
    return jsonResponse({ ok: false, error: 'Failed to save project' }, 502, headers);
  }
}
