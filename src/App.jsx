import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Line, Rect, Circle, Arrow, Star } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import * as pdfjsLib from 'pdfjs-dist';
import { 
  Save, Trash2, MoveUp, MoveDown, Layout, FolderOpen, 
  Download, FileText, Image as ImageIcon, Type, Search, 
  Copy, Check, Share2, Monitor, Grid, Upload, Users, X, 
  Plus, Layers, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, 
  MousePointer2, CheckSquare, Link, List, AlertTriangle,
  AlignStartVertical, AlignCenterHorizontal, RotateCw, Music,
  Undo, Redo, ZoomIn, ZoomOut, Sun, Moon, Lock, Unlock, Minus,
  ChevronRight, ChevronLeft, Home, Wand2, FileType
} from 'lucide-react';

// PDFワーカーの設定 (CDN経由)
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * ============================================================================
 * 1. 定数・データ処理層
 * ============================================================================
 */
const A4_WIDTH = 1189;  
const A4_HEIGHT = 841;

// SVG画像の自動読み込み
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });

const parseSvgStructure = () => {
  const structure = {};
  const flatList = [];
  Object.keys(svgModules).forEach((path) => {
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', '');
    const folderName = parts.pop();
    const src = svgModules[path];
    if (!structure[folderName]) structure[folderName] = [];
    structure[folderName].push({ name: decodeURIComponent(fileName), src });
    flatList.push({ name: decodeURIComponent(fileName), folder: decodeURIComponent(folderName), src });
  });
  return { structure, flatList };
};

/**
 * ============================================================================
 * 2. 表示用コンポーネント (再レンダリング抑制)
 * ============================================================================
 */

const BackgroundLayer = React.memo(({ src, opacity }) => {
  const [image] = useImage(src);
  if (!src || !image) return null;
  return <KonvaImage image={image} width={A4_WIDTH} height={A4_HEIGHT} opacity={opacity} listening={false} />;
});

const StageElement = React.memo(({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();

  let width = 50, height = 50;
  if (data.type === 'image' && img) {
    const maxSize = 80;
    const ratio = img.width / img.height;
    if (ratio >= 1) { width = maxSize; height = maxSize / ratio; } 
    else { height = maxSize; width = maxSize * ratio; }
  }

  const handleDblClick = () => {
    if (data.locked) return;
    if (data.type === 'text') {
      const text = prompt("テキストを編集:", data.text);
      if (text !== null) onChange({ ...data, text });
    } else {
      const label = prompt("ラベルを入力 (空欄で削除):", data.label || "");
      if (label !== null) onChange({ ...data, label });
    }
  };

  // 図形レンダラー
  const renderShape = () => {
    const props = { 
      fill: data.color || '#6366f1', 
      opacity: data.opacity || 0.8, 
      width: 80, height: 80, 
      radius: 40,
      shadowBlur: isSelected ? 5 : 0 
    };
    switch(data.shapeType) {
      case 'rect': return <Rect {...props} width={80} height={60} cornerRadius={4} offsetX={40} offsetY={30} />;
      case 'circle': return <Circle {...props} />;
      case 'star': return <Star numPoints={5} innerRadius={20} outerRadius={40} fill={props.fill} opacity={props.opacity} />;
      case 'arrow': return <Arrow points={[-30,0, 30,0]} pointerLength={10} pointerWidth={10} stroke={props.fill} strokeWidth={5} />;
      case 'line': return <Line points={[-40,0, 40,0]} stroke={props.fill} strokeWidth={5} lineCap="round" />;
      default: return null;
    }
  };

  return (
    <Group
      id={data.id}
      x={data.x} y={data.y}
      rotation={data.rotation || 0}
      scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
      opacity={data.opacity || 1}
      ref={shapeRef}
      draggable={!data.locked}
      onClick={(e) => { e.cancelBubble = true; onSelect(e); }}
      onTap={(e) => { e.cancelBubble = true; onSelect(e); }}
      onDblClick={handleDblClick} onDblTap={handleDblClick}
      onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
      onTransformEnd={() => {
        const node = shapeRef.current;
        onChange({ 
          ...data, 
          x: node.x(), y: node.y(), 
          rotation: node.rotation(), 
          scaleX: node.scaleX(), scaleY: node.scaleY() 
        });
      }}
    >
      {data.type === 'image' ? (
        <>
          {img ? <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} /> 
               : <Rect width={40} height={40} fill="#e2e8f0" stroke="#94a3b8" offsetX={20} offsetY={20} cornerRadius={4}/>}
          {data.label && (
            <KonvaText 
              text={data.label} fontSize={14} fill="blue" fontStyle="bold"
              offsetX={(data.label.length * 7) / 2} offsetY={-height/2 - 15}
              stroke="white" strokeWidth={0.5} listening={false}
            />
          )}
        </>
      ) : data.type === 'shape' ? (
        renderShape()
      ) : (
        <KonvaText 
          text={data.text} fontSize={data.fontSize || 24} 
          fill={data.color || '#333'}
          fontFamily="sans-serif" offsetX={(data.text.length * 12) / 2} offsetY={12}
        />
      )}
      {data.locked && <Lock size={16} className="text-red-500" x={20} y={-20} />}
    </Group>
  );
}, (prev, next) => JSON.stringify(prev.data) === JSON.stringify(next.data) && prev.isSelected === next.isSelected);

