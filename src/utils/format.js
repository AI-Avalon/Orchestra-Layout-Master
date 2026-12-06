const INVALID_FILENAME_CHARS = new Set(['<', '>', ':', '"', '/', '\\', '|', '?', '*']);

/**
 * Format an ISO timestamp as `M/D HH:mm`, returning `''` for invalid input.
 */
export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Strip path-unsafe and control characters from a filename.
 */
export function sanitizeFilename(name) {
  if (typeof name !== 'string') return 'stage-layout';
  let out = '';
  for (let i = 0; i < name.length; i += 1) {
    const ch = name[i];
    const code = name.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || INVALID_FILENAME_CHARS.has(ch)) {
      continue;
    }
    out += ch;
  }
  const cleaned = out.trim().replace(/\.+$/, '');
  return cleaned || 'stage-layout';
}

/**
 * Detect whether the current platform is macOS / iOS.
 */
export function isMac() {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.platform || navigator.userAgent || '';
  return /Mac|iPod|iPhone|iPad/i.test(platform);
}

/**
 * Return the primary shortcut modifier key label for the current OS.
 */
export function modKeyLabel() {
  return isMac() ? '⌘' : 'Ctrl+';
}

/**
 * Count equipment items safely using Map to avoid Object.prototype key collisions.
 */
export function countEquipment(elements) {
  if (!Array.isArray(elements)) return [];
  const counts = new Map();
  for (const el of elements) {
    if (!el || typeof el !== 'object') continue;
    const rawLabel =
      (typeof el.label === 'string' && el.label.trim()) ||
      (typeof el.text === 'string' && el.text.trim()) ||
      (typeof el.name === 'string' && el.name.trim()) ||
      '名称未設定';
    counts.set(rawLabel, (counts.get(rawLabel) || 0) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0], 'ja');
  });
}
