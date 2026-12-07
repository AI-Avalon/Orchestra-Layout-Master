export const A4_W = 1189;
export const A4_H = 841;
export const GRID = 50;
export const SVG_BASE = '/svg';
export const MAX_HIST = 30;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_PROJECT_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_UNDERLAY_EDGE = 1800;
export const DEFAULT_BG_COLOR = '#ffffff';
export const DEFAULT_ACCENT = '#0f5e59';
export const DEFAULT_SHAPE_COLOR = '#475569';
export const DEFAULT_PROJECT_NAME = '無題の図面';
export const MIN_ZOOM_SCALE = 0.25;
export const MAX_ZOOM_SCALE = 3.0;
export const APP_VERSION = '3.0.0';

export const DEFAULT_STAGE_SCALE = '1:75';

export const STAGE_SCALES = {
  '1:50': { id: '1:50', label: '1:50（小編成）', pxPerMm: 10, gridMeters: 0.5 },
  '1:75': { id: '1:75', label: '1:75（標準）', pxPerMm: 6.67, gridMeters: 0.75 },
  '1:100': { id: '1:100', label: '1:100（大編成）', pxPerMm: 5, gridMeters: 1.0 },
};
