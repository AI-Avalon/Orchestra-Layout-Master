export const API_TOKEN_KEY = 'olm-api-token';
export const THEME_KEY = 'olm-theme';
export const CURRENT_PROJECT_KEY = 'olm-current-project-id';
export const PROJECTS_LIST_KEY = 'olm-projects-list';
export const HELP_SEEN_KEY = 'olm-v3';

const PROJECT_KEY_PREFIX = 'olm-project-';
const MAX_LOCAL_PROJECTS = 20;
const QUOTA_TRIM_LIMIT = 5;

function isQuotaError(err) {
  return (
    err?.name === 'QuotaExceededError' ||
    err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err?.code === 22 ||
    err?.code === 1014
  );
}

export function safeGet(key, fallback = null) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function safeSessionGet(key, fallback = '') {
  try {
    const val = sessionStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function safeSessionSet(key, value) {
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeSessionRemove(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

export function getLocalProjectsList() {
  try {
    const raw = localStorage.getItem(PROJECTS_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildUpdatedList(data, maxItems) {
  const list = getLocalProjectsList().filter((p) => p && typeof p.id === 'string');
  const meta = {
    id: data.id,
    name: data.name,
    timestamp: data.timestamp || new Date().toISOString(),
    itemCount: Array.isArray(data.elements) ? data.elements.length : 0,
  };
  const next = list.filter((p) => p.id !== data.id);
  next.unshift(meta);
  const evicted = next.splice(maxItems);
  for (const old of evicted) {
    safeRemove(`${PROJECT_KEY_PREFIX}${old.id}`);
  }
  return next;
}

function writeProjectAndMeta(data, maxItems) {
  const payload = JSON.stringify(data);
  const nextList = buildUpdatedList(data, maxItems);
  localStorage.setItem(`${PROJECT_KEY_PREFIX}${data.id}`, payload);
  localStorage.setItem(CURRENT_PROJECT_KEY, data.id);
  localStorage.setItem(PROJECTS_LIST_KEY, JSON.stringify(nextList));
}

/**
 * Save a project to localStorage with quota eviction and bgImage stripping fallback.
 */
export function saveLocalProject(data) {
  if (!data || !data.id) {
    return { ok: false, strippedBg: false };
  }

  try {
    writeProjectAndMeta(data, MAX_LOCAL_PROJECTS);
    return { ok: true, strippedBg: false };
  } catch (err) {
    if (!isQuotaError(err)) {
      return { ok: false, strippedBg: false };
    }
  }

  // Retry 1: trim oldest local projects down to QUOTA_TRIM_LIMIT
  try {
    writeProjectAndMeta(data, QUOTA_TRIM_LIMIT);
    return { ok: true, strippedBg: false };
  } catch (err) {
    if (!isQuotaError(err)) {
      return { ok: false, strippedBg: false };
    }
  }

  // Retry 2: strip bgImage on fallback copy
  if (data.bgImage) {
    try {
      const stripped = { ...data, bgImage: null };
      writeProjectAndMeta(stripped, QUOTA_TRIM_LIMIT);
      return { ok: true, strippedBg: true };
    } catch {
      return { ok: false, strippedBg: false };
    }
  }

  return { ok: false, strippedBg: false };
}

export function loadLocalProject(id) {
  if (!id) return null;
  try {
    const raw = localStorage.getItem(`${PROJECT_KEY_PREFIX}${id}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function removeLocalProject(id) {
  if (!id) return;
  safeRemove(`${PROJECT_KEY_PREFIX}${id}`);
  try {
    const updated = getLocalProjectsList().filter((p) => p && p.id !== id);
    localStorage.setItem(PROJECTS_LIST_KEY, JSON.stringify(updated));
  } catch {}
}
