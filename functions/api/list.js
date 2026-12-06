import {
  buildContentsUrl,
  buildCorsHeaders,
  checkAuth,
  fetchWithTimeout,
  ghHeaders,
  isValidProjectId,
  jsonResponse,
  optionsResponse,
  validateEnv,
} from './_shared.js';

const MAX_LIST_ITEMS = 40;
const MAX_RAW_FILE_BYTES = 1_000_000;

export async function onRequestOptions({ request, env }) {
  return optionsResponse(request, env, 'GET, OPTIONS');
}

export async function onRequestGet(context) {
  const { env, request } = context;
  const cacheControl = env?.API_AUTH_TOKEN ? 'private, no-store' : 'private, max-age=30';
  const headers = buildCorsHeaders(request, env, 'GET, OPTIONS', {
    'Cache-Control': cacheControl,
  });

  if (!validateEnv(env)) {
    return jsonResponse({ ok: false, error: 'Server configuration error' }, 500, headers);
  }

  const authError = checkAuth(request, env, headers);
  if (authError) return authError;

  const checkOnly = new URL(request.url).searchParams.get('check') === '1';

  try {
    if (checkOnly) {
      const checkUrl = buildContentsUrl(env, 'layouts?per_page=1');
      const checkRes = await fetchWithTimeout(checkUrl, { headers: ghHeaders(env) });
      if (checkRes.status === 200 || checkRes.status === 404) {
        return jsonResponse({ ok: true }, 200, headers);
      }
      console.error('List API check upstream error:', checkRes.status);
      return jsonResponse({ ok: false, error: 'Upstream storage error' }, 502, headers);
    }

    const url = buildContentsUrl(env, 'layouts');
    const res = await fetchWithTimeout(url, { headers: ghHeaders(env) });

    if (res.status === 404) {
      return jsonResponse([], 200, headers);
    }
    if (!res.ok) {
      console.error('List API upstream error:', res.status);
      return jsonResponse({ error: 'Upstream storage error' }, 502, headers);
    }

    const files = await res.json();
    if (!Array.isArray(files)) {
      return jsonResponse({ error: 'Invalid upstream response' }, 502, headers);
    }

    const validItems = [];
    for (const f of files) {
      if (!f || f.type !== 'file' || typeof f.name !== 'string' || !f.name.endsWith('.json')) {
        continue;
      }
      const id = f.name.replace(/\.json$/, '');
      if (!isValidProjectId(id)) continue;
      validItems.push({ f, id });
      if (validItems.length >= MAX_LIST_ITEMS) break;
    }

    const projectList = await Promise.all(
      validItems.map(async ({ f, id }) => {
        let name = id;
        let timestamp = null;
        let itemCount = null;

        const canFetchRaw =
          typeof f.download_url === 'string' &&
          f.download_url.startsWith('https://raw.githubusercontent.com/') &&
          typeof f.size === 'number' &&
          f.size <= MAX_RAW_FILE_BYTES;

        if (canFetchRaw) {
          try {
            const r = await fetchWithTimeout(f.download_url, {
              headers: {
                Authorization: `Bearer ${env.GH_TOKEN}`,
                'User-Agent': 'Orchestra-Layout-Master-Worker',
              },
            });
            if (r.ok) {
              const data = await r.json();
              if (data && typeof data === 'object') {
                name = typeof data.name === 'string' && data.name ? data.name : id;
                timestamp =
                  (typeof data.timestamp === 'string' && data.timestamp) ||
                  (typeof data.updatedAt === 'string' && data.updatedAt) ||
                  null;
                itemCount = Array.isArray(data.elements) ? data.elements.length : 0;
              }
            }
          } catch {
            // Fallback to safe defaults
          }
        }

        return { id, name, timestamp, itemCount, size: f.size };
      })
    );

    projectList.sort((a, b) => {
      const tsA = a.timestamp ? Date.parse(a.timestamp) : NaN;
      const tsB = b.timestamp ? Date.parse(b.timestamp) : NaN;
      const validA = Number.isFinite(tsA);
      const validB = Number.isFinite(tsB);
      if (validA && validB) return tsB - tsA;
      return (validB ? 1 : 0) - (validA ? 1 : 0);
    });

    return jsonResponse(projectList, 200, headers);
  } catch (err) {
    console.error('List API error:', err?.message);
    return jsonResponse({ error: 'Failed to fetch project list' }, 500, headers);
  }
}
