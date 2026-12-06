import { A4_H, A4_W, DEFAULT_SHAPE_COLOR } from '../constants/layout.js';
import { PRESETS } from '../constants/presets.js';
import { generateId } from './id.js';
import { findAsset } from './manifest.js';

const FALLBACK_CHAIR = `/svg/${encodeURIComponent('人間・譜面台・椅子')}/${encodeURIComponent('椅子A上')}.svg`;
const FALLBACK_STAND = `/svg/${encodeURIComponent('人間・譜面台・椅子')}/${encodeURIComponent('譜面台A')}.svg`;

function makeImageEl(src, label, x, y, rotation = 0) {
  return {
    id: generateId(),
    type: 'image',
    src,
    label,
    x,
    y,
    rotation,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    locked: false,
  };
}

function makeShapeEl(shapeType, label, x, y, scaleX = 1.5, scaleY = 1.5, color = DEFAULT_SHAPE_COLOR) {
  return {
    id: generateId(),
    type: 'shape',
    shapeType,
    color,
    label,
    x,
    y,
    rotation: 0,
    scaleX,
    scaleY,
    opacity: 1,
    locked: false,
  };
}

/**
 * Build layout elements for a named preset (`quartet`, `chamber`, `brass`, `jazz`, `orchestra`, `bigband`, `choir`).
 */
