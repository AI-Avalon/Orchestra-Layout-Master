import {
  buildContentsUrl,
  buildCorsHeaders,
  checkAuth,
  fetchWithTimeout,
  ghHeaders,
  isValidProjectId,
  jsonResponse,
  optionsResponse,
  sanitizeCommitText,
  validateEnv,
} from './_shared.js';

export async function onRequestOptions({ request, env }) {
  return optionsResponse(request, env, 'DELETE, OPTIONS');
}

export async function onRequestDelete(context) {
  const { env, request } = context;
  const headers = buildCorsHeaders(request, env, 'DELETE, OPTIONS');

  if (!validateEnv(env)) {
    return jsonResponse({ ok: false, error: 'Server configuration error' }, 500, headers);
  }

  const authError = checkAuth(request, env, headers);
  if (authError) return authError;

  const id = new URL(request.url).searchParams.get('id');
  if (!isValidProjectId(id)) {
    return jsonResponse({ ok: false, error: 'Invalid ID' }, 400, headers);
  }

  const url = buildContentsUrl(env, `layouts/${encodeURIComponent(id)}.json`);

  try {
    const getRes = await fetchWithTimeout(url, { headers: ghHeaders(env) });

    if (getRes.status === 404) {
      return jsonResponse({ ok: false, error: 'Not Found' }, 404, headers);
    }
    if (!getRes.ok) {
      console.error('Delete API lookup error:', getRes.status);
      return jsonResponse({ ok: false, error: 'Upstream storage error' }, 502, headers);
    }

    const fileData = await getRes.json();

    const delRes = await fetchWithTimeout(url, {
      method: 'DELETE',
      headers: ghHeaders(env, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        message: `Delete project: ${sanitizeCommitText(id, 40)}`,
        sha: fileData.sha,
      }),
    });

    if (delRes.status === 409) {
      return jsonResponse({ ok: false, error: 'Conflict: concurrent update' }, 409, headers);
    }
    if (!delRes.ok) {
      console.error('Delete API upstream error:', delRes.status);
      return jsonResponse({ ok: false, error: 'Failed to delete project' }, 502, headers);
    }

    return jsonResponse({ ok: true, message: 'Deleted' }, 200, headers);
  } catch (err) {
    console.error('Delete API error:', err?.message);
    return jsonResponse({ ok: false, error: 'Failed to delete project' }, 500, headers);
  }
}
