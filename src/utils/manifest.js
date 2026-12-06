import { SVG_BASE } from '../constants/layout.js';

function safeDecode(value) {
  if (typeof value !== 'string') return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Parse `/svg/manifest.json` into grouped folders and a flat searchable list.
 */
export function parseManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') {
    return { folders: {}, flat: [] };
  }

  const folders = {};
  const flat = [];

  for (const [rawFolder, files] of Object.entries(manifest)) {
    if (!Array.isArray(files)) continue;
    const decodedFolder = safeDecode(rawFolder);
    const items = [];

    for (const rawName of files) {
      if (typeof rawName !== 'string') continue;
      const decodedName = safeDecode(rawName);
      const src = `${SVG_BASE}/${encodeURIComponent(decodedFolder)}/${encodeURIComponent(decodedName)}.svg`;
      const searchKey = `${decodedFolder} ${decodedName}`.toLowerCase();
      const item = {
        name: decodedName,
        folder: decodedFolder,
        src,
        searchKey,
      };
      items.push(item);
      flat.push(item);
    }

    if (items.length > 0) {
      folders[decodedFolder] = items;
    }
  }

  return { folders, flat };
}

/**
 * Find the first matching SVG asset src by exact name, then substring match.
 */
export function findAsset(allAssets, keywords) {
  if (!Array.isArray(allAssets) || !allAssets.length || !Array.isArray(keywords)) {
    return null;
  }
  for (const kw of keywords) {
    const exact = allAssets.find((a) => a.name === kw);
    if (exact) return exact.src;
  }
  for (const kw of keywords) {
    const partial = allAssets.find((a) => a.name.includes(kw));
    if (partial) return partial.src;
  }
  return null;
}
