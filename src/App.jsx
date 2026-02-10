import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Rect, Circle, Arrow, Star, Line } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { exportToPPTX, exportToExcel, exportToPDF, exportToJPEG, exportToPNG } from './utils/exporters';
import './App.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/* ═══ 定数 ═══ */
const A4_W = 1189, A4_H = 841, GRID = 50, SVG_BASE = '/svg', MAX_HIST = 30;

/* ═══ ユーティリティ ═══ */
const compressImg = (file, maxW = 1500) => new Promise((ok, ng) => {
  const rd = new FileReader();
  rd.onload = e => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      let w = im.width, h = im.height;
      if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      ok(c.toDataURL('image/jpeg', 0.75));
    };
    im.onerror = ng; im.src = e.target.result;
  };
  rd.onerror = ng; rd.readAsDataURL(file);
});

const pdf2img = async (file) => {
  const pdf = await pdfjsLib.getDocument(await file.arrayBuffer()).promise;
  const pg = await pdf.getPage(1);
  const vp = pg.getViewport({ scale: 1.5 });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c.toDataURL('image/jpeg', 0.75);
};

const parseManifest = (m) => {
  if (!m) return { folders: {}, flat: [] };
  const folders = {}, flat = [];
  Object.entries(m).forEach(([f, files]) => {
    folders[f] = files.map(n => ({ name: decodeURIComponent(n), src: `${SVG_BASE}/${f}/${n}.svg` }));
    files.forEach(n => flat.push({ name: decodeURIComponent(n), folder: decodeURIComponent(f), src: `${SVG_BASE}/${f}/${n}.svg` }));
  });
  return { folders, flat };
};

const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/* ═══ プリセット定義 ═══ */
const PRESETS = [
  { id: 'quartet', emoji: '🎻', name: '弦楽四重奏', desc: 'Vn1, Vn2, Va, Vc', people: '4名', category: '小編成' },
  { id: 'chamber', emoji: '🎵', name: '木管五重奏', desc: 'Fl, Ob, Cl, Hr, Fg', people: '5名', category: '小編成' },
  { id: 'brass', emoji: '🎺', name: '金管五重奏', desc: 'Tp×2, Hr, Tb, Tuba', people: '5名', category: '小編成' },
  { id: 'jazz', emoji: '🎹', name: 'ジャズコンボ', desc: 'Tp, Sax, Pf, Ba, Dr', people: '5名', category: '小編成' },
  { id: 'orchestra', emoji: '🎼', name: 'オーケストラ(2管)', desc: '弦・木管・金管・打楽器', people: '約50名', category: '大編成' },
  { id: 'bigband', emoji: '🎷', name: 'ビッグバンド', desc: 'Sax, Tp, Tb, リズム', people: '約15名', category: '大編成' },
  { id: 'choir', emoji: '🎤', name: '合唱(4部混声)', desc: 'S, A, T, B + Pf', people: '約30名', category: '大編成' }
];

/* ═══ SVGアイコン ═══ */
const I = {
  copy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>,
  rot: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6"/><path d="M21.34 13.72A10 10 0 112.18 8.91"/><path d="M21.5 8L15.03 2.5"/></svg>,
  alignH: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="3" x2="12" y2="21"/><polyline points="8 8 4 12 8 16"/><polyline points="16 8 20 12 16 16"/></svg>,
  alignV: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"/><polyline points="8 8 12 4 16 8"/><polyline points="8 16 12 20 16 16"/></svg>,
  dist: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="6" width="4" height="12" rx="1"/><rect x="10" y="6" width="4" height="12" rx="1"/><rect x="19" y="6" width="4" height="12" rx="1"/></svg>,
  lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>,
  trash: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>,
  grid: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>,
  clip: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>,
  id: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>,
  items: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>,
};

/* ═══ Konvaサブコンポーネント ═══ */
const BgLayer = React.memo(({ src, opacity }) => {
  const [img] = useImage(src);
  return img ? <KonvaImage image={img} width={A4_W} height={A4_H} opacity={opacity} listening={false} /> : null;
});

const GridLayer = React.memo(() => {
  const [img, setImg] = useState(null);
  useEffect(() => {
    const c = document.createElement('canvas'); c.width = A4_W; c.height = A4_H;
    const x = c.getContext('2d'); x.strokeStyle = '#e8ecf1'; x.lineWidth = 0.5;
    for (let i = 0; i <= A4_W / GRID; i++) { x.beginPath(); x.moveTo(i * GRID, 0); x.lineTo(i * GRID, A4_H); x.stroke(); }
    for (let i = 0; i <= A4_H / GRID; i++) { x.beginPath(); x.moveTo(0, i * GRID); x.lineTo(A4_W, i * GRID); x.stroke(); }
    const im = new Image(); im.src = c.toDataURL(); im.onload = () => setImg(im);
  }, []);
  return img ? <KonvaImage image={img} listening={false} /> : null;
});

const El = React.memo(({ d, sel, onSel, onChange, onEdit, showLabelBg = true, onGroupDrag }) => {
  const [img] = useImage(d.type === 'image' ? d.src : null);
  const ref = useRef();
  let w = 50, h = 50;
  if (d.type === 'image' && img) {
    const r = img.width / img.height;
    if (r >= 1) { w = 80; h = 80 / r; } else { h = 80; w = 80 * r; }
  }
  const shapes = {
    rect: <Rect width={80} height={60} fill={d.color || '#5b5fc7'} opacity={0.8} cornerRadius={4} offsetX={40} offsetY={30} />,
    circle: <Circle radius={30} fill={d.color || '#5b5fc7'} opacity={0.8} />,
    star: <Star numPoints={5} innerRadius={15} outerRadius={30} fill={d.color || '#5b5fc7'} opacity={0.8} />,
    arrow: <Arrow points={[-30, 0, 30, 0]} pointerLength={10} pointerWidth={10} stroke={d.color || '#5b5fc7'} strokeWidth={5} />,
    line: <Line points={[-40, 0, 40, 0]} stroke={d.color || '#5b5fc7'} strokeWidth={5} lineCap="round" />,
  };
  const labelRot = -(d.rotation || 0);
  return (
    <Group id={d.id} x={d.x} y={d.y} rotation={d.rotation || 0}
      scaleX={d.scaleX || 1} scaleY={d.scaleY || 1} opacity={d.opacity ?? 1}
      ref={ref} draggable={!d.locked}
      onClick={e => { e.cancelBubble = true; onSel(d.id, e.evt?.ctrlKey || e.evt?.metaKey); }}
      onTap={e => { e.cancelBubble = true; onSel(d.id, false); }}
      onDblClick={() => !d.locked && onEdit?.(d)}
      onDblTap={() => !d.locked && onEdit?.(d)}
      onDragEnd={e => {
        const nx = e.target.x(), ny = e.target.y();
        const dx = nx - d.x, dy = ny - d.y;
        if (sel && onGroupDrag) { onGroupDrag(d.id, dx, dy); }
        else { onChange({ ...d, x: nx, y: ny }); }
      }}
      onTransformEnd={() => {
        const n = ref.current;
        onChange({ ...d, x: n.x(), y: n.y(), rotation: n.rotation(), scaleX: n.scaleX(), scaleY: n.scaleY() });
      }}>
      {d.type === 'image' ? (<>
        {img ? <KonvaImage image={img} width={w} height={h} offsetX={w / 2} offsetY={h / 2} />
          : <Rect width={40} height={40} fill="#f1f5f9" stroke="#94a3b8" offsetX={20} offsetY={20} cornerRadius={4} />}
        {d.label && (
          <Group rotation={labelRot}>
            {showLabelBg && <Rect x={-(d.label.length * 7) / 2 - 5} y={-h / 2 - 22} width={d.label.length * 7 + 10} height={17} fill="white" opacity={0.85} cornerRadius={3} listening={false} />}
            <KonvaText text={d.label} fontSize={12} fill={d.labelColor || '#000'} fontStyle="bold" offsetX={(d.label.length * 6) / 2} offsetY={-h / 2 - 18} listening={false} />
          </Group>
        )}
      </>) : d.type === 'shape' ? (shapes[d.shapeType] || null) : (
        <KonvaText text={d.text} fontSize={d.fontSize || 24} fill={d.color || '#000'} fontFamily="sans-serif" offsetX={((d.text?.length || 0) * 6)} offsetY={12} />
      )}
    </Group>
  );
}, (p, n) => p.d === n.d && p.sel === n.sel && p.showLabelBg === n.showLabelBg && p.onGroupDrag === n.onGroupDrag);