/**
 * ============================================================================
 * 3. メインアプリケーション
 * ============================================================================
 */
export default function App() {
  // --- State ---
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [bgImage, setBgImage] = useState(null);
  const [bgOpacity, setBgOpacity] = useState(0.4);
  
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectionBox, setSelectionBox] = useState(null);
  const [clipboard, setClipboard] = useState([]);
  
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  
  const [projectsList, setProjectsList] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [isLoading, setIsLoading] = useState(false);
  
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [zoom, setZoom] = useState(1);

  const { structure: assets, flatList: allAssets } = useMemo(() => parseSvgStructure(), []);
  
  const stageRef = useRef(null);
  const transformerRef = useRef(null);

  // --- 履歴管理 ---
  const pushHistory = useCallback((newEls) => {
    const newHist = history.slice(0, historyIndex + 1);
    newHist.push(JSON.parse(JSON.stringify(newEls)));
    if (newHist.length > 20) newHist.shift();
    setHistory(newHist);
    setHistoryIndex(newHist.length - 1);
  }, [history, historyIndex]);

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(prev => prev - 1);
      setElements(history[historyIndex - 1]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(prev => prev + 1);
      setElements(history[historyIndex + 1]);
    }
  };

  // アイテム更新ラッパー
  const updateElement = (newAttr) => {
    setElements(prev => {
      const next = prev.map(el => el.id === newAttr.id ? newAttr : el);
      pushHistory(next);
      return next;
    });
  };

  // --- 初期化 ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    if (urlId) loadFromServer(urlId);
    else fetchProjectList();
  }, []);

  // --- Transformer同期 ---
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      const nodes = selectedIds.map(id => stageRef.current.findOne('#' + id)).filter(Boolean);
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [selectedIds, elements]);

  // --- スマートアセット検索 ---
  const findBestAsset = (keywords) => {
    let candidates = allAssets.filter(asset => 
      keywords.some(k => asset.name.includes(k) || asset.folder.includes(k))
    );
    const topView = candidates.find(c => c.name.includes('上') || c.name.includes('top'));
    if (topView) return topView.src;
    return candidates.length > 0 ? candidates[0].src : null;
  };

  // --- プリセット適用 ---
  const applyPreset = (type) => {
    const cx = A4_WIDTH / 2;
    const cy = A4_HEIGHT * 0.7;
    const newEls = [];

    const chairSrc = findBestAsset(['椅子', 'chair', 'seat']);
    const standSrc = findBestAsset(['譜面台', 'stand']);
    const pianoSrc = findBestAsset(['ピアノ', 'piano']);
    const timpSrc  = findBestAsset(['ティンパニ', 'timpani']);

    const add = (name, x, y, rot, src, label='') => {
      newEls.push({
        id: uuidv4(),
        type: src ? 'image' : 'shape',
        shapeType: 'rect',
        src: src,
        color: '#cbd5e1',
        text: src ? null : name,
        label: label || name,
        x, y, rotation: rot, scaleX:1, scaleY:1
      });
    };

    if (type === 'orchestra') {
      const strings = [
        {name:'1st Vn', r:250, s:160, e:230, c:6},
        {name:'2nd Vn', r:350, s:160, e:230, c:5},
        {name:'Va', r:350, s:310, e:380, c:4},
        {name:'Vc', r:250, s:310, e:380, c:4},
        {name:'Cb', r:450, s:300, e:360, c:3},
      ];
      strings.forEach(sec => {
        const step = (sec.e - sec.s) / (sec.c - 1 || 1);
        for(let i=0; i<sec.c; i++){
          const rad = (sec.s + step*i) * Math.PI/180;
          const rot = (sec.s + step*i) + 90;
          add('椅子', cx + sec.r*Math.cos(rad), cy + sec.r*Math.sin(rad)*0.7, rot, chairSrc, sec.name);
          if(standSrc) add('譜面台', cx + (sec.r-20)*Math.cos(rad), cy + (sec.r-20)*Math.sin(rad)*0.7, rot, standSrc);
        }
      });
      for(let i=0; i<4; i++) {
        add('椅子', cx-100+i*66, cy-150, 0, chairSrc, ['Fl','Fl','Ob','Ob'][i]);
        if(standSrc) add('譜面台', cx-100+i*66, cy-120, 0, standSrc);
      }
      for(let i=0; i<4; i++) {
        add('椅子', cx-100+i*66, cy-220, 0, chairSrc, ['Cl','Cl','Fg','Fg'][i]);
        if(standSrc) add('譜面台', cx-100+i*66, cy-190, 0, standSrc);
      }
      if(timpSrc) add('Timp', cx, cy-350, 0, timpSrc, 'Timp');
      add('Cond', cx, cy+80, 0, null, 'Conductor');
    }
    else if (type === 'brass') {
      const rows = [{r:200,c:8,n:'Cl/Fl'}, {r:300,c:10,n:'Sax/Trp'}, {r:400,c:12,n:'Trb/Euph'}];
      rows.forEach(r => {
        const step = (350-190)/(r.c-1);
        for(let i=0; i<r.c; i++){
          const rad = (190+step*i)*Math.PI/180;
          const rot = (190+step*i)+90;
          add('椅子', cx + r.r*Math.cos(rad), cy + r.r*Math.sin(rad)*0.6, rot, chairSrc, r.n);
        }
      });
    }
    else if (type === 'bigband') {
      const rows = [{y:cy-50,c:5,n:'Sax'}, {y:cy-120,c:4,n:'Trb'}, {y:cy-190,c:4,n:'Trp'}];
      rows.forEach(r => {
        const startX = cx - ((r.c-1)*40);
        for(let i=0; i<r.c; i++){
          add('椅子', startX+i*80, r.y, 0, chairSrc, r.n);
          if(standSrc) add('譜面台', startX+i*80, r.y+30, 0, standSrc);
        }
      });
      if(pianoSrc) add('Pf', cx-400, cy, 0, pianoSrc, 'Pf');
      add('Dr', cx+350, cy-50, 0, null, 'Drums');
    }

    setElements(prev => [...prev, ...newEls]);
    pushHistory([...elements, ...newEls]);
    setShowPresetMenu(false);
    setShowMobileMenu(false);
    setMsg({type:'success', text:`${type} プリセットを配置しました`});
  };

  // --- 操作ロジック ---
  const handleSelect = (id) => {
    if (multiSelectMode) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  const handleStageMouseDown = (e) => {
    if (e.target === e.target.getStage()) {
      if (!multiSelectMode) setSelectedIds([]);
      const pos = e.target.getStage().getPointerPosition();
      setSelectionBox({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
    }
  };

  const handleStageMouseMove = (e) => {
    if (selectionBox) {
      const pos = e.target.getStage().getPointerPosition();
      setSelectionBox({ ...selectionBox, x2: pos.x, y2: pos.y });
    }
  };

  const handleStageMouseUp = () => {
    if (selectionBox) {
      const x1 = Math.min(selectionBox.x1, selectionBox.x2);
      const x2 = Math.max(selectionBox.x1, selectionBox.x2);
      const y1 = Math.min(selectionBox.y1, selectionBox.y2);
      const y2 = Math.max(selectionBox.y1, selectionBox.y2);
      if (Math.abs(x2-x1)>5 && Math.abs(y2-y1)>5) {
        const found = elements.filter(el => el.x>=x1 && el.x<=x2 && el.y>=y1 && el.y<=y2).map(e=>e.id);
        setSelectedIds(multiSelectMode ? [...new Set([...selectedIds, ...found])] : found);
      }
      setSelectionBox(null);
    }
  };

  const alignElements = (type) => {
    if (selectedIds.length < 2) return;
    const targets = elements.filter(el => selectedIds.includes(el.id));
    let newEls = [...elements];
    if (type === 'top') {
      const val = Math.min(...targets.map(el => el.y));
      newEls = newEls.map(el => selectedIds.includes(el.id) ? { ...el, y: val } : el);
    } else if (type === 'distributeX') {
      const sorted = [...targets].sort((a,b) => a.x - b.x);
      const span = sorted[sorted.length-1].x - sorted[0].x;
      const step = span / (sorted.length - 1);
      sorted.forEach((el, i) => {
        newEls = newEls.map(e => e.id === el.id ? { ...e, x: sorted[0].x + step * i } : e);
      });
    }
    setElements(newEls);
    pushHistory(newEls);
  };

  const rotateSelected = (deg) => {
    const newEls = elements.map(el => selectedIds.includes(el.id) ? { ...el, rotation: (el.rotation||0)+deg } : el);
    setElements(newEls);
    pushHistory(newEls);
  };

  const toggleLock = () => {
    const newEls = elements.map(el => selectedIds.includes(el.id) ? { ...el, locked: !el.locked } : el);
    setElements(newEls);
  };

  // --- 保存・読込・共有 (自然なアクション統合) ---
  
  // 保存処理 (圧縮ロジック付き)
  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    setIsLoading(true);
    try {
      // メモリ対策: データサイズが大きすぎる場合は警告など
      const data = { id: currentId, name: projectName, elements, bgImage, bgOpacity, timestamp: new Date() };
      // ローカルストレージシミュレーション (本番はAPIコールへ)
      localStorage.setItem(`project_${currentId}`, JSON.stringify(data));
      
      const newUrl = `${window.location.pathname}?id=${currentId}`;
      window.history.pushState({}, '', newUrl);
      
      setMsg({type:'success', text:`保存完了`});
      fetchProjectList();
      return true; // 成功
    } catch(e) { 
      console.error(e);
      setMsg({type:'error', text:"保存失敗: データが大きすぎます"}); 
      return false; 
    } finally {
      setIsLoading(false);
    }
  };

  const loadFromServer = (id) => {
    const data = localStorage.getItem(`project_${id}`);
    if (data) {
      const p = JSON.parse(data);
      setElements(p.elements||[]); setBgImage(p.bgImage||null); setProjectName(p.name);
      setCurrentId(id); setShowLoadModal(false); setMsg({type:'success', text:"読み込み成功"});
    } else setMsg({type:'error', text:"見つかりません"});
  };

  const fetchProjectList = () => {
    const list = Object.keys(localStorage).filter(k=>k.startsWith('project_')).map(k=>JSON.parse(localStorage.getItem(k)));
    setProjectsList(list.sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp)));
  };

  // 共有: 保存してからURLコピー
  const handleShare = async () => {
    const saved = await saveToServer();
    if (saved) {
      const url = `${window.location.origin}${window.location.pathname}?id=${currentId}`;
      navigator.clipboard.writeText(url);
      setMsg({type:'success', text:"URLをコピーしました"});
    }
  };

  // --- ファイル読み込み (PDF対応 & 圧縮) ---
  const handleBgImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsLoading(true);
    try {
      if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        // 圧縮してセット
        setBgImage(canvas.toDataURL('image/jpeg', 0.7));
      } else {
        // 画像の場合もCanvas経由でリサイズ・圧縮してクラッシュ防止
        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxDim = 1500; // 最大サイズ制限
            let w = img.width; let h = img.height;
            if(w>maxDim || h>maxDim){
              const ratio = Math.min(maxDim/w, maxDim/h);
              w *= ratio; h *= ratio;
            }
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            setBgImage(canvas.toDataURL('image/jpeg', 0.7)); // 圧縮
          };
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      }
      setMsg({type:'success', text:"下絵を読み込みました"});
    } catch (err) {
      console.error(err);
      setMsg({type:'error', text:"読み込みに失敗しました"});
    } finally {
      setIsLoading(false);
    }
  };

  // --- エクスポート (自動保存付き) ---
  const handleExport = async (type) => {
    await saveToServer(); // まず保存
    setShowExportModal(false); setSelectedIds([]); setSelectionBox(null);

    setTimeout(() => {
      const dataURL = stageRef.current.toDataURL({ pixelRatio: 2, mimeType: type==='JPG'?'image/jpeg':'image/png', quality:1 });
      if(type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        slide.addShape(pptx.ShapeType.rect, {x:0,y:0,w:11.69,h:8.27,fill:'FFFFFF'});
        elements.forEach(el => {
          const pxToInch = 0.010416;
          const w = (el.type==='image'?50:100)*pxToInch; const h = (el.type==='image'?50:30)*pxToInch;
          const x = (el.x*pxToInch)-w/2; const y = (el.y*pxToInch)-h/2;
          if(el.type==='image') {
            slide.addImage({ path:el.src, x, y, w, h, rotate:el.rotation||0 });
            if(el.label) slide.addText(el.label, { x, y:y+h, fontSize:9, align:'center', color:'0000FF' });
          } else slide.addText(el.text, { x, y, fontSize:12, rotate:el.rotation||0 });
        });
        pptx.writeFile({ fileName: `${projectName}.pptx` });
      } else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [A4_WIDTH, A4_HEIGHT]);
        doc.addImage(dataURL, 'PNG', 0, 0, A4_WIDTH, A4_HEIGHT);
        doc.save(`${projectName}.pdf`);
      } else if (type === 'JPG') {
        const link = document.createElement('a'); link.download = `${projectName}.jpg`; link.href = dataURL; link.click();
      }
    }, 100);
  };

  // --- PCショートカット ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if(selectedIds.length){ setElements(p=>p.filter(el=>!selectedIds.includes(el.id))); setSelectedIds([]); }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') setClipboard(elements.filter(el=>selectedIds.includes(el.id)));
      if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipboard.length) {
        const newEls = clipboard.map(el=>({...el, id:uuidv4(), x:el.x+20, y:el.y+20}));
        setElements(p=>[...p, ...newEls]); setSelectedIds(newEls.map(e=>e.id));
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, clipboard, elements, historyIndex]);

  // --- アセットリスト ---
  const AssetListContent = () => (
    <div className="space-y-4 pb-20 md:pb-0">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={()=>{
          const t=prompt("テキスト:"); 
          if(t) setElements(p=>[...p, {id:uuidv4(), type:'text', text:t, x:A4_WIDTH/2, y:A4_HEIGHT/2}]);
        }} className="py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-700">
          <Type size={16}/> 文字追加
        </button>
        <button onClick={()=>setShowPresetMenu(!showPresetMenu)} className="py-3 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-200">
          <Music size={16}/> プリセット
        </button>
      </div>
      
      {showPresetMenu && (
        <div className="bg-slate-50 border rounded-xl p-2 space-y-1 animate-in slide-in-from-top-2">
          <button onClick={()=>applyPreset('orchestra')} className="w-full text-left p-2 hover:bg-white rounded text-xs">🎻 オーケストラ(2管)</button>
          <button onClick={()=>applyPreset('brass')} className="w-full text-left p-2 hover:bg-white rounded text-xs">🎺 吹奏楽</button>
          <button onClick={()=>applyPreset('bigband')} className="w-full text-left p-2 hover:bg-white rounded text-xs">🎷 ビッグバンド</button>
        </div>
      )}

      <button onClick={()=>{
        setElements(p=>[...p, {id:uuidv4(), type:'shape', shapeType:'rect', x:A4_WIDTH/2, y:A4_HEIGHT/2, color:'#64748b'}]);
        setShowMobileMenu(false);
      }} className="w-full py-2 bg-slate-100 rounded text-xs font-bold text-slate-600 hover:bg-slate-200">⬜ 四角形を追加</button>

      {Object.entries(assets).map(([folder, items]) => (
        <details key={folder} className="group">
          <summary className="flex items-center justify-between cursor-pointer p-2 hover:bg-slate-50 rounded-lg font-bold text-xs text-slate-500 uppercase">
            <span className="flex items-center gap-2"><FolderOpen size={14}/> {folder}</span>
          </summary>
          <div className="grid grid-cols-4 md:grid-cols-3 gap-2 pl-2 mt-1">
            {items.map(item => (
              <button key={item.name} onClick={()=>{
                setElements(p=>[...p, {id:uuidv4(), type:'image', src:item.src, label:item.name, x:A4_WIDTH/2, y:A4_HEIGHT/2, rotation:0}]);
                setShowMobileMenu(false);
              }} className="aspect-square bg-white border rounded flex flex-col items-center justify-center p-1 hover:border-indigo-500 shadow-sm transition active:scale-95">
                <img src={item.src} className="w-full h-8 object-contain mb-1"/>
                <span className="text-[8px] truncate w-full text-center text-slate-400">{item.name}</span>
              </button>
            ))}
          </div>
        </details>
      ))}
      <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-500 cursor-pointer hover:bg-indigo-50 transition">
        {isLoading ? <RefreshCw className="animate-spin" size={16}/> : <Upload size={16}/>} 下絵(PDF/画像)読込
        <input type="file" accept="image/*,application/pdf" className="hidden" onChange={handleBgImport} disabled={isLoading}/>
      </label>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden flex-col md:flex-row">
      
      {/* PCサイドバー */}
      <aside className="hidden md:flex w-80 bg-white border-r border-slate-200 flex-col z-20 shadow-xl">
        <div className="p-5 border-b"><h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2"><Layout size={24}/> StagePro</h1></div>
        <div className="flex-1 overflow-y-auto p-3 custom-scrollbar"><AssetListContent /></div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative h-full">
        <header className="h-16 bg-white border-b px-4 flex items-center justify-between z-10 shrink-0 shadow-sm">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-lg font-bold bg-transparent outline-none w-24 md:w-48 placeholder-slate-300 truncate" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-1 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 text-xs shrink-0 min-w-[140px]">
               <span className="font-mono text-slate-500">ID:</span>
               <input value={currentId} readOnly className="bg-transparent font-mono font-bold text-slate-800 w-full outline-none cursor-default truncate" />
             </div>
             <button onClick={handleShare} className="p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 shrink-0" title="保存して共有"><Link size={16}/></button>
          </div>
          <div className="flex items-center gap-1 md:gap-3 shrink-0">
             {selectedIds.length > 0 && (
               <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-lg mr-2 animate-in fade-in">
                 <button onClick={()=>alignElements('top')} className="p-1.5 hover:bg-white rounded" title="上揃え"><AlignStartVertical size={18}/></button>
                 <button onClick={()=>alignElements('distributeX')} className="p-1.5 hover:bg-white rounded" title="等間隔"><AlignHorizontalDistributeCenter size={18}/></button>
                 <button onClick={()=>rotateSelected(45)} className="p-1.5 hover:bg-white rounded" title="回転"><RotateCw size={18}/></button>
                 <button onClick={toggleLock} className="p-1.5 hover:bg-white rounded text-red-500" title="ロック"><Lock size={18}/></button>
               </div>
             )}
             <button onClick={()=>setShowCounter(!showCounter)} className={`btn-secondary ${showCounter?'bg-slate-200':''}`} title="備品リスト"><List size={18}/></button>
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={18}/> <span className="hidden md:inline">読込</span></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={18}/> <span className="hidden md:inline">出力</span></button>
             <button onClick={()=>saveToServer()} className="btn-primary"><Save size={18}/> <span className="hidden md:inline">保存</span></button>
          </div>
        </header>

        {/* トースト通知 */}
        {msg.text && (
          <div className={`fixed top-20 left-1/2 -translate-x-1/2 px-6 py-2 rounded-full shadow-xl z-50 font-bold text-sm flex items-center gap-2 animate-in slide-in-from-top-4 ${msg.type==='error'?'bg-red-500 text-white':'bg-slate-800 text-white'}`}>
            {msg.type==='error' ? <AlertTriangle size={16}/> : <Check size={16}/>} {msg.text}
            <button onClick={()=>setMsg({type:'',text:''})}><X size={14} className="opacity-50 hover:opacity-100"/></button>
          </div>
        )}

        {/* 備品カウンター */}
        {showCounter && (
          <div className="absolute top-20 right-4 z-40 bg-white/90 backdrop-blur shadow-xl border border-slate-200 rounded-xl p-4 w-64 max-h-[50vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-2 border-b pb-1">
              <h3 className="font-bold text-sm text-slate-600">備品集計</h3><button onClick={()=>setShowCounter(false)}><X size={14}/></button>
            </div>
            {Object.entries(elements.reduce((acc, el) => {
              const key = el.label || el.name || (el.type === 'text' ? 'テキスト' : 'アイテム');
              acc[key] = (acc[key] || 0) + 1;
              return acc;
            }, {})).map(([name, count]) => (
              <div key={name} className="flex justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                <span className="truncate w-40">{name}</span><span className="font-bold bg-slate-100 px-2 rounded-full">{count}</span>
              </div>
            ))}
          </div>
        )}

        {/* キャンバス */}
        <div className="flex-1 bg-slate-200 overflow-auto flex justify-center items-center p-8 custom-scrollbar relative">
          <div className="bg-white shadow-2xl relative" style={{ width: A4_WIDTH, height: A4_HEIGHT }}>
             <Stage 
               width={A4_WIDTH} height={A4_HEIGHT} ref={stageRef} 
               onMouseDown={handleStageMouseDown} onMouseMove={handleStageMouseMove} onMouseUp={handleStageMouseUp}
               onTouchStart={handleStageMouseDown} onTouchMove={handleStageMouseMove} onTouchEnd={handleStageMouseUp}
             >
               <Layer>
                 <Rect x={0} y={0} width={A4_WIDTH} height={A4_HEIGHT} fill="white" listening={false} shadowColor="black" shadowBlur={20} shadowOpacity={0.1}/>
                 {bgImage && <BackgroundLayer src={bgImage} opacity={bgOpacity}/>}
                 {/* グリッド */}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,A4_HEIGHT]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                 
                 {elements.map((el) => (
                   <StageElement 
                     key={el.id} data={el} 
                     isSelected={selectedIds.includes(el.id)} 
                     onSelect={()=>handleSelect(el.id)} 
                     onChange={updateElement}
                   />
                 ))}
                 
                 {selectionBox && <Rect x={Math.min(selectionBox.x1, selectionBox.x2)} y={Math.min(selectionBox.y1, selectionBox.y2)} width={Math.abs(selectionBox.x2-selectionBox.x1)} height={Math.abs(selectionBox.y2-selectionBox.y1)} fill="rgba(79, 70, 229, 0.1)" stroke="#4f46e5" listening={false}/>}
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>

          {/* モバイルD-pad */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50 animate-in zoom-in md:hidden">
               <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,y:e.y-10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowUp size={20}/></button>
               <div className="flex gap-2">
                 <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,x:e.x-10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowLeft size={20}/></button>
                 <button onClick={()=>rotateSelected(45)} className="p-3 bg-indigo-50 text-indigo-600 rounded-full"><RotateCw size={20}/></button>
                 <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,x:e.x+10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowRight size={20}/></button>
               </div>
               <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,y:e.y+10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowDown size={20}/></button>
            </div>
          )}
        </div>
      </main>

      {/* スマホボトムナビ */}
      <div className="md:hidden h-16 bg-white border-t flex items-center justify-around px-2 z-50 pb-safe shadow-lg">
        <button onClick={() => setShowMobileMenu(true)} className="nav-btn text-indigo-600"><Plus size={24}/><span className="text-[10px] font-bold">追加</span></button>
        <button onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) {setSelectedIds([]);}}} className={`nav-btn ${multiSelectMode ? 'text-indigo-600 bg-indigo-50 rounded-xl' : 'text-slate-500'}`}>{multiSelectMode ? <CheckSquare size={24}/> : <MousePointer2 size={24}/>}<span className="text-[10px] font-bold">選択</span></button>
        <button onClick={() => {if(selectedIds.length) moveZ('up');}} className={`nav-btn ${selectedIds.length ? 'text-slate-600':'text-slate-300'}`}><Layers size={24}/><span className="text-[10px] font-bold">前面</span></button>
        <button onClick={() => {if(selectedIds.length) {setElements(prev=>prev.filter(e=>!selectedIds.includes(e.id))); setSelectedIds([]);}}} className={`nav-btn ${selectedIds.length ? 'text-red-500':'text-slate-300'}`}><Trash2 size={24}/><span className="text-[10px] font-bold">削除</span></button>
      </div>

      {/* モバイルメニュー */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm md:hidden" onClick={(e) => e.target === e.currentTarget && setShowMobileMenu(false)}>
          <div className="bg-white rounded-t-3xl h-[60vh] flex flex-col animate-in slide-in-from-bottom">
            <div className="p-4 border-b flex justify-between items-center"><h2 className="font-bold text-lg text-slate-700">アイテム追加</h2><button onClick={()=>setShowMobileMenu(false)} className="p-2 bg-slate-100 rounded-full"><X size={20}/></button></div>
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar"><AssetListContent /></div>
          </div>
        </div>
      )}

      {/* 出力モーダル */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Share2 className="text-indigo-600"/> 出力形式</h2>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={()=>handleExport('PPTX')} className="export-card"><Monitor size={24} className="text-orange-500 mb-2"/><span className="font-bold text-sm">PowerPoint</span></button>
              <button onClick={()=>handleExport('PDF')} className="export-card"><FileText size={24} className="text-red-500 mb-2"/><span className="font-bold text-sm">PDF</span></button>
              <button onClick={()=>handleExport('JPG')} className="export-card"><ImageIcon size={24} className="text-blue-500 mb-2"/><span className="font-bold text-sm">JPEG</span></button>
              <button onClick={()=>handleExport('EXCEL')} className="export-card"><Grid size={24} className="text-green-500 mb-2"/><span className="font-bold text-sm">Excel</span></button>
            </div>
            <button onClick={()=>setShowExportModal(false)} className="mt-4 w-full py-3 bg-slate-100 font-bold rounded-xl text-slate-500">キャンセル</button>
          </div>
        </div>
      )}

      {/* 読込モーダル */}
      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-4"><h2 className="text-lg font-bold">読込</h2><button onClick={()=>setShowLoadModal(false)}><X size={20}/></button></div>
             <div className="max-h-48 overflow-y-auto mb-4 border rounded-xl bg-slate-50">
               {projectsList.map(p => <button key={p.name} onClick={()=>loadFromServer(p.name.replace('.json',''))} className="w-full text-left p-3 text-sm border-b bg-white truncate hover:bg-indigo-50">{p.name.replace('.json','')}</button>)}
               {projectsList.length===0 && <p className="p-4 text-center text-xs text-slate-400">履歴なし</p>}
             </div>
             <div className="flex gap-2">
               <input id="manualId" placeholder="IDを入力" className="flex-1 border p-2 rounded-lg text-sm"/><button onClick={()=>loadFromServer(document.getElementById('manualId').value)} className="bg-slate-800 text-white px-4 rounded-lg text-sm font-bold">読込</button>
             </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-primary { @apply bg-slate-900 text-white px-3 py-2 rounded-full font-bold shadow hover:bg-slate-800 transition flex items-center gap-1 text-xs md:text-sm active:scale-95; }
        .btn-secondary { @apply bg-white text-slate-600 border border-slate-200 px-3 py-2 rounded-full font-bold shadow-sm hover:bg-slate-50 transition flex items-center gap-1 text-xs md:text-sm active:scale-95; }
        .export-card { @apply flex flex-col items-center justify-center p-4 border border-slate-200 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 transition active:scale-95 bg-white; }
        .nav-btn { @apply flex flex-col items-center justify-center w-full h-full active:scale-90 transition; }
        .dpad-btn { @apply p-3 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200 shadow-sm transition border border-slate-200; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
      `}</style>
    </div>
  );
}