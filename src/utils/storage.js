export const API_TOKEN_KEY = 'olm-api-token';
export const THEME_KEY = 'olm-theme';
export const CURRENT_PROJECT_KEY = 'olm-current-project-id';
export const PROJECTS_LIST_KEY = 'olm-projects-list';
export const HELP_SEEN_KEY = 'olm-v3';
export const STAGE_SCALE_KEY = 'olm-stage-scale';
export const STAGE_GUIDES_KEY = 'olm-stage-guides';

const PROJECT_KEY_PREFIX = 'olm-project-';
const MAX_LOCAL_PROJECTS = 20;
const QUOTA_TRIM_LIMIT = 5;

const IDB_NAME = 'olm-db';
const IDB_VERSION = 1;
const IDB_STORE = 'projects';

let dbPromise = null;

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

  try {
    writeProjectAndMeta(data, QUOTA_TRIM_LIMIT);
    return { ok: true, strippedBg: false };
  } catch (err) {
    if (!isQuotaError(err)) {
      return { ok: false, strippedBg: false };
    }
  }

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

function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function idbRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectOffline(data) {
  if (!data || !data.id) {
    return { ok: false, strippedBg: false, backend: null };
  }

  const record = {
    ...data,
    updatedAt: data.updatedAt || data.timestamp || new Date().toISOString(),
  };

  const db = await openDatabase();
  if (db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      await idbRequest(tx.objectStore(IDB_STORE).put(record));
      safeSet(CURRENT_PROJECT_KEY, record.id);
      return { ok: true, strippedBg: false, backend: 'indexeddb' };
    } catch {
      // Fallback to localStorage below
    }
  }

  const res = saveLocalProject(record);
  return { ...res, backend: res.ok ? 'localstorage' : null };
}

export async function loadProjectOffline(id) {
  if (!id) return null;

  const db = await openDatabase();
  if (db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const rec = await idbRequest(tx.objectStore(IDB_STORE).get(id));
      if (rec) return rec;
    } catch {
      // Fallback to localStorage
    }
  }

  const legacy = loadLocalProject(id);
  if (legacy && db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      await idbRequest(tx.objectStore(IDB_STORE).put(legacy));
    } catch {}
  }
  return legacy;
}

export async function removeProjectOffline(id) {
  if (!id) return;
  const db = await openDatabase();
  if (db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      await idbRequest(tx.objectStore(IDB_STORE).delete(id));
    } catch {}
  }
  removeLocalProject(id);
}

export async function listProjectsOffline() {
  const byId = new Map();
  const db = await openDatabase();

  if (db) {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const all = await idbRequest(tx.objectStore(IDB_STORE).getAll());
      if (Array.isArray(all)) {
        for (const item of all) {
          if (!item || typeof item.id !== 'string') continue;
          byId.set(item.id, {
            id: item.id,
            name: item.name || '無題の図面',
            timestamp: item.updatedAt || item.timestamp || null,
            itemCount: Array.isArray(item.elements) ? item.elements.length : 0,
            hasBg: Boolean(item.bgImage),
          });
        }
      }
    } catch {
      // Continue with localStorage fallback
    }
  }

  // Merge legacy localStorage projects (and migrate lazily)
  const legacyList = getLocalProjectsList();
  for (const meta of legacyList) {
    if (!meta || typeof meta.id !== 'string' || byId.has(meta.id)) continue;
    byId.set(meta.id, {
      id: meta.id,
      name: meta.name || '無題の図面',
      timestamp: meta.timestamp || null,
      itemCount: typeof meta.itemCount === 'number' ? meta.itemCount : 0,
    });
    if (db) {
      const full = loadLocalProject(meta.id);
      if (full) {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          await idbRequest(tx.objectStore(IDB_STORE).put(full));
        } catch {}
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const tsA = a.timestamp ? Date.parse(a.timestamp) : NaN;
    const tsB = b.timestamp ? Date.parse(b.timestamp) : NaN;
    const validA = Number.isFinite(tsA);
    const validB = Number.isFinite(tsB);
    if (validA && validB) return tsB - tsA;
    return (validB ? 1 : 0) - (validA ? 1 : 0);
  });
}