/* ═══ メインアプリ ═══ */
export default function App() {
  const [els, setEls] = useState([]);
  const [hist, setHist] = useState([[]]);
  const [hIdx, setHIdx] = useState(0);
  const [bg, setBg] = useState(null);
  const [bgOp, setBgOp] = useState(0.4);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [selIds, setSelIds] = useState([]);
  const [selBox, setSelBox] = useState(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [clip, setClip] = useState([]);
  const [pid, setPid] = useState(() => {
    const urlId = new URLSearchParams(location.search).get('id');
    const savedId = localStorage.getItem('olm-current-project-id');
    return urlId || savedId || uuidv4();
  });
  const [pname, setPname] = useState('無題のプロジェクト');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [snap, setSnap] = useState(false);
  const [showLabelBg, setShowLabelBg] = useState(true);
  const [panel, setPanel] = useState(null);
  const [editMod, setEditMod] = useState(null);
  const [q, setQ] = useState('');
  const [openF, setOpenF] = useState({});
  const [counter, setCounter] = useState(false);
  const [manifest, setManifest] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [localProjects, setLocalProjects] = useState([]);
  const [presetCategory, setPresetCategory] = useState('all');
  const [lastSaved, setLastSaved] = useState(null);
  const [sidebarTab, setSidebarTab] = useState('assets');

  const [cloudProjects, setCloudProjects] = useState([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(null); // null=未確認, true/false

  const { folders: assets, flat: allAssets } = useMemo(() => parseManifest(manifest), [manifest]);
  const stageRef = useRef(null);
  const trRef = useRef(null);
  const tRef = useRef(null);
  const histRef = useRef({ hist: [[]], hIdx: 0 });

  /* --- 初期化 --- */
  useEffect(() => {
    fetch(`${SVG_BASE}/manifest.json`).then(r => r.json()).then(setManifest).catch(console.error);
    const urlId = new URLSearchParams(location.search).get('id');
    if (urlId) loadProj(urlId);
    if (!localStorage.getItem('olm-v3')) { setTimeout(() => setPanel('help'), 600); localStorage.setItem('olm-v3', '1'); }
    // クラウド接続確認
    fetch('/api/list').then(r => { if (r.ok) setCloudAvailable(true); else setCloudAvailable(false); }).catch(() => setCloudAvailable(false));
  }, []);

  /* --- オートセーブ(3分) --- */
  useEffect(() => {
    const iv = setInterval(() => { if (els.length > 0 && dirty) save(true); }, 180000);
    return () => clearInterval(iv);
  }, [els, dirty]);

  /* --- dirty tracking --- */
  useEffect(() => { setDirty(true); }, [els, bg, bgOp, bgColor, pname]);

  /* --- ズーム計算 --- */
  useEffect(() => {
    const calc = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight - 120;
      const sw = (vw < 768 ? vw - 16 : vw - 360) / A4_W;
      const sh = vh / A4_H;
      setZoom(Math.min(sw, sh, 1));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  /* --- Transformer同期 --- */
  useEffect(() => {
    const tr = trRef.current, s = stageRef.current;
    if (!tr || !s) return;
    const nodes = selIds.map(id => s.findOne('#' + id)).filter(Boolean);
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selIds, els]);

  const notify = useCallback((text, type = 'ok') => {
    clearTimeout(tRef.current);
    setToast({ text, type });
    tRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  /* --- 履歴 --- */
  useEffect(() => { histRef.current = { hist, hIdx }; }, [hist, hIdx]);

  const pushH = useCallback((newEls) => {
    const { hist: h, hIdx: idx } = histRef.current;
    const next = h.slice(0, idx + 1);
    next.push(structuredClone(newEls));
    if (next.length > MAX_HIST) next.shift();
    setHist(next);
    setHIdx(Math.min(idx + 1, MAX_HIST - 1));
  }, []);

  const undo = useCallback(() => {
    const { hist: h, hIdx: idx } = histRef.current;
    if (idx > 0) { setHIdx(idx - 1); setEls(structuredClone(h[idx - 1])); }
  }, []);
  const redo = useCallback(() => {
    const { hist: h, hIdx: idx } = histRef.current;
    if (idx < h.length - 1) { setHIdx(idx + 1); setEls(structuredClone(h[idx + 1])); }
  }, []);

  const findA = useCallback((kws) => {
    if (!allAssets?.length) return null;
    for (const k of kws) { const m = allAssets.find(a => a.name === k); if (m) return m.src; }
    for (const k of kws) { const m = allAssets.find(a => a.name.includes(k)); if (m) return m.src; }
    return null;
  }, [allAssets]);

  /* --- プリセット --- */
  const preset = useCallback((type) => {
    const cx = A4_W / 2, cy = A4_H * 0.65, n = [];
    const chair = findA(['椅子A上', '椅子B上', '椅子C上']) || '/svg/人間・譜面台・椅子/椅子A上.svg';
    const stand = findA(['譜面台A', '譜面台B']) || '/svg/人間・譜面台・椅子/譜面台A.svg';
    const piano = findA(['グランドピアノA', 'グランドピアノB', 'グランドピアノC']);
    const timp = findA(['ティンパニAG', 'ティンパニAW']);
    const bass = findA(['コントラバスA', 'コントラバスB']);

    const addP = (l, x, y, r = 0, ws = true) => {
      const rd = r * Math.PI / 180;
      if (ws) n.push({ id: uuidv4(), type: 'image', src: stand, label: '', x: x - 42 * Math.cos(rd), y: y - 42 * Math.sin(rd) * 0.6, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false });
      n.push({ id: uuidv4(), type: 'image', src: chair, label: l, x: x + 42 * Math.cos(rd), y: y + 42 * Math.sin(rd) * 0.6, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false });
    };
    const addS = (l, x, y, r, s) => { if (s) n.push({ id: uuidv4(), type: 'image', src: s, label: l, x, y, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false }); };

    if (type === 'quartet') {
      [{ l: '1st Vn', a: 200 }, { l: '2nd Vn', a: 230 }, { l: 'Va', a: 310 }, { l: 'Vc', a: 340 }].forEach(c => {
        const rd = c.a * Math.PI / 180;
        addP(c.l, cx + 180 * Math.cos(rd), cy + 180 * Math.sin(rd) * 0.65, c.a + 90);
      });
    } else if (type === 'orchestra') {
      [{ n: '1st Vn', r: 260, s: 165, e: 225, c: 8 }, { n: '2nd Vn', r: 360, s: 165, e: 225, c: 6 }, { n: 'Va', r: 360, s: 315, e: 375, c: 6 }, { n: 'Vc', r: 260, s: 315, e: 375, c: 6 }, { n: 'Cb', r: 450, s: 300, e: 360, c: 4, sp: 1 }]
        .forEach(sec => {
          const step = (sec.e - sec.s) / (sec.c - 1);
          for (let i = 0; i < sec.c; i++) {
            const a = sec.s + step * i, rd = a * Math.PI / 180;
            if (sec.sp && bass) addS(`${sec.n}${i + 1}`, cx + sec.r * Math.cos(rd), cy + sec.r * Math.sin(rd) * 0.65, a + 90, bass);
            else addP(`${sec.n}${i + 1}`, cx + sec.r * Math.cos(rd), cy + sec.r * Math.sin(rd) * 0.65, a + 90, i % 2 === 0);
          }
        });
      [['Fl1', 'Fl2', 'Ob1', 'Ob2'], ['Cl1', 'Cl2', 'Fg1', 'Fg2']].forEach((row, ri) => row.forEach((inst, i) => addP(inst, cx - 120 + i * 80, cy - 180 - ri * 65)));
      for (let i = 0; i < 4; i++) addP(`Hr${i + 1}`, cx - 180 - i * 60, cy - 320, 10);
      for (let i = 0; i < 3; i++) addP(`Trp${i + 1}`, cx + 80 + i * 70, cy - 320, -10);
      for (let i = 0; i < 3; i++) addP(`Trb${i + 1}`, cx + 80 + i * 70, cy - 390, -10);
      addP('Tuba', cx + 300, cy - 390, -15);
      if (timp) addS('Timpani', cx - 280, cy - 400, 15, timp);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'rect', color: '#64748b', label: '指揮者', x: cx, y: cy + 120, rotation: 0, scaleX: 1.5, scaleY: 1.5, opacity: 1, locked: false });
    } else if (type === 'bigband') {
      [{ y: cy - 50, c: 5, n: 'Sax' }, { y: cy - 130, c: 4, n: 'Trb' }, { y: cy - 210, c: 4, n: 'Trp' }].forEach(r => {
        const sx = cx - (r.c - 1) * 50;
        for (let i = 0; i < r.c; i++) addP(`${r.n}${i + 1}`, sx + i * 100, r.y, (i - (r.c - 1) / 2) * 8);
      });
      if (piano) addS('Piano', cx - 450, cy, -15, piano);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'circle', color: '#64748b', label: 'Drums', x: cx + 350, y: cy - 80, rotation: 0, scaleX: 2, scaleY: 2, opacity: 1, locked: false });
      addP('Bass', cx + 450, cy, -20, false); addP('Guitar', cx - 350, cy + 50, 20);
    } else if (type === 'chamber') {
      [{ l: 'Flute', a: 180 }, { l: 'Oboe', a: 200 }, { l: 'Clarinet', a: 270 }, { l: 'Horn', a: 340 }, { l: 'Bassoon', a: 360 }].forEach(p => {
        const rd = p.a * Math.PI / 180;
        addP(p.l, cx + 220 * Math.cos(rd), cy - 120 + 220 * Math.sin(rd) * 0.5, p.a + 90);
      });
    } else if (type === 'choir') {
      ['Soprano', 'Alto', 'Tenor', 'Bass'].forEach((pt, ri) => {
        for (let i = 0; i < 6; i++) addP(`${pt}${i + 1}`, cx - 200 + i * 80, cy - 170 + ri * 60, (i - 2.5) * 5, false);
      });
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'rect', color: '#64748b', label: '指揮者', x: cx, y: cy + 100, rotation: 0, scaleX: 1.5, scaleY: 1.5, opacity: 1, locked: false });
      if (piano) addS('Piano', cx - 400, cy - 70, -10, piano);
    } else if (type === 'jazz') {
      addP('Trumpet', cx - 200, cy - 80, 15); addP('Sax', cx - 80, cy - 100, 5);
      if (piano) addS('Piano', cx + 150, cy - 120, 0, piano);
      if (bass) addS('Bass', cx + 300, cy - 50, 0, bass); else addP('Bass', cx + 300, cy - 50, -10, false);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'circle', color: '#64748b', label: 'Drums', x: cx - 300, y: cy + 50, rotation: 0, scaleX: 2, scaleY: 2, opacity: 1, locked: false });
    } else if (type === 'brass') {
      [{ l: 'Trumpet 1', a: 190 }, { l: 'Trumpet 2', a: 220 }, { l: 'Horn', a: 270 }, { l: 'Trombone', a: 320 }, { l: 'Tuba', a: 350 }].forEach(p => {
        const rd = p.a * Math.PI / 180;
        addP(p.l, cx + 200 * Math.cos(rd), cy - 120 + 200 * Math.sin(rd) * 0.55, p.a + 90);
      });
    }
    const u = [...els, ...n]; setEls(u); pushH(u); setPanel(null); notify(`${type}を配置しました`);
  }, [els, allAssets, findA, pushH, notify]);

  /* --- 要素操作 --- */
  const upd = useCallback((a) => {
    if (snap) { a.x = Math.round(a.x / GRID) * GRID; a.y = Math.round(a.y / GRID) * GRID; }
    setEls(p => p.map(e => e.id === a.id ? a : e));
  }, [snap]);
  const add = useCallback((e) => {
    const u = [...els, { ...e, id: uuidv4(), x: e.x ?? A4_W / 2, y: e.y ?? A4_H / 2 }];
    setEls(u); pushH(u);
  }, [els, pushH]);
  const del = useCallback(() => {
    if (!selIds.length) return;
    const u = els.filter(e => !selIds.includes(e.id));
    setEls(u); setSelIds([]); pushH(u);
  }, [els, selIds, pushH]);
  const rot = useCallback((deg) => {
    const u = els.map(e => selIds.includes(e.id) ? { ...e, rotation: (e.rotation || 0) + deg } : e);
    setEls(u); pushH(u);
  }, [els, selIds, pushH]);

  const align = useCallback((t) => {
    if (selIds.length < 2) return;
    const tg = els.filter(e => selIds.includes(e.id));
    let u = [...els];
    if (t === 'ch') { const v = tg.reduce((s, e) => s + e.x, 0) / tg.length; u = u.map(e => selIds.includes(e.id) ? { ...e, x: v } : e); }
    else if (t === 'cv') { const v = tg.reduce((s, e) => s + e.y, 0) / tg.length; u = u.map(e => selIds.includes(e.id) ? { ...e, y: v } : e); }
    else if (t === 'dx') {
      const s = [...tg].sort((a, b) => a.x - b.x);
      const sp = (s[s.length - 1].x - s[0].x) / (s.length - 1);
      s.forEach((el, i) => { u = u.map(e => e.id === el.id ? { ...e, x: s[0].x + sp * i } : e); });
    }
    setEls(u); pushH(u);
  }, [els, selIds, pushH]);

  const selectAll = useCallback(() => { setSelIds(els.map(e => e.id)); notify(`${els.length}個選択`); }, [els, notify]);
  const duplicate = useCallback(() => {
    if (!selIds.length) return notify('複製するアイテムを選択', 'err');
    const n = els.filter(el => selIds.includes(el.id)).map(el => ({ ...el, id: uuidv4(), x: el.x + 25, y: el.y + 25 }));
    const u = [...els, ...n]; setEls(u); pushH(u); setSelIds(n.map(e => e.id)); notify(`${n.length}個複製`);
  }, [els, selIds, pushH, notify]);

  const handleSel = useCallback((id, additive) => {
    if (additive) setSelIds(p => p.includes(id) ? p.filter(i => i !== id) : [...p, id]);
    else setSelIds([id]);
  }, []);

  /* --- 保存/読込 --- */
  const saveToCloud = async (data) => {
    try {
      const r = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!r.ok) return false;
      const j = await r.json();
      return !!j.ok;
    } catch { return false; }
  };

  const saveLocal = (data) => {
    try {
      localStorage.setItem(`olm-project-${data.id}`, JSON.stringify(data));
      localStorage.setItem('olm-current-project-id', data.id);
      const list = JSON.parse(localStorage.getItem('olm-projects-list') || '[]');
      const meta = { id: data.id, name: data.name, timestamp: data.timestamp, itemCount: data.elements.length };
      const idx = list.findIndex(p => p.id === data.id);
      if (idx >= 0) list[idx] = meta; else list.unshift(meta);
      if (list.length > 20) list.splice(20).forEach(p => localStorage.removeItem(`olm-project-${p.id}`));
      localStorage.setItem('olm-projects-list', JSON.stringify(list));
      return true;
    } catch { return false; }
  };

  const refreshLocalProjects = useCallback(() => {
    try { setLocalProjects(JSON.parse(localStorage.getItem('olm-projects-list') || '[]')); } catch { setLocalProjects([]); }
  }, []);

  const refreshCloudProjects = useCallback(async () => {
    setCloudLoading(true);
    try {
      const r = await fetch('/api/list');
      if (!r.ok) { setCloudAvailable(false); setCloudLoading(false); return; }
      const data = await r.json();
      if (Array.isArray(data)) { setCloudProjects(data); setCloudAvailable(true); }
      else { setCloudAvailable(false); }
    } catch { setCloudAvailable(false); }
    finally { setCloudLoading(false); }
  }, []);

  const deleteProject = useCallback(async (id, source) => {
    if (!confirm('このプロジェクトを削除しますか？')) return;
    if (source === 'cloud') {
      try {
        const r = await fetch(`/api/delete?id=${id}`, { method: 'DELETE' });
        if (r.ok) { setCloudProjects(p => p.filter(c => c.id !== id)); notify('クラウドから削除'); }
        else notify('削除失敗', 'err');
      } catch { notify('削除失敗', 'err'); }
    }
    // ローカルも削除
    try {
      localStorage.removeItem(`olm-project-${id}`);
      const list = JSON.parse(localStorage.getItem('olm-projects-list') || '[]');
      const updated = list.filter(p => p.id !== id);
      localStorage.setItem('olm-projects-list', JSON.stringify(updated));
      setLocalProjects(updated);
      if (source === 'local') notify('削除しました');
    } catch {}
  }, [notify]);

  const save = useCallback(async (silent = false) => {
    if (!silent) setBusy(true);
    try {
      const data = { id: pid, name: pname, elements: els, bgImage: bg, bgOpacity: bgOp, bgColor, timestamp: new Date().toISOString(), settings: { showLabelBg, snap } };
      // GitHubリポジトリに保存（メイン）
      const ok = await saveToCloud(data);
      saveLocal(data); // ローカルにもキャッシュとして保存
      if (ok) {
        setDirty(false); setCloudAvailable(true); setLastSaved(new Date());
        history.replaceState({}, '', `?id=${pid}`);
        if (!silent) notify('保存しました');
      } else {
        if (!silent) notify('GitHub保存に失敗しました。サーバー設定を確認してください。', 'err');
      }
      return ok;
    } catch { if (!silent) notify('保存エラー', 'err'); return false; }
    finally { if (!silent) setBusy(false); }
  }, [pid, pname, els, bg, bgOp, bgColor, showLabelBg, snap, notify]);

  const loadProj = useCallback(async (id) => {
    if (!id) return; setBusy(true);
    try {
      let d = null;
      // クラウドから取得
      try {
        const r = await fetch(`/api/load?id=${encodeURIComponent(id)}`);
        if (r.ok) { d = await r.json(); setCloudAvailable(true); }
      } catch {}
      // ローカルフォールバック
      if (!d) { try { const s = localStorage.getItem(`olm-project-${id}`); if (s) d = JSON.parse(s); } catch {} }
      if (!d) { notify('見つかりません', 'err'); setBusy(false); return; }
      setEls(d.elements || []); setBg(d.bgImage || null); setBgOp(d.bgOpacity ?? 0.4); setBgColor(d.bgColor || '#ffffff');
      setPname(d.name || '無題'); setPid(id); setHist([d.elements || []]); setHIdx(0); setDirty(false);
      if (d.settings) { setShowLabelBg(d.settings.showLabelBg ?? true); setSnap(d.settings.snap ?? false); }
      setPanel(null); localStorage.setItem('olm-current-project-id', id); notify('読み込み完了');
    } catch { notify('読込エラー', 'err'); }
    finally { setBusy(false); }
  }, [notify]);

  const share = useCallback(async () => {
    const ok = await save(true);
    if (ok) {
      const url = `${location.origin}${location.pathname}?id=${pid}`;
      try { await navigator.clipboard.writeText(url); notify('共有リンクをコピー'); } catch { prompt('URLをコピー:', url); }
    } else notify('保存失敗', 'err');
  }, [save, pid, notify]);

  const newProject = useCallback(() => {
    if (els.length > 0 && !confirm('現在のプロジェクトは保存されていますか？\n新規作成します。')) return;
    const id = uuidv4();
    setPid(id); setPname('無題のプロジェクト'); setEls([]); setBg(null); setBgOp(0.4); setBgColor('#ffffff');
    setSelIds([]); setHist([[]]); setHIdx(0); setDirty(false); localStorage.setItem('olm-current-project-id', id);
    history.replaceState({}, '', `?id=${id}`); notify('新規作成');
  }, [els, notify]);

  const reset = useCallback(() => {
    if (!confirm('すべてクリアしますか？')) return;
    setEls([]); setBg(null); setBgOp(0.4); setBgColor('#ffffff'); setSelIds([]);
    setHist([[]]); setHIdx(0); setPanel(null); notify('リセット完了');
  }, [notify]);

  const importFile = useCallback(async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 15e6) { notify('15MB制限超過', 'err'); e.target.value = ''; return; }
    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    const isImg = f.type.startsWith('image/') || /\.(jpe?g|png|gif|bmp|webp)$/i.test(f.name);
    if (!isPdf && !isImg) { notify('画像/PDFのみ対応', 'err'); e.target.value = ''; return; }
    setBusy(true);
    try {
      const u = isPdf ? await pdf2img(f) : await compressImg(f, 1800);
      if (u) { setBg(u); setBgOp(0.4); notify('下絵を読み込みました'); }
    } catch (err) { notify(`読込失敗: ${err.message}`, 'err'); }
    finally { setBusy(false); e.target.value = ''; }
  }, [notify]);

  const exportAs = useCallback(async (type) => {
    await save(true); setPanel(null); setSelIds([]);
    setTimeout(() => {
      try {
        if (type === 'PPTX') {
          exportToPPTX(stageRef, pname, els, bg, bgColor);
        } else if (type === 'PDF') {
          exportToPDF(stageRef, pname);
        } else if (type === 'JPG') {
          exportToJPEG(stageRef, pname);
        } else if (type === 'PNG') {
          exportToPNG(stageRef, pname);
        } else if (type === 'EXCEL') {
          exportToExcel(els, pname);
        }
        notify(`${type}出力完了`);
      } catch (err) { notify(`出力失敗: ${err.message}`, 'err'); }
    }, 200);
  }, [save, els, bg, bgColor, pname, notify]);

  /* --- キャンバスイベント --- */
  const onStageDown = useCallback((e) => {
    if (e.target !== e.target.getStage()) return;
    setSelIds([]);
    const p = e.target.getStage().getPointerPosition();
    if (p) { setSelBox({ x1: p.x, y1: p.y, x2: p.x, y2: p.y }); setIsSelecting(true); }
  }, []);
  const onStageMove = useCallback((e) => {
    if (!selBox || !isSelecting) return;
    const p = e.target.getStage().getPointerPosition();
    if (p) setSelBox(b => b ? { ...b, x2: p.x, y2: p.y } : null);
  }, [selBox, isSelecting]);
  const onStageUp = useCallback(() => {
    setIsSelecting(false);
    if (!selBox) return;
    const x1 = Math.min(selBox.x1, selBox.x2), x2 = Math.max(selBox.x1, selBox.x2);
    const y1 = Math.min(selBox.y1, selBox.y2), y2 = Math.max(selBox.y1, selBox.y2);
    if (Math.abs(x2 - x1) > 8 && Math.abs(y2 - y1) > 8) {
      setSelIds(els.filter(e => e.x >= x1 && e.x <= x2 && e.y >= y1 && e.y <= y2).map(e => e.id));
    }
    setSelBox(null);
  }, [selBox, els]);

  /* --- キーボード --- */
  useEffect(() => {
    const h = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') del();
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'a') { e.preventDefault(); selectAll(); }
        if (e.key === 'd') { e.preventDefault(); duplicate(); }
        if (e.key === 'c') setClip(els.filter(el => selIds.includes(el.id)));
        if (e.key === 'v' && clip.length) {
          const n = clip.map(el => ({ ...el, id: uuidv4(), x: el.x + 20, y: el.y + 20 }));
          const u = [...els, ...n]; setEls(u); pushH(u); setSelIds(n.map(e => e.id));
        }
        if (e.key === 'z') { e.preventDefault(); undo(); }
        if (e.key === 'y') { e.preventDefault(); redo(); }
        if (e.key === 's') { e.preventDefault(); save(); }
      }
      if (selIds.length && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const s = e.shiftKey ? 10 : 1;
        const d = { ArrowUp: { y: -s }, ArrowDown: { y: s }, ArrowLeft: { x: -s }, ArrowRight: { x: s } }[e.key];
        setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, x: el.x + (d.x || 0), y: el.y + (d.y || 0) } : el));
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [selIds, clip, els, del, selectAll, duplicate, undo, redo, save, pushH]);

  const handleEdit = useCallback((el) => {
    setEditMod({
      title: el.type === 'text' ? 'テキスト編集' : 'ラベル編集',
      value: el.type === 'text' ? el.text || '' : el.label || '',
      onSave: v => { upd({ ...el, ...(el.type === 'text' ? { text: v } : { label: v }) }); pushH(els.map(e => e.id === el.id ? { ...el, ...(el.type === 'text' ? { text: v } : { label: v }) } : e)); }
    });
  }, [els, upd, pushH]);

  const counts = useMemo(() => els.reduce((a, e) => { const k = e.label || e.text || 'アイテム'; a[k] = (a[k] || 0) + 1; return a; }, {}), [els]);
  const filteredA = useMemo(() => {
    if (!q) return assets;
    const lq = q.toLowerCase();
    return Object.entries(assets).reduce((a, [f, it]) => { const fi = it.filter(i => i.name.toLowerCase().includes(lq) || f.toLowerCase().includes(lq)); if (fi.length) a[f] = fi; return a; }, {});
  }, [assets, q]);

  const dMove = useCallback((dx, dy) => {
    setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
  }, [selIds]);

  const handleGroupDrag = useCallback((draggedId, dx, dy) => {
    if (selIds.length < 2) {
      // 単一要素: 通常のドラッグ
      setEls(p => p.map(el => el.id === draggedId ? { ...el, x: el.x + dx, y: el.y + dy } : el));
    } else {
      // 選択グループ全体を移動
      const newEls = els.map(el => {
        if (selIds.includes(el.id)) {
          const applySnap = snap ? (v => Math.round(v / GRID) * GRID) : (v => v);
          return { ...el, x: applySnap(el.x + dx), y: applySnap(el.y + dy) };
        }
        return el;
      });
      setEls(newEls);
      // Konva上のノード位置を更新（ドラッグされた要素以外）
      const stage = stageRef.current;
      if (stage) {
        selIds.forEach(id => {
          if (id !== draggedId) {
            const node = stage.findOne('#' + id);
            if (node) {
              const updated = newEls.find(e => e.id === id);
              if (updated) { node.x(updated.x); node.y(updated.y); }
            }
          }
        });
        stage.batchDraw();
      }
    }
    pushH(els.map(el => selIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
  }, [selIds, els, snap, pushH]);

  const copyId = useCallback(() => {
    navigator.clipboard?.writeText(pid).then(() => notify('IDをコピーしました')).catch(() => prompt('プロジェクトID:', pid));
  }, [pid, notify]);

  /* ═══ RENDER ═══ */
  return (
    <div className="olm">
      {/* ── ヘッダー ── */}
      <header className="olm-hdr">
        <div className="hdr-l">
          <div className="logo" onClick={() => setPanel(null)}>
            <span className="logo-mark"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="9" height="9" rx="2.5" fill="#5b5fc7"/><rect x="13" y="2" width="9" height="9" rx="2.5" fill="#a5b4fc" opacity=".6"/><rect x="2" y="13" width="9" height="9" rx="2.5" fill="#a5b4fc" opacity=".6"/><rect x="13" y="13" width="9" height="9" rx="2.5" fill="#5b5fc7"/></svg></span>
            <span className="logo-text">OLM</span>
          </div>
          <div
            className={`save-dot ${dirty ? 'unsaved' : 'saved'}`}
            title={dirty ? '未保存の変更あり' : lastSaved ? `保存済み (${fmtDate(lastSaved.toISOString())})` : '保存済み'}
          />
          <input value={pname} onChange={e => setPname(e.target.value)} className="pname" placeholder="プロジェクト名" />
        </div>
        <div className="hdr-r">
          <button className="hbtn" onClick={newProject} title="新規"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg></button>
          <button className="hbtn" onClick={undo} title="元に戻す (Ctrl+Z)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13"/></svg></button>
          <button className="hbtn" onClick={redo} title="やり直し (Ctrl+Y)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 019-9 9 9 0 016 2.3L21 13"/></svg></button>
          <div className="hdr-sep" />
          <button className="hbtn" onClick={share} title="共有リンク"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></button>
          <button className="hbtn hbtn-save" onClick={() => save()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            <span className="save-label">保存</span>
          </button>
        </div>
      </header>

      <div className="olm-body">
        {/* ── 左サイドバー ── */}
        <aside className="sb">
          {/* サイドバータブ */}
          <div className="sb-tabs">
            <button className={sidebarTab === 'assets' ? 'active' : ''} onClick={() => setSidebarTab('assets')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
              <span>アセット</span>
            </button>
            <button className={sidebarTab === 'presets' ? 'active' : ''} onClick={() => setSidebarTab('presets')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
              <span>プリセット</span>
            </button>
          </div>

          {/* アセットタブ */}
          {sidebarTab === 'assets' && (<>
            <div className="sb-search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="検索…" />
              {q && <button onClick={() => setQ('')} className="sb-clear">✕</button>}
            </div>
            <div className="sb-tools">
              <button onClick={() => { const t = prompt('テキスト:'); if (t) add({ type: 'text', text: t }); }} title="テキスト追加">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
              </button>
              <button onClick={() => add({ type: 'shape', shapeType: 'rect', color: '#64748b' })} title="四角形追加">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
              </button>
              <button onClick={() => add({ type: 'shape', shapeType: 'circle', color: '#64748b' })} title="円追加">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg>
              </button>
            </div>
            <div className="sb-assets">
              {Object.entries(filteredA).map(([folder, items]) => (
                <div key={folder} className="folder">
                  <button className="folder-hd" onClick={() => setOpenF(p => ({...p, [folder]: !p[folder]}))}>
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{transform: openF[folder]?'rotate(90deg)':'none', transition:'transform .15s'}}><polyline points="9 18 15 12 9 6"/></svg>
                    <span>{folder}</span><small>{items.length}</small>
                  </button>
                  {openF[folder] && (
                    <div className="folder-grid">
                      {items.map(it => (
                        <button key={it.name} className="svg-btn" onClick={() => add({type:'image',src:it.src,label:it.name})}>
                          <img src={it.src} alt={it.name} loading="lazy" />
                          <span>{it.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <label className="sb-import">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              下絵読込 (PDF/画像)
              <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={importFile} disabled={busy} />
            </label>
          </>)}

          {/* プリセットタブ */}
          {sidebarTab === 'presets' && (
            <div className="sb-presets-tab">
              <div className="preset-category-tabs">
                <button className={presetCategory === 'all' ? 'active' : ''} onClick={() => setPresetCategory('all')}>すべて</button>
                <button className={presetCategory === '小編成' ? 'active' : ''} onClick={() => setPresetCategory('小編成')}>小編成</button>
                <button className={presetCategory === '大編成' ? 'active' : ''} onClick={() => setPresetCategory('大編成')}>大編成</button>
              </div>
              <div className="preset-gallery">
                {PRESETS.filter(p => presetCategory === 'all' || p.category === presetCategory).map(p => (
                  <button key={p.id} onClick={() => preset(p.id)} className="preset-card">
                    <span className="preset-emoji">{p.emoji}</span>
                    <div className="preset-info">
                      <strong className="preset-name">{p.name}</strong>
                      <small className="preset-desc">{p.desc}</small>
                      <small className="preset-people">{p.people}</small>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* ── キャンバス ── */}
        <div className={`canvas-wrap${isSelecting ? ' selecting' : ''}`}>
          <div className="canvas-frame" style={{transform:`scale(${zoom})`, width: A4_W, height: A4_H}}>
            <Stage width={A4_W} height={A4_H} ref={stageRef}
              onMouseDown={onStageDown} onMouseMove={onStageMove} onMouseUp={onStageUp}
              onTouchStart={onStageDown} onTouchMove={onStageMove} onTouchEnd={onStageUp}>
              <Layer>
                <Rect x={0} y={0} width={A4_W} height={A4_H} fill={bgColor} listening={false} />
                {bg && <BgLayer src={bg} opacity={bgOp} />}
                <GridLayer />
                {els.map(el => (
                  <El key={el.id} d={el} sel={selIds.includes(el.id)}
                    onSel={handleSel} onChange={upd} onEdit={handleEdit} showLabelBg={showLabelBg}
                    onGroupDrag={selIds.includes(el.id) && selIds.length > 1 ? handleGroupDrag : null} />
                ))}
                {selBox && <Rect x={Math.min(selBox.x1,selBox.x2)} y={Math.min(selBox.y1,selBox.y2)}
                  width={Math.abs(selBox.x2-selBox.x1)} height={Math.abs(selBox.y2-selBox.y1)}
                  fill="rgba(91,95,199,.06)" stroke="#5b5fc7" strokeWidth={1} dash={[6,4]} listening={false} />}
                <Transformer ref={trRef} boundBoxFunc={(o,n) => n.width < 5 ? o : n} />
              </Layer>
            </Stage>
          </div>

          {/* 背景コントロール */}
          <div className="bg-ctrl-wrap">
            {bg && (
              <div className="bg-ctrl">
                <span>下絵 {Math.round(bgOp*100)}%</span>
                <input type="range" min="0" max="100" value={bgOp*100} onChange={e => setBgOp(e.target.value/100)} />
                <button onClick={() => setBg(null)} title="削除">✕</button>
              </div>
            )}
            <div className="bg-ctrl">
              <span>背景色</span>
              <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)} />
              {bgColor !== '#ffffff' && <button onClick={() => setBgColor('#ffffff')}>↻</button>}
            </div>
          </div>

          {/* 選択ツールバー */}
          {selIds.length > 0 && (
            <div className="sel-bar">
              <span className="sel-n">{selIds.length}個選択</span>
              <span className="sel-sep" />
              <button className="sel-btn" onClick={duplicate} title="複製 (Ctrl+D)">{I.copy}</button>
              <button className="sel-btn" onClick={() => rot(45)} title="45°回転">{I.rot}</button>
              <span className="sel-sep" />
              <button className="sel-btn" onClick={() => align('ch')} title="水平方向に中央揃え">{I.alignH}</button>
              <button className="sel-btn" onClick={() => align('cv')} title="垂直方向に中央揃え">{I.alignV}</button>
              <button className="sel-btn" onClick={() => align('dx')} title="等間隔に配置">{I.dist}</button>
              <span className="sel-sep" />
              <button className="sel-btn" onClick={() => setEls(p => p.map(e => selIds.includes(e.id) ? {...e,locked:!e.locked} : e))} title="ロック/ロック解除">{I.lock}</button>
              <button className="sel-btn sel-del" onClick={del} title="削除 (Delete)">{I.trash}</button>
            </div>
          )}

          {/* ステータスバー */}
          <div className="stat-bar">
            <button className={`stat-seg${snap?' on':''}`} onClick={() => setSnap(!snap)} title="グリッドスナップ">
              {I.grid}<span>Snap</span>
            </button>
            <button className="stat-id-wrap" onClick={copyId} title="クリックでIDをコピー">
              {I.id}<span>{pid}</span>
              <svg className="stat-id-copy" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            </button>
            <button className="stat-seg" onClick={() => setCounter(!counter)} title="備品集計">
              {I.clip}<span>{els.length}</span>
            </button>
          </div>

          {/* 集計 */}
          {counter && (
            <div className="counter">
              <div className="counter-h"><span>備品集計</span><button onClick={() => setCounter(false)}>✕</button></div>
              {Object.entries(counts).map(([n,c]) => <div key={n} className="counter-r"><span>{n}</span><b>{c}</b></div>)}
              {!Object.keys(counts).length && <p className="counter-empty">アイテムなし</p>}
            </div>
          )}

          {/* D-pad (mobile) */}
          {selIds.length > 0 && (
            <div className="dpad">
              <button onTouchStart={e => {e.preventDefault(); dMove(0,-10);}}>▲</button>
              <div className="dpad-mid">
                <button onTouchStart={e => {e.preventDefault(); dMove(-10,0);}}>◀</button>
                <button className="dpad-c" onTouchStart={e => {e.preventDefault(); rot(45);}}>↻</button>
                <button onTouchStart={e => {e.preventDefault(); dMove(10,0);}}>▶</button>
              </div>
              <button onTouchStart={e => {e.preventDefault(); dMove(0,10);}}>▼</button>
            </div>
          )}
        </div>

        {/* ── 右サイドバー ── */}
        <aside className="rsb">
          <button data-tip="読込" onClick={() => { refreshLocalProjects(); refreshCloudProjects(); setPanel('load'); }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg></button>
          <button data-tip="出力" onClick={() => setPanel('export')}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
          <button data-tip="設定" onClick={() => setPanel('settings')}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg></button>
          <div className="rsb-sep" />
          <button className="rsb-danger" data-tip="リセット" onClick={reset}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg></button>
          <button data-tip="ヘルプ" onClick={() => setPanel('help')}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></button>
        </aside>
      </div>

      {/* ── モバイルナビ ── */}
      <nav className="mnav">
        <button className={panel==='assets'?'on':''} onClick={() => setPanel(panel==='assets'?null:'assets')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span>追加</span>
        </button>
        <button className={panel==='presets'?'on':''} onClick={() => setPanel(panel==='presets'?null:'presets')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg><span>配置</span>
        </button>
        <button className={panel==='tools'?'on':''} onClick={() => setPanel(panel==='tools'?null:'tools')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg><span>ツール</span>
        </button>
        <button className={panel==='export'?'on':''} onClick={() => setPanel(panel==='export'?null:'export')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>出力</span>
        </button>
        <button className={selIds.length?'danger':''} onClick={del}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg><span>削除</span>
        </button>
      </nav>

      {/* ── モバイルパネル ── */}
      {panel && ['assets','presets','tools'].includes(panel) && window.innerWidth < 768 && (
        <div className="mpanel-bg" onClick={e => e.target===e.currentTarget && setPanel(null)}>
          <div className="mpanel">
            <div className="mpanel-hd">
              <div className="mpanel-bar"/>
              <h3>{panel==='assets'?'アイテム追加':panel==='presets'?'プリセット配置':'ツール'}</h3>
              <button onClick={() => setPanel(null)}>✕</button>
            </div>
            <div className="mpanel-bd">
              {panel === 'assets' && (<>
                <div className="m-search"><input value={q} onChange={e => setQ(e.target.value)} placeholder="検索…" /></div>
                <div className="m-tools-row">
                  <button onClick={() => { const t = prompt('テキスト:'); if(t){add({type:'text',text:t}); setPanel(null);} }}>T 文字</button>
                  <button onClick={() => { add({type:'shape',shapeType:'rect',color:'#64748b'}); setPanel(null); }}>□ 四角</button>
                  <button onClick={() => { add({type:'shape',shapeType:'circle',color:'#64748b'}); setPanel(null); }}>○ 丸</button>
                </div>
                <label className="m-import">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>下絵読込
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={importFile} disabled={busy}/>
                </label>
                {Object.entries(filteredA).map(([folder,items]) => (
                  <div key={folder} className="folder">
                    <button className="folder-hd" onClick={() => setOpenF(p => ({...p,[folder]:!p[folder]}))}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{transform:openF[folder]?'rotate(90deg)':'none',transition:'transform .15s'}}><polyline points="9 18 15 12 9 6"/></svg>
                      <span>{folder}</span><small>{items.length}</small>
                    </button>
                    {openF[folder] && (
                      <div className="folder-grid m">{items.map(it => (
                        <button key={it.name} className="svg-btn" onClick={() => { add({type:'image',src:it.src,label:it.name}); setPanel(null); }}>
                          <img src={it.src} alt={it.name} loading="lazy"/><span>{it.name}</span>
                        </button>
                      ))}</div>
                    )}
                  </div>
                ))}
              </>)}
              {panel === 'presets' && (
                <div className="m-presets">
                  <div className="preset-category-tabs mobile">
                    <button className={presetCategory === 'all' ? 'active' : ''} onClick={() => setPresetCategory('all')}>すべて</button>
                    <button className={presetCategory === '小編成' ? 'active' : ''} onClick={() => setPresetCategory('小編成')}>小編成</button>
                    <button className={presetCategory === '大編成' ? 'active' : ''} onClick={() => setPresetCategory('大編成')}>大編成</button>
                  </div>
                  {PRESETS.filter(p => presetCategory === 'all' || p.category === presetCategory).map(p => (
                    <button key={p.id} className="m-preset-card" onClick={() => { preset(p.id); setPanel(null); }}>
                      <span className="m-pc-icon">{p.emoji}</span>
                      <div className="m-pc-content">
                        <strong>{p.name}</strong>
                        <small>{p.desc}</small>
                        <small className="m-pc-people">{p.people}</small>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {panel === 'tools' && (
                <div className="m-tools">
                  <section><h4>ファイル</h4><div className="m-tg">
                    <button onClick={newProject}>📄 新規</button>
                    <button onClick={() => {save(); setPanel(null);}}>💾 保存</button>
                    <button onClick={() => { refreshLocalProjects(); refreshCloudProjects(); setPanel('load'); }}>📂 読込</button>
                    <button onClick={share}>🔗 共有</button>
                  </div></section>
                  <section><h4>キャンバス</h4><div className="m-tg">
                    <button className={snap?'on':''} onClick={() => setSnap(!snap)}>🧲 スナップ</button>
                    <button onClick={undo}>↩️ 戻す</button>
                    <button onClick={redo}>↪️ やり直し</button>
                    <button onClick={() => setCounter(!counter)}>📋 集計</button>
                  </div></section>
                  <section><h4>その他</h4><div className="m-tg">
                    <button onClick={() => setPanel('settings')}>⚙️ 設定</button>
                    <button onClick={() => setPanel('help')}>❓ ヘルプ</button>
                    <button className="danger" onClick={() => {reset(); setPanel(null);}}>🗑️ リセット</button>
                  </div></section>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── エクスポートモーダル ── */}
      {panel === 'export' && (
        <div className="modal-bg" onClick={e => e.target===e.currentTarget && setPanel(null)}>
          <div className="modal">
            <h3>出力形式を選択</h3>
            <div className="exp-grid">
              {[['PPTX','📊','PowerPoint','編集可能'],['PDF','📄','PDF','印刷向き'],['PNG','🖼️','PNG','透明背景対応'],['JPG','📸','JPEG','画像保存'],['EXCEL','📋','Excel','備品リスト']].map(([t,i,l,d]) => (
                <button key={t} className="exp-card" onClick={() => exportAs(t)}><span>{i}</span><strong>{l}</strong><small style={{fontSize:10,color:'var(--txt3)'}}>{d}</small></button>
              ))}
            </div>
            <button className="modal-cancel" onClick={() => setPanel(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {/* ── 読込モーダル ── */}
      {panel === 'load' && (
        <div className="modal-bg" onClick={e => e.target===e.currentTarget && setPanel(null)}>
          <div className="modal modal-lg">
            <h3>プロジェクトを開く</h3>

            {/* クラウドプロジェクト */}
            <div className="load-section">
              <h4>📦 GitHubリポジトリ</h4>
              {cloudLoading ? (
                <div className="load-empty"><div className="spinner" style={{width:20,height:20,borderWidth:2,margin:'0 auto 6px'}}/>読み込み中…</div>
              ) : cloudAvailable === false ? (
                <div className="load-empty">GitHubに接続できません<br/><small style={{fontSize:9,color:'var(--txt3)'}}>サーバー設定を確認してください</small></div>
              ) : cloudProjects.length > 0 ? (
                <div className="load-list">
                  {cloudProjects.map(p => (
                    <div key={p.id} className="load-item-row">
                      <button className="load-item" onClick={() => loadProj(p.id)}>
                        <div className="load-item-icon">☁️</div>
                        <div className="load-item-info">
                          <div className="load-item-name">{p.name || '無題'}</div>
                          <div className="load-item-meta">
                            <span>{fmtDate(p.timestamp)}</span>
                            <span>{p.id.slice(0,8)}</span>
                          </div>
                        </div>
                        {p.itemCount != null && <span className="load-item-count">{p.itemCount}</span>}
                      </button>
                      <button className="load-del-btn" onClick={(e) => { e.stopPropagation(); deleteProject(p.id, 'cloud'); }} title="削除">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="load-empty">GitHubにプロジェクトなし</div>
              )}
            </div>

            {/* ローカルプロジェクト */}
            {localProjects.length > 0 && (
              <div className="load-section">
                <h4>💾 ローカル保存</h4>
                <div className="load-list">
                  {localProjects.map(p => (
                    <div key={p.id} className="load-item-row">
                      <button className="load-item" onClick={() => loadProj(p.id)}>
                        <div className="load-item-icon">{p.name?.charAt(0) || '?'}</div>
                        <div className="load-item-info">
                          <div className="load-item-name">{p.name || '無題'}</div>
                          <div className="load-item-meta">
                            <span>{fmtDate(p.timestamp)}</span>
                            <span>{p.id.slice(0,8)}</span>
                          </div>
                        </div>
                        {p.itemCount != null && <span className="load-item-count">{p.itemCount}</span>}
                      </button>
                      <button className="load-del-btn" onClick={(e) => { e.stopPropagation(); deleteProject(p.id, 'local'); }} title="削除">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="load-divider"><span>IDで読込</span></div>

            {/* ID入力 */}
            <div className="load-section">
              <input id="lid" type="text" placeholder="プロジェクトIDを入力…" className="modal-input" style={{marginBottom:6, fontFamily:'var(--mono)', fontSize:13}}
                onKeyDown={e => { if(e.key==='Enter'){const id=e.target.value.trim(); if(id) loadProj(id);} }} />
            </div>

            <button className="modal-ok" onClick={() => {const id=document.getElementById('lid')?.value?.trim(); if(id) loadProj(id); else notify('IDを入力','err');}}>読み込む</button>
            <button className="modal-cancel" onClick={() => setPanel(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {/* ── ヘルプ ── */}
      {panel === 'help' && (
        <div className="modal-bg" onClick={e => e.target===e.currentTarget && setPanel(null)}>
          <div className="modal modal-lg">
            <h3>🎵 Orchestra Layout Master</h3>
            <div className="help">
              <section>
                <h4>📱 基本操作</h4>
                <ul>
                  <li><b>追加:</b> サイドバー(PC) / ボトムナビ「追加」からアイテム選択</li>
                  <li><b>移動:</b> ドラッグ＆ドロップ（モバイルは方向パッド）</li>
                  <li><b>回転・拡大:</b> 選択後、四隅ハンドルをドラッグ</li>
                  <li><b>ラベル編集:</b> ダブルクリック / ダブルタップ</li>
                  <li><b>削除:</b> 選択後 Delete or 削除ボタン</li>
                  <li><b>範囲選択:</b> 背景をドラッグ（スマホ対応）</li>
                  <li><b>複数選択:</b> Ctrl+クリック で追加選択</li>
                </ul>
              </section>
              <section>
                <h4>⌨️ ショートカット</h4>
                <div className="sc-grid">
                  <span><kbd>Ctrl+A</kbd> 全選択</span><span><kbd>Ctrl+D</kbd> 複製</span>
                  <span><kbd>Ctrl+C</kbd> コピー</span><span><kbd>Ctrl+V</kbd> ペースト</span>
                  <span><kbd>Ctrl+Z</kbd> 戻す</span><span><kbd>Ctrl+Y</kbd> やり直し</span>
                  <span><kbd>Ctrl+S</kbd> 保存</span><span><kbd>Del</kbd> 削除</span>
                  <span><kbd>矢印</kbd> 1px移動</span><span><kbd>Shift+矢印</kbd> 10px</span>
                </div>
              </section>
              <section><h4>🎻 プリセット</h4><p>「配置」から楽器配置を自動生成。椅子と譜面台がおわん型に配置されます。</p></section>
              <section><h4>🖼️ 下絵</h4><p>ホール平面図をPDF/画像で読込可。透明度はスライダーで調整。</p></section>
              <section><h4>💾 保存・共有</h4><p>保存ボタンでGitHubリポジトリに保存されます。共有ボタンでURLをコピーすれば、誰でもプロジェクトを閲覧できます。3分ごと自動保存。プロジェクト名の横の<b>●</b>が緑=保存済み、黄=未保存。</p></section>
              <section><h4>📤 出力</h4><ul><li><b>PowerPoint:</b> 編集可能な形式</li><li><b>PDF:</b> 印刷用高品質</li><li><b>PNG:</b> 透明背景対応の画像</li><li><b>JPEG:</b> 画像保存</li><li><b>Excel:</b> 備品集計リスト</li></ul></section>
              <section>
                <h4>🔧 トラブルシューティング</h4>
                <ul>
                  <li><b>保存できない:</b> GitHub接続を確認（設定パネル）。ローカルには自動保存されます。</li>
                  <li><b>アイテムが選択できない:</b> ロックされている可能性があります。選択ツールバーのロックアイコンで解除。</li>
                  <li><b>動作が重い:</b> ブラウザのキャッシュをクリアするか、ページを再読み込み（Ctrl+R）。</li>
                  <li><b>プリセットが表示されない:</b> サイドバーの「プリセット」タブに移動してください。</li>
                </ul>
              </section>
              <section>
                <h4>ℹ️ バージョン情報</h4>
                <p>Orchestra Layout Master v3.0 • 改善されたUI/UX、プリセット機能強化、エクスポート機能拡張</p>
              </section>
            </div>
            <button className="modal-ok" onClick={() => setPanel(null)}>閉じる</button>
          </div>
        </div>
      )}

      {/* ── 設定 ── */}
      {panel === 'settings' && (
        <div className="modal-bg" onClick={e => e.target===e.currentTarget && setPanel(null)}>
          <div className="modal modal-lg">
            <h3>⚙️ 設定</h3>
            <div className="help">
              <section>
                <h4>📦 GitHub保存</h4>
                <div className={`gh-status-box ${cloudAvailable ? 'gh-enabled' : 'gh-disabled'}`}>
                  <p className="gh-status-icon">{cloudAvailable ? '✅' : '⚠️'}</p>
                  <div>
                    <p className="gh-status-title">{cloudAvailable ? 'GitHub保存 接続中' : 'GitHub未接続'}</p>
                    <p className="gh-status-detail">{cloudAvailable ? 'プロジェクトはGitHubリポジトリに保存され、誰でもURLで閲覧できます' : <small>サーバー環境変数(GH_TOKEN, GH_OWNER, GH_REPO)を確認してください</small>}</p>
                  </div>
                </div>
                <button className="modal-cancel" style={{marginTop:8}} onClick={async () => { await refreshCloudProjects(); notify(cloudAvailable ? 'GitHub接続OK' : '接続失敗', cloudAvailable ? 'ok' : 'err'); }}>接続テスト</button>
              </section>
              <section>
                <h4>🎨 表示設定</h4>
                <p style={{fontSize:11,color:'var(--txt3)',marginBottom:8,lineHeight:1.6}}>キャンバスの表示方法を調整します</p>
                <div className="settings-toggles">
                  <label className="toggle-row">
                    <input type="checkbox" checked={showLabelBg} onChange={e => setShowLabelBg(e.target.checked)}/>
                    <div>
                      <span>ラベル背景表示</span>
                      <small style={{fontSize:10,color:'var(--txt3)',display:'block',marginTop:2}}>アイテムのラベルに白い背景を表示</small>
                    </div>
                  </label>
                  <label className="toggle-row">
                    <input type="checkbox" checked={snap} onChange={e => setSnap(e.target.checked)}/>
                    <div>
                      <span>グリッドスナップ</span>
                      <small style={{fontSize:10,color:'var(--txt3)',display:'block',marginTop:2}}>アイテムをグリッドに自動吸着</small>
                    </div>
                  </label>
                </div>
              </section>
              <section>
                <h4>📋 プロジェクト情報</h4>
                <div className="project-info">
                  <p><b>名前</b><span>{pname}</span></p>
                  <p><b>ID</b><code onClick={copyId} title="クリックでコピー">{pid}</code></p>
                  <p><b>アイテム数</b><span>{els.length}</span></p>
                  <p><b>保存先</b><span>{cloudAvailable ? 'GitHubリポジトリ' : '未接続'}</span></p>
                </div>
              </section>
            </div>
            <button className="modal-cancel" onClick={() => setPanel(null)}>閉じる</button>
          </div>
        </div>
      )}

      {/* ── 編集モーダル ── */}
      {editMod && (
        <div className="modal-bg" onClick={e => e.target===e.currentTarget && setEditMod(null)}>
          <div className="modal">
            <h3>{editMod.title}</h3>
            <input type="text" defaultValue={editMod.value} className="modal-input" autoFocus
              onKeyDown={e => { if(e.key==='Enter'){editMod.onSave(e.target.value); setEditMod(null);} if(e.key==='Escape') setEditMod(null); }}
              ref={el => el?.focus()} />
            <button className="modal-ok" onClick={e => {const inp=e.target.previousElementSibling; editMod.onSave(inp.value); setEditMod(null);}}>保存</button>
            <button className="modal-cancel" onClick={() => setEditMod(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.type}`}><span>{toast.text}</span><button onClick={() => setToast(null)}>✕</button></div>}
      {busy && <div className="loading"><div className="spinner"/><span>処理中…</span></div>}
    </div>
  );
}
