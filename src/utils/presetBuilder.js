import { A4_H, A4_W, DEFAULT_SHAPE_COLOR } from '../constants/layout.js';
import { PRESETS } from '../constants/presets.js';
import { generateId } from './id.js';
import { computeAssetPixelSize, findAssetItem } from './manifest.js';

const FALLBACKS = {
  chair: {
    src: `/svg/${encodeURIComponent('人間・譜面台・椅子')}/${encodeURIComponent('椅子A上')}.svg`,
    wMm: 4.97,
    hMm: 4.97,
  },
  stand: {
    src: `/svg/${encodeURIComponent('人間・譜面台・椅子')}/${encodeURIComponent('譜面台A')}.svg`,
    wMm: 5.28,
    hMm: 1.94,
  },
  bigbandStand: {
    src: `/svg/${encodeURIComponent('人間・譜面台・椅子')}/${encodeURIComponent('譜面台ビッグバンド')}.svg`,
    wMm: 5.88,
    hMm: 4.37,
  },
};

function resolveAsset(allAssets, keywords, fallback = null, pxPerMm = 6.67) {
  const item = findAssetItem(allAssets, keywords);
  const src = item?.src || fallback?.src || null;
  if (!src) return null;
  const wMm = item?.wMm || fallback?.wMm || null;
  const hMm = item?.hMm || fallback?.hMm || null;
  const { w, h } = computeAssetPixelSize(wMm, hMm, pxPerMm);
  return { src, w, h };
}

function makeImageEl(asset, label, x, y, rotation = 0) {
  const el = {
    id: generateId(),
    type: 'image',
    src: asset.src,
    label,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    rotation: Math.round(rotation * 10) / 10,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    locked: false,
  };
  if (asset.w && asset.h) {
    el.w = asset.w;
    el.h = asset.h;
  }
  return el;
}

function makeShapeEl(shapeType, label, x, y, scaleX = 1, scaleY = 1, color = DEFAULT_SHAPE_COLOR) {
  return {
    id: generateId(),
    type: 'shape',
    shapeType,
    color,
    label,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    rotation: 0,
    scaleX,
    scaleY,
    opacity: 1,
    locked: false,
  };
}

/**
 * In Konva clockwise rotation (0 deg = facing UP / -Y, 180 deg = facing DOWN / +Y),
 * return the unit forward vector and the angle facing a target point `(tx, ty)`.
 */
function forwardUnit(rotDeg) {
  const rad = (rotDeg * Math.PI) / 180;
  return { fx: Math.sin(rad), fy: -Math.cos(rad) };
}

function angleFacing(px, py, tx, ty) {
  return (Math.atan2(tx - px, -(ty - py)) * 180) / Math.PI;
}

/**
 * Build layout elements for a named preset (`quartet`, `chamber`, `brass`, `jazz`, `orchestra`, `bigband`, `choir`).
 */