export function buildPresetElements(type, allAssets = []) {
  const cx = A4_W / 2;
  const cy = A4_H * 0.65;
  const elements = [];

  const chair = findAsset(allAssets, ['椅子A上', '椅子B上', '椅子C上']) || FALLBACK_CHAIR;
  const stand = findAsset(allAssets, ['譜面台A', '譜面台B']) || FALLBACK_STAND;
  const piano = findAsset(allAssets, ['グランドピアノA', 'グランドピアノB', 'グランドピアノC']);
  const timp = findAsset(allAssets, ['ティンパニAG', 'ティンパニAW']);
  const bass = findAsset(allAssets, ['コントラバスA', 'コントラバスB']);
  const drums = findAsset(allAssets, ['ドラムセットA', 'ドラムセットB']);
  const guitar = findAsset(allAssets, ['エレクトリックギターA', 'アコースティックギターA']);

  const addPlayer = (label, x, y, rotation = 0, withStand = true) => {
    const rad = (rotation * Math.PI) / 180;
    if (withStand) {
      elements.push(
        makeImageEl(stand, '', x - 42 * Math.cos(rad), y - 42 * Math.sin(rad) * 0.6, rotation)
      );
    }
    elements.push(
      makeImageEl(chair, label, x + 42 * Math.cos(rad), y + 42 * Math.sin(rad) * 0.6, rotation)
    );
  };

  if (type === 'quartet') {
    [
      { l: '1st Vn', a: 200 },
      { l: '2nd Vn', a: 230 },
      { l: 'Va', a: 310 },
      { l: 'Vc', a: 340 },
    ].forEach((c) => {
      const rad = (c.a * Math.PI) / 180;
      addPlayer(c.l, cx + 180 * Math.cos(rad), cy + 180 * Math.sin(rad) * 0.65, c.a + 90);
    });
  } else if (type === 'chamber') {
    [
      { l: 'Fl', a: 180 },
      { l: 'Ob', a: 215 },
      { l: 'Cl', a: 270 },
      { l: 'Hr', a: 325 },
      { l: 'Fg', a: 360 },
    ].forEach((p) => {
      const rad = (p.a * Math.PI) / 180;
      addPlayer(p.l, cx + 220 * Math.cos(rad), cy - 120 + 220 * Math.sin(rad) * 0.5, p.a + 90);
    });
  } else if (type === 'brass') {
    [
      { l: 'Tp1', a: 190 },
      { l: 'Tp2', a: 225 },
      { l: 'Hr', a: 270 },
      { l: 'Tb', a: 315 },
      { l: 'Tub', a: 350 },
    ].forEach((p) => {
      const rad = (p.a * Math.PI) / 180;
      addPlayer(p.l, cx + 200 * Math.cos(rad), cy - 120 + 200 * Math.sin(rad) * 0.55, p.a + 90);
    });
  } else if (type === 'jazz') {
    addPlayer('Tp', cx - 200, cy - 80, 15);
    addPlayer('Sax', cx - 80, cy - 100, 5);
    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx + 150, cy - 120, 0));
    } else {
      addPlayer('Pf', cx + 150, cy - 120, 0, false);
    }
    if (bass) {
      elements.push(makeImageEl(bass, 'Ba', cx + 300, cy - 50, 0));
    } else {
      addPlayer('Ba', cx + 300, cy - 50, -10, false);
    }
    if (drums) {
      elements.push(makeImageEl(drums, 'Dr', cx - 300, cy + 50, 0));
    } else {
      elements.push(makeShapeEl('circle', 'Dr', cx - 300, cy + 50, 2, 2));
    }
  } else if (type === 'orchestra') {
    const ocy = A4_H * 0.69;
    [
      { n: '1st Vn', r: 235, s: 165, e: 225, c: 8 },
      { n: '2nd Vn', r: 345, s: 165, e: 225, c: 6 },
      { n: 'Va', r: 345, s: 315, e: 375, c: 6 },
      { n: 'Vc', r: 235, s: 315, e: 375, c: 6 },
      { n: 'Cb', r: 455, s: 295, e: 355, c: 4, sp: true },
    ].forEach((sec) => {
      const step = (sec.e - sec.s) / (sec.c - 1);
      for (let i = 0; i < sec.c; i += 1) {
        const a = sec.s + step * i;
        const rad = (a * Math.PI) / 180;
        const px = cx + sec.r * Math.cos(rad);
        const py = ocy + sec.r * Math.sin(rad) * 0.65;
        if (sec.sp && bass) {
          elements.push(makeImageEl(bass, `${sec.n}${i + 1}`, px, py, a + 90));
        } else {
          addPlayer(`${sec.n}${i + 1}`, px, py, a + 90, i % 2 === 0);
        }
      }
    });

    [
      ['Fl1', 'Fl2', 'Ob1', 'Ob2'],
      ['Cl1', 'Cl2', 'Fg1', 'Fg2'],
    ].forEach((row, ri) => {
      row.forEach((inst, i) => addPlayer(inst, cx - 135 + i * 90, ocy - 185 - ri * 80));
    });
    for (let i = 0; i < 4; i += 1) {
      addPlayer(`Hr${i + 1}`, cx - 185 - i * 65, ocy - 355, 10);
    }
    for (let i = 0; i < 3; i += 1) {
      addPlayer(`Tp${i + 1}`, cx + 80 + i * 75, ocy - 355, -10);
    }
    for (let i = 0; i < 3; i += 1) {
      addPlayer(`Tb${i + 1}`, cx + 80 + i * 75, ocy - 435, -10);
    }
    addPlayer('Tub', cx + 315, ocy - 435, -15);
    if (timp) {
      elements.push(makeImageEl(timp, 'Timpani', cx - 295, ocy - 435, 15));
    }
    elements.push(makeShapeEl('rect', '指揮台', cx, ocy + 115, 1.5, 1.5));
  } else if (type === 'bigband') {
    [
      { y: cy - 50, c: 5, n: 'Sax' },
      { y: cy - 130, c: 4, n: 'Tb' },
      { y: cy - 210, c: 4, n: 'Tp' },
    ].forEach((row) => {
      const startX = cx - (row.c - 1) * 50;
      for (let i = 0; i < row.c; i += 1) {
        addPlayer(`${row.n}${i + 1}`, startX + i * 100, row.y, (i - (row.c - 1) / 2) * 8);
      }
    });
    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx - 450, cy, -15));
    } else {
      addPlayer('Pf', cx - 450, cy, -15, false);
    }
    if (drums) {
      elements.push(makeImageEl(drums, 'Dr', cx + 350, cy - 80, 0));
    } else {
      elements.push(makeShapeEl('circle', 'Dr', cx + 350, cy - 80, 2, 2));
    }
    if (bass) {
      elements.push(makeImageEl(bass, 'Ba', cx + 450, cy, -20));
    } else {
      addPlayer('Ba', cx + 450, cy, -20, false);
    }
    if (guitar) {
      elements.push(makeImageEl(guitar, 'Gt', cx - 350, cy + 50, 20));
    } else {
      addPlayer('Gt', cx - 350, cy + 50, 20);
    }
  } else if (type === 'choir') {
    ['S', 'A', 'T', 'B'].forEach((part, ri) => {
      for (let i = 0; i < 6; i += 1) {
        addPlayer(`${part}${i + 1}`, cx - 200 + i * 80, cy - 170 + ri * 60, (i - 2.5) * 5, false);
      }
    });
    elements.push(makeShapeEl('rect', '指揮台', cx, cy + 100, 1.5, 1.5));
    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx - 400, cy - 70, -10));
    } else {
      addPlayer('Pf', cx - 400, cy - 70, -10, false);
    }
  }

  const presetMeta = PRESETS.find((p) => p.id === type);
  return {
    elements,
    presetName: presetMeta ? presetMeta.name : type,
  };
}
