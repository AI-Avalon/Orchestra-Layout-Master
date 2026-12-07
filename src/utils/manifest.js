import { STAGE_SCALES, DEFAULT_STAGE_SCALE, SVG_BASE } from '../constants/layout.js';

function safeDecode(value) {
  if (typeof value !== 'string') return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Compute pixel display dimensions from physical SVG `mm` measurements and stage scale.
 */
export function computeAssetPixelSize(wMm, hMm, scaleOrPxPerMm = DEFAULT_STAGE_SCALE) {
  const pxPerMm =
    typeof scaleOrPxPerMm === 'number' && Number.isFinite(scaleOrPxPerMm) && scaleOrPxPerMm > 0
      ? scaleOrPxPerMm
      : (STAGE_SCALES[scaleOrPxPerMm]?.pxPerMm || STAGE_SCALES[DEFAULT_STAGE_SCALE].pxPerMm);

  if (!Number.isFinite(wMm) || wMm <= 0 || !Number.isFinite(hMm) || hMm <= 0) {
    return { w: 60, h: 60 };
  }

  let w = wMm * pxPerMm;
  let h = hMm * pxPerMm;
  const maxEdge = Math.max(w, h);
  if (maxEdge > 480) {
    const ratio = 480 / maxEdge;
    w *= ratio;
    h *= ratio;
  } else if (maxEdge < 24) {
    const ratio = 24 / maxEdge;
    w *= ratio;
    h *= ratio;
  }

  return {
    w: Math.round(w * 10) / 10,
    h: Math.round(h * 10) / 10,
  };
}

/**
 * Parse `/svg/manifest.json` into grouped folders and a flat searchable list.
 * Supports both `[name, wMm, hMm]` tuples and legacy `string` entries.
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

    for (const entry of files) {
      let rawName = null;
      let wMm = null;
      let hMm = null;
      if (typeof entry === 'string') {
        rawName = entry;
      } else if (Array.isArray(entry) && typeof entry[0] === 'string') {
        rawName = entry[0];
        if (typeof entry[1] === 'number' && Number.isFinite(entry[1])) wMm = entry[1];
        if (typeof entry[2] === 'number' && Number.isFinite(entry[2])) hMm = entry[2];
      }
      if (!rawName) continue;

      const decodedName = safeDecode(rawName);
      const src = `${SVG_BASE}/${encodeURIComponent(decodedFolder)}/${encodeURIComponent(decodedName)}.svg`;
      const searchKey = `${decodedFolder} ${decodedName}`.toLowerCase();
      const item = {
        name: decodedName,
        folder: decodedFolder,
        src,
        wMm,
        hMm,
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
 * Find the first matching SVG asset item object by exact name, then substring match.
 */
export function findAssetItem(allAssets, keywords) {
  if (!Array.isArray(allAssets) || !allAssets.length || !Array.isArray(keywords)) {
    return null;
  }
  for (const kw of keywords) {
    const exact = allAssets.find((a) => a.name === kw);
    if (exact) return exact;
  }
  for (const kw of keywords) {
    const partial = allAssets.find((a) => a.name.includes(kw));
    if (partial) return partial;
  }
  return null;
}

/**
 * Find the first matching SVG asset src by exact name, then substring match.
 */
export function findAsset(allAssets, keywords) {
  return findAssetItem(allAssets, keywords)?.src || null;
}