export function buildPresetElements(type, allAssets = []) {
  const cx = A4_W / 2;
  const elements = [];

  const pxPerMm =
    type === 'orchestra'
      ? 6.2
      : type === 'choir'
        ? 6.8
        : type === 'bigband'
          ? 7.0
          : type === 'jazz'
            ? 7.5
            : 9.0;

  const recommendedScale =
    type === 'orchestra' ? '1:100' : type === 'bigband' || type === 'choir' ? '1:75' : '1:50';

  const chair = resolveAsset(allAssets, ['椅子A上', '椅子B上', '椅子C上'], FALLBACKS.chair, pxPerMm);
  const stand = resolveAsset(allAssets, ['譜面台A', '譜面台B'], FALLBACKS.stand, pxPerMm);
  const bbStand = resolveAsset(allAssets, ['譜面台ビッグバンド'], FALLBACKS.bigbandStand, pxPerMm);
  const piano = resolveAsset(allAssets, ['グランドピアノA', 'グランドピアノB', 'グランドピアノC'], null, pxPerMm);
  const timp = resolveAsset(allAssets, ['ティンパニAG', 'ティンパニAW'], null, pxPerMm);
  const bass = resolveAsset(allAssets, ['コントラバスA', 'コントラバスB'], null, pxPerMm);
  const drums = resolveAsset(allAssets, ['ドラムセットA', 'ドラムセットB'], null, pxPerMm);
  const bassDrum = resolveAsset(allAssets, ['バスドラムA', 'バスドラムB'], null, pxPerMm);
  const snare = resolveAsset(allAssets, ['スネアドラムA', 'スネアドラムB'], null, pxPerMm);
  const eGuitar = resolveAsset(allAssets, ['エレクトリックギターA置き', 'エレクトリックギターA'], null, pxPerMm);

  const standGap = (chair.h + stand.h) / 2 + 10;

  const addPlayer = (label, x, y, rotDeg = 180, withStand = true, customStand = stand) => {
    elements.push(makeImageEl(chair, label, x, y, rotDeg));
    if (withStand && customStand) {
      const dist = (chair.h + customStand.h) / 2 + 9;
      const { fx, fy } = forwardUnit(rotDeg);
      elements.push(makeImageEl(customStand, '', x + fx * dist, y + fy * dist, rotDeg));
    }
  };

  // String desk: 2 players side-by-side sharing 1 stand directly in front
  const addDeskPair = (l1, l2, centerX, centerY, rotDeg, pairOffset = chair.w * 0.68) => {
    const { fx, fy } = forwardUnit(rotDeg);
    const tx = -fy;
    const ty = fx;
    elements.push(makeImageEl(chair, l1, centerX - tx * pairOffset, centerY - ty * pairOffset, rotDeg));
    elements.push(makeImageEl(chair, l2, centerX + tx * pairOffset, centerY + ty * pairOffset, rotDeg));
    elements.push(
      makeImageEl(stand, '', centerX + fx * standGap, centerY + fy * standGap, rotDeg)
    );
  };

  if (type === 'quartet') {
    const cy = 490;
    const focalY = 550;
    const specs = [
      { l: '1st Vn', a: 195 },
      { l: '2nd Vn', a: 242 },
      { l: 'Va', a: 298 },
      { l: 'Vc', a: 345 },
    ];
    for (const s of specs) {
      const rad = (s.a * Math.PI) / 180;
      const px = cx + 210 * Math.cos(rad);
      const py = cy + 165 * Math.sin(rad);
      addPlayer(s.l, px, py, angleFacing(px, py, cx, focalY), true);
    }
  } else if (type === 'chamber') {
    const cy = 500;
    const focalY = 560;
    const specs = [
      { l: 'Fl', a: 195 },
      { l: 'Ob', a: 232.5 },
      { l: 'Cl', a: 270 },
      { l: 'Fg', a: 307.5 },
      { l: 'Hr', a: 345 },
    ];
    for (const s of specs) {
      const rad = (s.a * Math.PI) / 180;
      const px = cx + 230 * Math.cos(rad);
      const py = cy + 180 * Math.sin(rad);
      addPlayer(s.l, px, py, angleFacing(px, py, cx, focalY), true);
    }
  } else if (type === 'brass') {
    const cy = 500;
    const focalY = 560;
    const specs = [
      { l: 'Tp1', a: 195 },
      { l: 'Hr', a: 232.5 },
      { l: 'Tub', a: 270 },
      { l: 'Tb', a: 307.5 },
      { l: 'Tp2', a: 345 },
    ];
    for (const s of specs) {
      const rad = (s.a * Math.PI) / 180;
      const px = cx + 230 * Math.cos(rad);
      const py = cy + 180 * Math.sin(rad);
      addPlayer(s.l, px, py, angleFacing(px, py, cx, focalY), true);
    }
  } else if (type === 'jazz') {
    // Stage right (viewer left): Piano + Bass + Drums grouped for visual contact
    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx - 255, 515, 0));
    } else {
      addPlayer('Pf', cx - 255, 515, 135, false);
    }
    if (drums) {
      elements.push(makeImageEl(drums, 'Dr', cx - 15, 345, 0));
    } else {
      elements.push(makeShapeEl('circle', 'Dr', cx - 15, 345, 1.5, 1.5));
    }
    if (bass) {
      elements.push(makeImageEl(bass, 'Ba', cx - 150, 385, 12));
    } else {
      addPlayer('Ba', cx - 150, 385, 170, false);
    }
    // Front horn line (stage left / viewer right, facing down toward audience)
    addPlayer('Tp', cx + 150, 465, 188, true);
    addPlayer('Sax', cx + 265, 480, 195, true);
  } else if (type === 'orchestra') {
    const condX = cx;
    const condY = 695;

    // Conductor podium at stage front center
    elements.push(makeShapeEl('rect', '指揮台', condX, condY, 0.95, 0.8));

    // Strings in front semi-circular desks (1 stand per 2 players)
    const stringArcs = [
      // 1st Violin (stage right front, viewer left-bottom)
      {
        pairs: [
          ['1st Vn1', '1st Vn2', 176],
          ['1st Vn3', '1st Vn4', 199],
          ['1st Vn5', '1st Vn6', 222],
          ['1st Vn7', '1st Vn8', 245],
        ],
        rx: 255,
        ry: 205,
      },
      // 2nd Violin (behind 1st Violin)
      {
        pairs: [
          ['2nd Vn1', '2nd Vn2', 184],
          ['2nd Vn3', '2nd Vn4', 210],
          ['2nd Vn5', '2nd Vn6', 236],
        ],
        rx: 380,
        ry: 280,
      },
      // Cello (stage left front, viewer right-bottom)
      {
        pairs: [
          ['Vc1', 'Vc2', 356],
          ['Vc3', 'Vc4', 330],
          ['Vc5', 'Vc6', 304],
        ],
        rx: 255,
        ry: 205,
      },
      // Viola (behind Cello)
      {
        pairs: [
          ['Va1', 'Va2', 350],
          ['Va3', 'Va4', 325],
          ['Va5', 'Va6', 300],
        ],
        rx: 380,
        ry: 280,
      },
    ];

    for (const sec of stringArcs) {
      for (const [l1, l2, angle] of sec.pairs) {
        const rad = (angle * Math.PI) / 180;
        const px = condX + sec.rx * Math.cos(rad);
        const py = condY + sec.ry * Math.sin(rad);
        const rot = angleFacing(px, py, condX, condY);
        addDeskPair(l1, l2, px, py, rot);
      }
    }

    // Contrabass outer right arc (4 upright basses, 2 shared stands)
    const cbAngles = [355, 341, 327, 313];
    cbAngles.forEach((angle, i) => {
      const rad = (angle * Math.PI) / 180;
      const px = condX + 480 * Math.cos(rad);
      const py = condY + 345 * Math.sin(rad);
      const rot = angleFacing(px, py, condX, condY);
      if (bass) {
        elements.push(makeImageEl(bass, `Cb${i + 1}`, px, py, 0));
      } else {
        addPlayer(`Cb${i + 1}`, px, py, rot, false);
      }
      if (i % 2 === 0) {
        const midRad = ((angle - 7) * Math.PI) / 180;
        const mx = condX + 425 * Math.cos(midRad);
        const my = condY + 305 * Math.sin(midRad);
        elements.push(makeImageEl(stand, '', mx, my, angleFacing(mx, my, condX, condY)));
      }
    });

    // Woodwinds centered behind conductor (symmetric around cx)
    [
      { row: ['Fl1', 'Fl2', 'Ob1', 'Ob2'], y: 425 },
      { row: ['Cl1', 'Cl2', 'Fg1', 'Fg2'], y: 340 },
    ].forEach(({ row, y }) => {
      row.forEach((inst, i) => {
        const px = cx + (i - 1.5) * 68;
        addPlayer(inst, px, y, angleFacing(px, y, condX, condY), true);
      });
    });

    // Horns (left back)
    for (let i = 0; i < 4; i += 1) {
      const px = cx - 190 - i * 68;
      const py = 250;
      addPlayer(`Hr${i + 1}`, px, py, angleFacing(px, py, condX, condY), true);
    }

    // Trumpets (right middle)
    for (let i = 0; i < 3; i += 1) {
      const px = cx + 145 + i * 70;
      const py = 250;
      addPlayer(`Tp${i + 1}`, px, py, angleFacing(px, py, condX, condY), true);
    }

    // Trombones + Tuba (right back)
    ['Tb1', 'Tb2', 'Tb3', 'Tub'].forEach((inst, i) => {
      const px = cx + 135 + i * 70;
      const py = 155;
      addPlayer(inst, px, py, angleFacing(px, py, condX, condY), true);
    });

    // Percussion (center-left back)
    if (timp) {
      elements.push(makeImageEl(timp, 'Timpani', cx - 10, 145, 0));
    }
    if (bassDrum) {
      elements.push(makeImageEl(bassDrum, 'B.D.', cx - 145, 130, 0));
    }
    if (snare) {
      elements.push(makeImageEl(snare, 'S.D.', cx - 225, 135, 0));
    }
  } else if (type === 'bigband') {
    const activeStand = bbStand || stand;
    const hornCx = cx + 145;
    const rows = [
      { y: 565, labels: ['Sax1', 'Sax2', 'Sax3', 'Sax4', 'Sax5'] },
      { y: 440, labels: ['Tb1', 'Tb2', 'Tb3', 'Tb4'] },
      { y: 315, labels: ['Tp1', 'Tp2', 'Tp3', 'Tp4'] },
    ];

    for (const row of rows) {
      const count = row.labels.length;
      const step = 82;
      const startX = hornCx - ((count - 1) * step) / 2;
      row.labels.forEach((lbl, i) => {
        const px = startX + i * step;
        const rot = 180 + (i - (count - 1) / 2) * 3;
        addPlayer(lbl, px, row.y, rot, true, activeStand);
      });
    }

    // Rhythm section grouped on stage right (viewer left) for tight ensemble sightlines
    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx - 295, 560, 0));
    } else {
      addPlayer('Pf', cx - 295, 560, 150, false);
    }

    if (eGuitar) {
      elements.push(makeImageEl(eGuitar, 'Gt', cx - 145, 555, 0));
    } else {
      addPlayer('Gt', cx - 145, 555, 180, true, activeStand);
    }

    if (bass) {
      elements.push(makeImageEl(bass, 'Ba', cx - 220, 415, 8));
    } else {
      addPlayer('Ba', cx - 220, 415, 175, false);
    }

    if (drums) {
      elements.push(makeImageEl(drums, 'Dr', cx - 185, 290, 0));
    } else {
      elements.push(makeShapeEl('circle', 'Dr', cx - 185, 290, 1.5, 1.5));
    }
  } else if (type === 'choir') {
    const condX = cx;
    const condY = 670;
    const parts = [
      { code: 'S', rY: 515 },
      { code: 'A', rY: 440 },
      { code: 'T', rY: 365 },
      { code: 'B', rY: 290 },
    ];

    parts.forEach((part) => {
      for (let i = 0; i < 6; i += 1) {
        const offset = i - 2.5;
        const px = cx + offset * 76;
        const curveY = part.rY - (offset * offset) * 5;
        addPlayer(`${part.code}${i + 1}`, px, curveY, angleFacing(px, curveY, condX, condY), false);
      }
    });

    elements.push(makeShapeEl('rect', '指揮台', condX, condY, 0.95, 0.8));

    if (piano) {
      elements.push(makeImageEl(piano, 'Pf', cx - 355, 535, 0));
    } else {
      addPlayer('Pf', cx - 355, 535, 135, false);
    }
  }

  const presetMeta = PRESETS.find((p) => p.id === type);
  return {
    elements,
    presetName: presetMeta ? presetMeta.name : type,
    recommendedScale,
  };
}
