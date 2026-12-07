import {
  KV_KEY_PREFIX,
  buildContentsUrl,
  buildCorsHeaders,
  checkAuth,
  decodeBase64Utf8,
  fetchWithTimeout,
  getStorageBackend,
  ghHeaders,
  isValidProjectId,
  jsonResponse,
  optionsResponse,
} from './_shared.js';

export async function onRequestOptions({ request, env }) {
  return optionsResponse(request, env, 'GET, OPTIONS');
}

export async function onRequestGet(context) {
  const { env, request } = context;
  const headers = buildCorsHeaders(request, env, 'GET, OPTIONS');
  const backend = getStorageBackend(env);

  if (!backend) {
    return jsonResponse({ ok: false, error: 'Server storage is not configured' }, 503, headers);
  }

  if (env.API_REQUIRE_AUTH_ON_LOAD === 'true') {
    const authError = checkAuth(request, env, headers);
    if (authError) return authError;
  }

  const id = new URL(request.url).searchParams.get('id');
  if (!isValidProjectId(id)) {
    return jsonResponse({ error: 'Invalid ID' }, 400, headers);
  }

  if (backend === 'kv') {
    try {
      const raw = await env.LAYOUTS_KV.get(`${KV_KEY_PREFIX}${id}`, 'text');
      if (!raw) {
        return jsonResponse({ error: 'Not Found' }, 404, headers);
      }
      const parsed = JSON.parse(raw);
      return jsonResponse(parsed, 200, headers);
    } catch (err) {
      console.error('Load API KV error:', err?.message);
      return jsonResponse({ error: 'Failed to load project' }, 500, headers);
    }
  }

  const url = buildContentsUrl(env, `layouts/${encodeURIComponent(id)}.json`);

  try {
    const res = await fetchWithTimeout(url, { headers: ghHeaders(env) });

    if (res.status === 404) {
      return jsonResponse({ error: 'Not Found' }, 404, headers);
    }
    if (!res.ok) {
      console.error('Load API upstream error:', res.status);
      return jsonResponse({ error: 'Upstream storage error' }, 502, headers);
    }

    const json = await res.json();
    let decodedText;

    if (typeof json.content === 'string' && json.content.length > 0) {
      decodedText = decodeBase64Utf8(json.content);
    } else if (typeof json.sha === 'string' && json.sha.length > 0) {
      const blobUrl = `https://api.github.com/repos/${encodeURIComponent(env.GH_OWNER)}/${encodeURIComponent(env.GH_REPO)}/git/blobs/${encodeURIComponent(json.sha)}`;
      const blobRes = await fetchWithTimeout(blobUrl, { headers: ghHeaders(env) });
      if (!blobRes.ok) {
        console.error('Load API blob upstream error:', blobRes.status);
        return jsonResponse({ error: 'Upstream storage error' }, 502, headers);
      }
      const blobJson = await blobRes.json();
      if (typeof blobJson.content !== 'string') {
        return jsonResponse({ error: 'Upstream storage error' }, 502, headers);
      }
      decodedText = decodeBase64Utf8(blobJson.content);
    } else {
      return jsonResponse({ error: 'Upstream storage error' }, 502, headers);
    }

    const parsed = JSON.parse(decodedText);
    return jsonResponse(parsed, 200, headers);
  } catch (err) {
    console.error('Load API error:', err?.message);
    return jsonResponse({ error: 'Failed to load project' }, 500, headers);
  }
}
