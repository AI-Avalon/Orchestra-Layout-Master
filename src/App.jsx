import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Rect, Circle, Arrow, Star, Line } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import * as pdfjsLib from 'pdfjs-dist';
import './App.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/* ═══════════════════════════════════════════
   定数
   ═══════════════════════════════════════════ */
const A4_W = 1189;
const A4_H = 841;
const GRID = 50;
const SVG_BASE = '/svg';
const MAX_HIST = 30;

/* ═══════════════════════════════════════════
   ユーティリティ
   ═══════════════════════════════════════════ */
const fetchT = (url, opts = {}, ms = 10000) =>
  Promise.race([fetch(url, opts), new Promise((_, r) => setTimeout(() => r(new Error('Timeout')), ms))]);

const compressImg = (file, maxW = 1500) => new Promise((ok, ng) => {
  const rd = new FileReader();
  rd.onload = e => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); let w = im.width, h = im.height; if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; } c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/jpeg', 0.75)); }; im.onerror = ng; im.src = e.target.result; };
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

/* ═══════════════════════════════════════════
   Konva サブコンポーネント
   ═══════════════════════════════════════════ */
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

const El = React.memo(({ d, sel, onSel, onChange, onEdit }) => {
  const [img] = useImage(d.type === 'image' ? d.src : null);
  const ref = useRef();
  let w = 50, h = 50;
  if (d.type === 'image' && img) { const r = img.width / img.height; if (r >= 1) { w = 80; h = 80 / r; } else { h = 80; w = 80 * r; } }
  const shapes = {
    rect: <Rect width={80} height={60} fill={d.color || '#6366f1'} opacity={0.8} cornerRadius={4} offsetX={40} offsetY={30} />,
    circle: <Circle radius={30} fill={d.color || '#6366f1'} opacity={0.8} />,
    star: <Star numPoints={5} innerRadius={15} outerRadius={30} fill={d.color || '#6366f1'} opacity={0.8} />,
    arrow: <Arrow points={[-30, 0, 30, 0]} pointerLength={10} pointerWidth={10} stroke={d.color || '#6366f1'} strokeWidth={5} />,
    line: <Line points={[-40, 0, 40, 0]} stroke={d.color || '#6366f1'} strokeWidth={5} lineCap="round" />,
  };
  return (
    <Group id={d.id} x={d.x} y={d.y} rotation={d.rotation || 0} scaleX={d.scaleX || 1} scaleY={d.scaleY || 1} opacity={d.opacity ?? 1} ref={ref} draggable={!d.locked}
      onClick={e => { e.cancelBubble = true; onSel(e); }} onTap={e => { e.cancelBubble = true; onSel(e); }}
      onDblClick={() => !d.locked && onEdit?.(d)} onDblTap={() => !d.locked && onEdit?.(d)}
      onDragEnd={e => onChange({ ...d, x: e.target.x(), y: e.target.y() })}
      onTransformEnd={() => { const n = ref.current; onChange({ ...d, x: n.x(), y: n.y(), rotation: n.rotation(), scaleX: n.scaleX(), scaleY: n.scaleY() }); }}>
      {d.type === 'image' ? (<>
        {img ? <KonvaImage image={img} width={w} height={h} offsetX={w / 2} offsetY={h / 2} /> : <Rect width={40} height={40} fill="#f1f5f9" stroke="#94a3b8" offsetX={20} offsetY={20} cornerRadius={4} />}
        {d.label && <KonvaText text={d.label} fontSize={13} fill="#1e40af" fontStyle="bold" offsetX={(d.label.length * 6.5) / 2} offsetY={-h / 2 - 16} stroke="white" strokeWidth={2.5} listening={false} />}
      </>) : d.type === 'shape' ? (shapes[d.shapeType] || null) : (
        <KonvaText text={d.text} fontSize={d.fontSize || 24} fill={d.color || '#1e293b'} fontFamily="sans-serif" offsetX={((d.text?.length || 0) * 6)} offsetY={12} />
      )}
    </Group>
  );
}, (p, n) => p.d === n.d && p.sel === n.sel);

/* ═══════════════════════════════════════════
   メインアプリ
   ═══════════════════════════════════════════ */
export default function App() {
  const [els, setEls] = useState([]);
  const [hist, setHist] = useState([[]]);
  const [hIdx, setHIdx] = useState(0);
  const [bg, setBg] = useState(null);
  const [bgOp, setBgOp] = useState(0.4);
  const [selIds, setSelIds] = useState([]);
  const [selBox, setSelBox] = useState(null);
  const [clip, setClip] = useState([]);
  const [pid, setPid] = useState(uuidv4());
  const [pname, setPname] = useState('無題のプロジェクト');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [snap, setSnap] = useState(false);

  const [panel, setPanel] = useState(null);
  const [editMod, setEditMod] = useState(null);
  const [q, setQ] = useState('');
  const [openF, setOpenF] = useState({});
  const [counter, setCounter] = useState(false);
  const [manifest, setManifest] = useState(null);

  const { folders: assets, flat: allAssets } = useMemo(() => parseManifest(manifest), [manifest]);
  const stageRef = useRef(null);
  const trRef = useRef(null);
  const tRef = useRef(null);

  // 初期化
  useEffect(() => {
    fetch(`${SVG_BASE}/manifest.json`).then(r => r.json()).then(setManifest).catch(console.error);
    const urlId = new URLSearchParams(location.search).get('id');
    if (urlId) loadProj(urlId);
    if (!localStorage.getItem('olm-v')) { setTimeout(() => setPanel('help'), 800); localStorage.setItem('olm-v', '1'); }
  }, []);

  // ズーム
  useEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      const h = window.innerHeight - 120;
      const scaleW = (w < 768 ? w - 16 : w - 380) / A4_W;
      const scaleH = h / A4_H;
      setZoom(Math.min(scaleW, scaleH, 1));
    };
    calc(); window.addEventListener('resize', calc); return () => window.removeEventListener('resize', calc);
  }, []);

  // Transformer
  useEffect(() => {
    const tr = trRef.current, s = stageRef.current;
    if (!tr || !s) return;
    tr.nodes(selIds.map(id => s.findOne('#' + id)).filter(Boolean));
    tr.getLayer()?.batchDraw();
  }, [selIds, els]);

  // Toast
  const notify = useCallback((text, type = 'ok') => {
    clearTimeout(tRef.current);
    setToast({ text, type });
    tRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  // 履歴
  const pushH = useCallback((e) => {
    setHist(p => { const h = p.slice(0, hIdx + 1); h.push(structuredClone(e)); if (h.length > MAX_HIST) h.shift(); return h; });
    setHIdx(i => Math.min(i + 1, MAX_HIST - 1));
  }, [hIdx]);
  const undo = () => { if (hIdx > 0) { setHIdx(i => i - 1); setEls(hist[hIdx - 1]); } };
  const redo = () => { if (hIdx < hist.length - 1) { setHIdx(i => i + 1); setEls(hist[hIdx + 1]); } };

  // アセット
  const findA = (kws) => {
    if (!allAssets?.length) return null;
    for (const k of kws) { const m = allAssets.find(a => a.name === k); if (m) return m.src; }
    for (const k of kws) { const m = allAssets.find(a => a.name.includes(k)); if (m) return m.src; }
    return null;
  };

  // プリセット
  const preset = (type) => {
    const cx = A4_W / 2, cy = A4_H * 0.72, n = [];
    const chair = findA(['椅子A上', '椅子丸A上', '椅子パイプA上']) || '/svg/人間・譜面台・椅子/椅子A上.svg';
    const stand = findA(['譜面台A', '譜面台B', '譜面台C']) || '/svg/人間・譜面台・椅子/譜面台A.svg';
    const piano = findA(['グランドピアノ上', 'グランドピアノ横上']);
    const timp = findA(['ティンパニ上', 'ティンパニ横']);
    const bass = findA(['コントラバス上', 'コントラバス横']);

    const addP = (l, x, y, r = 0, ws = true, g = 42) => {
      n.push({ id: uuidv4(), type: 'image', src: chair, label: l, x, y, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false });
      if (ws) { const rd = r * Math.PI / 180; n.push({ id: uuidv4(), type: 'image', src: stand, label: '', x: x - g * Math.cos(rd), y: y - g * Math.sin(rd) * 0.7, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false }); }
    };
    const addS = (l, x, y, r, s) => { if (s) n.push({ id: uuidv4(), type: 'image', src: s, label: l, x, y, rotation: r, scaleX: 1, scaleY: 1, opacity: 1, locked: false }); };

    if (type === 'quartet') {
      [{ l: '1st Vn', a: 200 }, { l: '2nd Vn', a: 230 }, { l: 'Va', a: 310 }, { l: 'Vc', a: 340 }].forEach(c => { const rd = c.a * Math.PI / 180; addP(c.l, cx + 200 * Math.cos(rd), cy + 200 * Math.sin(rd) * 0.7, c.a + 90); });
    } else if (type === 'orchestra') {
      [{ n: '1st Vn', r: 280, s: 165, e: 225, c: 8 }, { n: '2nd Vn', r: 380, s: 165, e: 225, c: 6 }, { n: 'Va', r: 380, s: 315, e: 375, c: 6 }, { n: 'Vc', r: 280, s: 315, e: 375, c: 6 }, { n: 'Cb', r: 480, s: 300, e: 360, c: 4, sp: 1 }]
        .forEach(sec => { const step = (sec.e - sec.s) / (sec.c - 1); for (let i = 0; i < sec.c; i++) { const d = sec.s + step * i, rd = d * Math.PI / 180, x = cx + sec.r * Math.cos(rd), y = cy + sec.r * Math.sin(rd) * 0.7; if (sec.sp && bass) addS(`${sec.n}${i + 1}`, x, y, d + 90, bass); else addP(`${sec.n}${i + 1}`, x, y, d + 90, i % 2 === 0); } });
      [['Fl1', 'Fl2', 'Ob1', 'Ob2'], ['Cl1', 'Cl2', 'Fg1', 'Fg2']].forEach((row, ri) => row.forEach((inst, i) => addP(inst, cx - 120 + i * 80, cy - 160 - ri * 70)));
      for (let i = 0; i < 4; i++) addP(`Hr${i + 1}`, cx - 180 - i * 60, cy - 300, 15);
      for (let i = 0; i < 3; i++) addP(`Trp${i + 1}`, cx + 100 + i * 70, cy - 300, -15);
      for (let i = 0; i < 3; i++) addP(`Trb${i + 1}`, cx + 100 + i * 70, cy - 370, -15);
      addP('Tuba', cx + 320, cy - 370, -20);
      if (timp) addS('Timpani', cx - 250, cy - 380, 20, timp);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'rect', color: '#94a3b8', label: '指揮者', x: cx, y: cy + 100, rotation: 0, scaleX: 1.5, scaleY: 1.5, opacity: 1, locked: false });
    } else if (type === 'bigband') {
      [{ y: cy - 50, c: 5, n: 'Sax' }, { y: cy - 130, c: 4, n: 'Trb' }, { y: cy - 210, c: 4, n: 'Trp' }].forEach(r => { const sx = cx - (r.c - 1) * 50; for (let i = 0; i < r.c; i++) addP(`${r.n}${i + 1}`, sx + i * 100, r.y); });
      if (piano) addS('Piano', cx - 450, cy, -15, piano);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'circle', color: '#64748b', label: 'Drums', x: cx + 350, y: cy - 80, rotation: 0, scaleX: 2, scaleY: 2, opacity: 1, locked: false });
      addP('Bass', cx + 450, cy, -20, false); addP('Guitar', cx - 350, cy + 50, 20);
    } else if (type === 'chamber') {
      [{ l: 'Flute', x: -200 }, { l: 'Oboe', x: -100 }, { l: 'Clarinet', x: 0 }, { l: 'Horn', x: 100 }, { l: 'Bassoon', x: 200 }].forEach(p => addP(p.l, cx + p.x, cy - 100));
    } else if (type === 'choir') {
      ['Soprano', 'Alto', 'Tenor', 'Bass'].forEach((pt, ri) => { for (let i = 0; i < 6; i++) addP(`${pt}${i + 1}`, cx - 200 + i * 80, cy - 150 + ri * 55, 0, false); });
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'rect', color: '#94a3b8', label: '指揮者', x: cx, y: cy + 80, rotation: 0, scaleX: 1.5, scaleY: 1.5, opacity: 1, locked: false });
      if (piano) addS('Piano', cx - 400, cy - 50, -10, piano);
    } else if (type === 'jazz') {
      addP('Trumpet', cx - 200, cy - 80); addP('Sax', cx - 80, cy - 100);
      if (piano) addS('Piano', cx + 150, cy - 120, 0, piano);
      if (bass) addS('Bass', cx + 300, cy - 50, 0, bass); else addP('Bass', cx + 300, cy - 50, 0, false);
      n.push({ id: uuidv4(), type: 'shape', shapeType: 'circle', color: '#64748b', label: 'Drums', x: cx - 300, y: cy + 50, rotation: 0, scaleX: 2, scaleY: 2, opacity: 1, locked: false });
    } else if (type === 'brass') {
      [{ l: 'Trumpet 1', x: -150 }, { l: 'Trumpet 2', x: -50 }, { l: 'Horn', x: 50 }, { l: 'Trombone', x: 150 }, { l: 'Tuba', x: 250 }].forEach(p => addP(p.l, cx + p.x, cy - 100));
    }

    const u = [...els, ...n]; setEls(u); pushH(u); setPanel(null); notify(`${type}を配置しました`);
  };

  // 要素操作
  const upd = (a) => { if (snap) { a.x = Math.round(a.x / GRID) * GRID; a.y = Math.round(a.y / GRID) * GRID; } setEls(p => p.map(e => e.id === a.id ? a : e)); };
  const add = (e) => { const u = [...els, { ...e, id: uuidv4(), x: e.x ?? A4_W / 2, y: e.y ?? A4_H / 2 }]; setEls(u); pushH(u); };
  const del = () => { if (!selIds.length) return; const u = els.filter(e => !selIds.includes(e.id)); setEls(u); setSelIds([]); pushH(u); };
  const rot = (deg) => { const u = els.map(e => selIds.includes(e.id) ? { ...e, rotation: (e.rotation || 0) + deg } : e); setEls(u); pushH(u); };

  const align = (t) => {
    if (selIds.length < 2) return;
    const tg = els.filter(e => selIds.includes(e.id));
    let u = [...els];
    const ap = fn => { u = u.map(e => selIds.includes(e.id) ? fn(e) : e); };
    if (t === 'ch') { const v = tg.reduce((s, e) => s + e.x, 0) / tg.length; ap(e => ({ ...e, x: v })); }
    else if (t === 'cv') { const v = tg.reduce((s, e) => s + e.y, 0) / tg.length; ap(e => ({ ...e, y: v })); }
    else if (t === 'dx') { const s = [...tg].sort((a, b) => a.x - b.x); const sp = (s[s.length - 1].x - s[0].x) / (s.length - 1); s.forEach((el, i) => { u = u.map(e => e.id === el.id ? { ...e, x: s[0].x + sp * i } : e); }); }
    setEls(u); pushH(u);
  };

  // API
  const save = async (silent = false) => {
    if (!silent) setBusy(true);
    try {
      const r = await fetchT('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pid, name: pname, elements: els, bgImage: bg, bgOpacity: bgOp, timestamp: new Date().toISOString() }) }, 15000);
      if (r.ok) { if (!silent) notify(`保存しました ID: ${pid.slice(0, 8)}…`); history.replaceState({}, '', `?id=${pid}`); return true; }
      if (!silent) notify('保存失敗', 'err');
    } catch { if (!silent) notify('通信エラー', 'err'); }
    finally { if (!silent) setBusy(false); }
    return false;
  };

  const loadProj = async (id) => {
    if (!id) return; setBusy(true);
    try {
      const r = await fetchT(`/api/load?id=${id}`, {}, 10000);
      if (r.ok) { const d = await r.json(); setEls(d.elements || []); setBg(d.bgImage || null); setBgOp(d.bgOpacity ?? 0.4); setPname(d.name || '無題'); setPid(id); setHist([d.elements || []]); setHIdx(0); setPanel(null); notify('読み込みました'); }
      else notify('見つかりません', 'err');
    } catch { notify('読込エラー', 'err'); }
    finally { setBusy(false); }
  };

  const share = async () => { const ok = await save(true); if (ok) { await navigator.clipboard.writeText(`${location.origin}${location.pathname}?id=${pid}`); notify('共有リンクをコピーしました'); } else notify('保存失敗', 'err'); };

  const reset = () => { if (!confirm('すべてクリアしますか？')) return; setEls([]); setBg(null); setBgOp(0.4); setSelIds([]); setHist([[]]); setHIdx(0); notify('リセット完了'); };

  const importFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 15e6) { notify('15MB制限超過', 'err'); e.target.value = ''; return; }
    const isPdf = f.type === 'application/pdf' || f.name.endsWith('.pdf');
    const isImg = f.type.startsWith('image/') || /\.(jpe?g|png|gif|bmp|webp)$/i.test(f.name);
    if (!isPdf && !isImg) { notify('画像/PDFのみ', 'err'); e.target.value = ''; return; }
    setBusy(true);
    try { const u = isPdf ? await pdf2img(f) : await compressImg(f, 1800); setBg(u); setBgOp(0.4); notify('下絵を読み込みました'); }
    catch (err) { notify(`読込失敗: ${err.message}`, 'err'); }
    finally { setBusy(false); e.target.value = ''; }
  };

  const exportAs = async (type) => {
    await save(true); setPanel(null); setSelIds([]);
    setTimeout(() => {
      const s = stageRef.current;
      const du = s.toDataURL({ pixelRatio: 2, mimeType: type === 'JPG' ? 'image/jpeg' : 'image/png', quality: 1 });
      if (type === 'PPTX') {
        const p = new PptxGenJS(); const sl = p.addSlide(); sl.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 11.69, h: 8.27, fill: 'FFFFFF' }); sl.addText(pname, { x: 0.5, y: 0.2, fontSize: 18 });
        const px = 0.010416;
        els.forEach(el => { const w = (el.type === 'image' ? 50 : 100) * (el.scaleX || 1) * px, h = (el.type === 'image' ? 50 : 30) * (el.scaleY || 1) * px, x = el.x * px - w / 2, y = el.y * px - h / 2;
          if (el.type === 'image') { sl.addImage({ path: el.src, x, y, w, h, rotate: el.rotation || 0 }); if (el.label) sl.addText(el.label, { x, y: y + h, w, fontSize: 10, align: 'center', color: '0000FF' }); }
          else sl.addText(el.text || el.label || '', { x, y, w, h, fontSize: 12, rotate: el.rotation || 0 });
        });
        p.writeFile({ fileName: `${pname}.pptx` });
      } else if (type === 'PDF') { const d = new jsPDF('l', 'px', [A4_W, A4_H]); d.addImage(du, 'PNG', 0, 0, A4_W, A4_H); d.save(`${pname}.pdf`); }
      else if (type === 'JPG') { const a = document.createElement('a'); a.download = `${pname}.jpg`; a.href = du; a.click(); }
      else if (type === 'EXCEL') {
        const c = els.reduce((a, e) => { const k = e.label || e.text || 'アイテム'; a[k] = (a[k] || 0) + 1; return a; }, {});
        const ws = XLSX.utils.json_to_sheet(Object.entries(c).map(([k, v]) => ({ '品目': k, '数量': v }))); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'List'); XLSX.writeFile(wb, `${pname}_list.xlsx`);
      }
      notify(`${type}を出力しました`);
    }, 150);
  };

  // キャンバスイベント
  const onDown = e => { if (e.target === e.target.getStage()) { setSelIds([]); const p = e.target.getStage().getPointerPosition(); if (p) setSelBox({ x1: p.x, y1: p.y, x2: p.x, y2: p.y }); } };
  const onMove = e => { if (!selBox) return; const p = e.target.getStage().getPointerPosition(); if (p) setSelBox(b => ({ ...b, x2: p.x, y2: p.y })); };
  const onUp = () => { if (!selBox) return; const x1 = Math.min(selBox.x1, selBox.x2), x2 = Math.max(selBox.x1, selBox.x2), y1 = Math.min(selBox.y1, selBox.y2), y2 = Math.max(selBox.y1, selBox.y2); if (Math.abs(x2 - x1) > 5 && Math.abs(y2 - y1) > 5) setSelIds(els.filter(e => e.x >= x1 && e.x <= x2 && e.y >= y1 && e.y <= y2).map(e => e.id)); setSelBox(null); };

  // キーボード
  useEffect(() => {
    const h = e => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') del();
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'c') setClip(els.filter(el => selIds.includes(el.id)));
        if (e.key === 'v' && clip.length) { const n = clip.map(el => ({ ...el, id: uuidv4(), x: el.x + 20, y: el.y + 20 })); const u = [...els, ...n]; setEls(u); pushH(u); setSelIds(n.map(e => e.id)); }
        if (e.key === 'z') undo(); if (e.key === 'y') redo();
        if (e.key === 's') { e.preventDefault(); save(); }
      }
      if (selIds.length && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault(); const s = e.shiftKey ? 10 : 1;
        setEls(p => p.map(el => { if (!selIds.includes(el.id)) return el; const d = { ArrowUp: { y: el.y - s }, ArrowDown: { y: el.y + s }, ArrowLeft: { x: el.x - s }, ArrowRight: { x: el.x + s } }; return { ...el, ...d[e.key] }; }));
      }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [selIds, clip, els, hIdx]);

  const handleEdit = (el) => {
    setEditMod({ title: el.type === 'text' ? 'テキスト編集' : 'ラベル編集', value: el.type === 'text' ? el.text || '' : el.label || '', onSave: v => upd({ ...el, ...(el.type === 'text' ? { text: v } : { label: v }) }) });
  };

  const counts = useMemo(() => els.reduce((a, e) => { const k = e.label || e.text || 'アイテム'; a[k] = (a[k] || 0) + 1; return a; }, {}), [els]);

  const filteredA = useMemo(() => {
    if (!q) return assets;
    const lq = q.toLowerCase();
    return Object.entries(assets).reduce((a, [f, it]) => { const fi = it.filter(i => i.name.toLowerCase().includes(lq) || f.toLowerCase().includes(lq)); if (fi.length) a[f] = fi; return a; }, {});
  }, [assets, q]);

  /* ━━━ RENDER ━━━ */
  return (
    <div className="olm">
      {/* ── ヘッダー ── */}
      <header className="olm-hdr">
        <div className="hdr-l">
          <div className="logo" onClick={() => setPanel(null)}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="8" height="8" rx="2" fill="#6366f1"/><rect x="14" y="2" width="8" height="8" rx="2" fill="#a5b4fc"/><rect x="2" y="14" width="8" height="8" rx="2" fill="#a5b4fc"/><rect x="14" y="14" width="8" height="8" rx="2" fill="#6366f1"/></svg>
          </div>
          <input value={pname} onChange={e => setPname(e.target.value)} className="pname" placeholder="プロジェクト名" />
        </div>
        <div className="hdr-r">
          <button className="hbtn" onClick={undo} title="元に戻す">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13"/></svg>
          </button>
          <button className="hbtn" onClick={redo} title="やり直し">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 019-9 9 9 0 016 2.3L21 13"/></svg>
          </button>
          <button className="hbtn" onClick={share} title="共有">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </button>
          <button className="hbtn hbtn-save" onClick={() => save()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            <span>保存</span>
          </button>
        </div>
      </header>

      <div className="olm-body">
        {/* ── 左サイドバー ── */}
        <aside className="sb">
          <div className="sb-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="アセット検索..." />
            {q && <button onClick={() => setQ('')} className="sb-clear">✕</button>}
          </div>

          <div className="sb-tools">
            <button onClick={() => { const t = prompt('テキスト:'); if (t) add({ type: 'text', text: t }); }} title="文字追加">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>
            </button>
            <button onClick={() => add({ type: 'shape', shapeType: 'rect', color: '#64748b' })} title="四角形">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
            </button>
            <button onClick={() => add({ type: 'shape', shapeType: 'circle', color: '#64748b' })} title="丸">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg>
            </button>
            <button className={panel === 'presets' ? 'active' : ''} onClick={() => setPanel(panel === 'presets' ? null : 'presets')} title="プリセット">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            </button>
          </div>

          {panel === 'presets' && (
            <div className="sb-presets">
              <h4>プリセット配置</h4>
              {[['quartet', '🎻', '弦楽四重奏'], ['orchestra', '🎻', 'オーケストラ(2管)'], ['chamber', '🎵', '木管五重奏'], ['brass', '🎺', '金管五重奏'], ['bigband', '🎷', 'ビッグバンド'], ['jazz', '🎷', 'ジャズコンボ'], ['choir', '🎤', '合唱(4部混声)']].map(([t, i, l]) => (
                <button key={t} onClick={() => preset(t)} className="sb-preset-btn"><span>{i}</span> {l}</button>
              ))}
            </div>
          )}

          <div className="sb-assets">
            {Object.entries(filteredA).map(([folder, items]) => (
              <div key={folder} className="folder">
                <button className="folder-hd" onClick={() => setOpenF(p => ({ ...p, [folder]: !p[folder] }))}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ transform: openF[folder] ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}><polyline points="9 18 15 12 9 6"/></svg>
                  <span>{folder}</span>
                  <small>{items.length}</small>
                </button>
                {openF[folder] && (
                  <div className="folder-grid">
                    {items.map(it => (
                      <button key={it.name} className="svg-btn" onClick={() => add({ type: 'image', src: it.src, label: it.name })}>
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            下絵読込 (PDF/画像)
            <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={importFile} disabled={busy} />
          </label>
        </aside>

        {/* ── キャンバス ── */}
        <div className="canvas-wrap">
          <div className="canvas-frame" style={{ transform: `scale(${zoom})`, width: A4_W, height: A4_H }}>
            <Stage width={A4_W} height={A4_H} ref={stageRef} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp}>
              <Layer>
                <Rect x={0} y={0} width={A4_W} height={A4_H} fill="white" listening={false} />
                {bg && <BgLayer src={bg} opacity={bgOp} />}
                <GridLayer />
                {els.map(el => <El key={el.id} d={el} sel={selIds.includes(el.id)} onSel={() => setSelIds(p => p.includes(el.id) ? p : [el.id])} onChange={upd} onEdit={handleEdit} />)}
                {selBox && <Rect x={Math.min(selBox.x1, selBox.x2)} y={Math.min(selBox.y1, selBox.y2)} width={Math.abs(selBox.x2 - selBox.x1)} height={Math.abs(selBox.y2 - selBox.y1)} fill="rgba(99,102,241,.08)" stroke="#6366f1" strokeWidth={1} dash={[4, 4]} listening={false} />}
                <Transformer ref={trRef} boundBoxFunc={(o, n) => n.width < 5 ? o : n} />
              </Layer>
            </Stage>
          </div>

          {/* 背景スライダー */}
          {bg && (
            <div className="bg-ctrl">
              <span>背景 {Math.round(bgOp * 100)}%</span>
              <input type="range" min="0" max="100" value={bgOp * 100} onChange={e => setBgOp(e.target.value / 100)} />
              <button onClick={() => setBg(null)} title="背景削除">✕</button>
            </div>
          )}

          {/* 選択ツール */}
          {selIds.length > 0 && (
            <div className="sel-bar">
              <span className="sel-n">{selIds.length}個</span>
              <button onClick={() => rot(45)} title="回転">↻</button>
              <button onClick={() => align('ch')} title="水平中央">⇔</button>
              <button onClick={() => align('cv')} title="垂直中央">⇕</button>
              <button onClick={() => align('dx')} title="等間隔">|||</button>
              <button onClick={() => setEls(p => p.map(e => selIds.includes(e.id) ? { ...e, locked: !e.locked } : e))} title="ロック">🔒</button>
              <button className="sel-del" onClick={del} title="削除">🗑</button>
            </div>
          )}

          {/* ステータスバー */}
          <div className="stat">
            <button className={`stat-chip ${snap ? 'on' : ''}`} onClick={() => setSnap(!snap)}>⊞ スナップ</button>
            <span>{els.length} items</span>
            <button className="stat-chip" onClick={() => setCounter(!counter)}>📋 集計</button>
          </div>

          {/* 集計 */}
          {counter && (
            <div className="counter">
              <div className="counter-h"><span>備品集計</span><button onClick={() => setCounter(false)}>✕</button></div>
              {Object.entries(counts).map(([n, c]) => <div key={n} className="counter-r"><span>{n}</span><b>{c}</b></div>)}
              {!Object.keys(counts).length && <p className="counter-empty">アイテムなし</p>}
            </div>
          )}

          {/* D-pad (mobile) */}
          {selIds.length > 0 && (
            <div className="dpad">
              <button onTouchStart={e => { e.preventDefault(); setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, y: el.y - 10 } : el)); }}>▲</button>
              <div className="dpad-mid">
                <button onTouchStart={e => { e.preventDefault(); setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, x: el.x - 10 } : el)); }}>◀</button>
                <button className="dpad-c" onTouchStart={e => { e.preventDefault(); rot(45); }}>↻</button>
                <button onTouchStart={e => { e.preventDefault(); setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, x: el.x + 10 } : el)); }}>▶</button>
              </div>
              <button onTouchStart={e => { e.preventDefault(); setEls(p => p.map(el => selIds.includes(el.id) ? { ...el, y: el.y + 10 } : el)); }}>▼</button>
            </div>
          )}
        </div>

        {/* ── 右サイドバー ── */}
        <aside className="rsb">
          <button onClick={() => setPanel('load')} title="読込"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg></button>
          <button onClick={() => setPanel('export')} title="出力"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
          <div className="rsb-sep" />
          <button className="rsb-danger" onClick={reset} title="リセット"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg></button>
          <button onClick={() => setPanel('help')} title="ヘルプ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></button>
        </aside>
      </div>

      {/* ── モバイルナビ ── */}
      <nav className="mnav">
        <button className={panel === 'assets' ? 'on' : ''} onClick={() => setPanel(panel === 'assets' ? null : 'assets')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>追加</span>
        </button>
        <button className={panel === 'presets' ? 'on' : ''} onClick={() => setPanel(panel === 'presets' ? null : 'presets')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
          <span>配置</span>
        </button>
        <button className={panel === 'tools' ? 'on' : ''} onClick={() => setPanel(panel === 'tools' ? null : 'tools')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
          <span>ツール</span>
        </button>
        <button className={panel === 'export' ? 'on' : ''} onClick={() => setPanel(panel === 'export' ? null : 'export')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>出力</span>
        </button>
        <button className={selIds.length ? 'danger' : ''} onClick={del}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          <span>削除</span>
        </button>
      </nav>

      {/* ── モバイルパネル ── */}
      {panel && ['assets', 'presets', 'tools'].includes(panel) && (
        <div className="mpanel-bg" onClick={e => e.target === e.currentTarget && setPanel(null)}>
          <div className="mpanel">
            <div className="mpanel-hd">
              <div className="mpanel-bar" />
              <h3>{panel === 'assets' ? 'アイテム追加' : panel === 'presets' ? 'プリセット配置' : 'ツール'}</h3>
              <button onClick={() => setPanel(null)}>✕</button>
            </div>
            <div className="mpanel-bd">
              {panel === 'assets' && (<>
                <div className="m-search">
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder="検索..." />
                </div>
                <div className="m-tools-row">
                  <button onClick={() => { const t = prompt('テキスト:'); if (t) { add({ type: 'text', text: t }); setPanel(null); } }}>T 文字</button>
                  <button onClick={() => { add({ type: 'shape', shapeType: 'rect', color: '#64748b' }); setPanel(null); }}>□ 四角</button>
                  <button onClick={() => { add({ type: 'shape', shapeType: 'circle', color: '#64748b' }); setPanel(null); }}>○ 丸</button>
                </div>
                <label className="m-import">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  下絵読込
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={importFile} disabled={busy} />
                </label>
                {Object.entries(filteredA).map(([folder, items]) => (
                  <div key={folder} className="folder">
                    <button className="folder-hd" onClick={() => setOpenF(p => ({ ...p, [folder]: !p[folder] }))}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ transform: openF[folder] ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}><polyline points="9 18 15 12 9 6"/></svg>
                      <span>{folder}</span><small>{items.length}</small>
                    </button>
                    {openF[folder] && (
                      <div className="folder-grid m">
                        {items.map(it => (
                          <button key={it.name} className="svg-btn" onClick={() => { add({ type: 'image', src: it.src, label: it.name }); setPanel(null); }}>
                            <img src={it.src} alt={it.name} loading="lazy" />
                            <span>{it.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </>)}
              {panel === 'presets' && (
                <div className="m-presets">
                  {[['quartet', '🎻', '弦楽四重奏', '4人の弦楽器奏者'], ['orchestra', '🎻', 'オーケストラ(2管)', 'フルオーケストラ'], ['chamber', '🎵', '木管五重奏', '5人の木管楽器'], ['brass', '🎺', '金管五重奏', '5人の金管楽器'], ['bigband', '🎷', 'ビッグバンド', 'ジャズビッグバンド'], ['jazz', '🎷', 'ジャズコンボ', '5人のジャズ'], ['choir', '🎤', '合唱(4部混声)', '混声4部合唱']].map(([t, i, l, d]) => (
                    <button key={t} className="m-preset-card" onClick={() => preset(t)}>
                      <span className="m-pc-icon">{i}</span>
                      <div><strong>{l}</strong><small>{d}</small></div>
                    </button>
                  ))}
                </div>
              )}
              {panel === 'tools' && (
                <div className="m-tools">
                  <section><h4>ファイル</h4><div className="m-tg">
                    <button onClick={() => { save(); setPanel(null); }}>💾 保存</button>
                    <button onClick={() => setPanel('load')}>📂 読込</button>
                    <button onClick={share}>🔗 共有</button>
                    <button onClick={() => setCounter(!counter)}>📋 集計</button>
                  </div></section>
                  <section><h4>キャンバス</h4><div className="m-tg">
                    <button className={snap ? 'on' : ''} onClick={() => setSnap(!snap)}>🧲 スナップ</button>
                    <button onClick={undo}>↩️ 戻す</button>
                    <button onClick={redo}>↪️ やり直し</button>
                    <button className="danger" onClick={() => { reset(); setPanel(null); }}>🗑️ リセット</button>
                  </div></section>
                  <section><h4>ヘルプ</h4><button className="m-full-btn" onClick={() => setPanel('help')}>❓ 使い方ガイド</button></section>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── モーダル: エクスポート ── */}
      {panel === 'export' && (
        <div className="modal-bg" onClick={e => e.target === e.currentTarget && setPanel(null)}>
          <div className="modal">
            <h3>出力形式</h3>
            <div className="exp-grid">
              {[['PPTX', '📊', 'PowerPoint'], ['PDF', '📄', 'PDF'], ['JPG', '🖼️', 'JPEG'], ['EXCEL', '📋', 'Excel']].map(([t, i, l]) => (
                <button key={t} className="exp-card" onClick={() => exportAs(t)}><span>{i}</span><strong>{l}</strong></button>
              ))}
            </div>
            <button className="modal-cancel" onClick={() => setPanel(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {/* ── モーダル: 読込 ── */}
      {panel === 'load' && (
        <div className="modal-bg" onClick={e => e.target === e.currentTarget && setPanel(null)}>
          <div className="modal">
            <h3>プロジェクト読込</h3>
            <p className="modal-desc">保存時のIDを入力してください</p>
            <input id="lid" type="text" placeholder="プロジェクトID" className="modal-input" autoFocus onKeyDown={e => { if (e.key === 'Enter') { const id = e.target.value.trim(); if (id) loadProj(id); } }} />
            <button className="modal-ok" onClick={() => { const id = document.getElementById('lid')?.value?.trim(); if (id) loadProj(id); else notify('IDを入力', 'err'); }}>読み込む</button>
            <button className="modal-cancel" onClick={() => setPanel(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {/* ── モーダル: ヘルプ ── */}
      {panel === 'help' && (
        <div className="modal-bg" onClick={e => e.target === e.currentTarget && setPanel(null)}>
          <div className="modal modal-lg">
            <h3>🎵 使い方ガイド</h3>
            <div className="help">
              <section>
                <h4>基本操作</h4>
                <ul>
                  <li><b>追加:</b> サイドバー or ボトムの「追加」からアイテムをタップ</li>
                  <li><b>移動:</b> ドラッグ＆ドロップ（モバイルは方向パッド使用可）</li>
                  <li><b>編集:</b> ダブルタップでラベル編集</li>
                  <li><b>削除:</b> 選択後、Deleteキーまたは削除ボタン</li>
                  <li><b>範囲選択:</b> キャンバス上でドラッグ</li>
                </ul>
              </section>
              <section>
                <h4>ショートカット</h4>
                <div className="sc-grid">
                  <span><kbd>Ctrl+C</kbd> コピー</span><span><kbd>Ctrl+V</kbd> ペースト</span>
                  <span><kbd>Ctrl+Z</kbd> 戻す</span><span><kbd>Ctrl+Y</kbd> やり直し</span>
                  <span><kbd>Ctrl+S</kbd> 保存</span><span><kbd>Delete</kbd> 削除</span>
                  <span><kbd>矢印</kbd> 1px移動</span><span><kbd>Shift+矢印</kbd> 10px</span>
                </div>
              </section>
              <section>
                <h4>プリセット</h4>
                <p>「配置」メニューから典型的な楽器配置を自動生成。椅子と譜面台が正確に配置されます。</p>
              </section>
              <section>
                <h4>出力</h4>
                <p>PowerPoint / PDF / JPEG / Excel(備品リスト)の4形式に対応。</p>
              </section>
            </div>
            <button className="modal-ok" onClick={() => setPanel(null)}>OK</button>
          </div>
        </div>
      )}

      {/* ── 編集モーダル ── */}
      {editMod && (
        <div className="modal-bg" onClick={e => e.target === e.currentTarget && setEditMod(null)}>
          <div className="modal">
            <h3>{editMod.title}</h3>
            <input type="text" defaultValue={editMod.value} className="modal-input" autoFocus
              onKeyDown={e => { if (e.key === 'Enter') { editMod.onSave(e.target.value); setEditMod(null); } if (e.key === 'Escape') setEditMod(null); }}
              ref={el => el?.focus()} />
            <button className="modal-ok" onClick={e => { const inp = e.target.previousElementSibling; editMod.onSave(inp.value); setEditMod(null); }}>保存</button>
            <button className="modal-cancel" onClick={() => setEditMod(null)}>キャンセル</button>
          </div>
        </div>
      )}

      {/* ── トースト ── */}
      {toast && <div className={`toast ${toast.type}`}><span>{toast.text}</span><button onClick={() => setToast(null)}>✕</button></div>}

      {/* ── ローディング ── */}
      {busy && <div className="loading"><div className="spinner" /><span>処理中...</span></div>}
    </div>
  );
}
