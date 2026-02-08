import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Line, Rect } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Trash2, MoveUp, MoveDown, Layout, FolderOpen, 
  Download, FileText, Image as ImageIcon, Type, Search, 
  Copy, Check, Share2, Monitor, Grid, Upload, Users, X, 
  Plus, Layers, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, 
  MousePointer2, CheckSquare, Link, List, AlertTriangle,
  AlignStartVertical, AlignCenterHorizontal, RotateCw, Music
} from 'lucide-react';

// --- 1. SVG画像の自動読み込み ---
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
    flatList.push({ name: decodeURIComponent(fileName), folder: folderName, src });
  });
  return { structure, flatList };
};

// --- 2. 背景画像コンポーネント (修正版) ---
// useImageフックを直接使うと再レンダリングで不安定になることがあるため、安定化
const BackgroundImage = ({ src }) => {
  const [image] = useImage(src);
  if (!image) return null;
  // A4サイズ (1189x841) にフィットさせる、あるいはそのまま表示
  return <KonvaImage image={image} width={1189} height={841} opacity={0.4} listening={false} />;
};

// --- 3. アイテムコンポーネント ---
const StageElement = ({ data, isSelected, onSelect, onChange }) => {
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
    if (data.type === 'text') {
      const text = prompt("テキスト編集:", data.text);
      if (text !== null) onChange({ ...data, text });
    } else {
      // 画像にもラベルを追加/編集できる機能
      const currentLabel = data.label || "";
      const newLabel = prompt("ラベルを入力 (空欄で削除):", currentLabel);
      if (newLabel !== null) onChange({ ...data, label: newLabel });
    }
  };

  return (
    <Group
      id={data.id} x={data.x} y={data.y} rotation={data.rotation}
      scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
      ref={shapeRef} draggable 
      onClick={(e) => { e.cancelBubble = true; onSelect(e); }}
      onTap={(e) => { e.cancelBubble = true; onSelect(e); }}
      onDblClick={handleDblClick} onDblTap={handleDblClick}
      onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
      onTransformEnd={() => {
        const node = shapeRef.current;
        onChange({ 
          ...data, x: node.x(), y: node.y(), rotation: node.rotation(), scaleX: node.scaleX(), scaleY: node.scaleY()
        });
      }}
    >
      {data.type === 'image' ? (
        <>
          {img ? <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} /> 
               : <Rect width={40} height={40} fill="#f0f0f0" stroke="#ccc" offsetX={20} offsetY={20} />}
          {/* 楽器名ラベル (存在する場合) */}
          {data.label && (
            <KonvaText 
              text={data.label} fontSize={14} fill="blue" fontStyle="bold"
              offsetX={(data.label.length * 7) / 2} offsetY={-height/2 - 5}
              stroke="white" strokeWidth={0.5}
            />
          )}
        </>
      ) : (
        <KonvaText text={data.text} fontSize={20} fill="#333" fontFamily="sans-serif" offsetX={data.text.length*5} offsetY={10} />
      )}
    </Group>
  );
};

export default function App() {
  // --- State ---
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectionBox, setSelectionBox] = useState(null);
  
  const [currentId, setCurrentId] = useState(uuidv4());
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  const [errorMsg, setErrorMsg] = useState(null);
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false); // プリセットメニュー用
  
  const [projectsList, setProjectsList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [clipboard, setClipboard] = useState([]);

  const { structure: assets, flatList: allAssets } = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);
  const transformerRef = useRef(null);

  // --- 初期化 ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    if (urlId) loadFromServer(urlId);
    else fetchProjectList();
  }, []);

  // --- Transformer制御 ---
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      const nodes = selectedIds.map(id => stageRef.current.findOne('#' + id)).filter(n => n);
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [selectedIds, elements]);

  // --- 範囲選択 ---
  const handleStageMouseDown = (e) => {
    if (e.target !== e.target.getStage()) return;
    if (!multiSelectMode) setSelectedIds([]);
    const pos = e.target.getStage().getPointerPosition();
    setSelectionBox({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
  };

  const handleStageMouseMove = (e) => {
    if (!selectionBox) return;
    const pos = e.target.getStage().getPointerPosition();
    setSelectionBox({ ...selectionBox, x2: pos.x, y2: pos.y });
  };

  const handleStageMouseUp = () => {
    if (!selectionBox) return;
    const x = Math.min(selectionBox.x1, selectionBox.x2);
    const y = Math.min(selectionBox.y1, selectionBox.y2);
    const w = Math.abs(selectionBox.x2 - selectionBox.x1);
    const h = Math.abs(selectionBox.y2 - selectionBox.y1);

    if (w > 5 && h > 5) {
      const newSelected = elements.filter(el => 
        el.x >= x && el.x <= x + w && el.y >= y && el.y <= y + h
      ).map(el => el.id);
      
      if (multiSelectMode) {
        setSelectedIds(Array.from(new Set([...selectedIds, ...newSelected])));
      } else {
        setSelectedIds(newSelected);
      }
    }
    setSelectionBox(null);
  };

  const handleSelect = (id) => {
    if (multiSelectMode) {
      if (selectedIds.includes(id)) setSelectedIds(selectedIds.filter(sid => sid !== id));
      else setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  // --- 整列・回転 ---
  const alignSelected = (type) => {
    if (selectedIds.length < 2) return;
    const targets = elements.filter(el => selectedIds.includes(el.id));
    if (type === 'top') {
      const minY = Math.min(...targets.map(el => el.y));
      setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, y: minY } : el));
    } else if (type === 'distributeX') {
      const sorted = [...targets].sort((a, b) => a.x - b.x);
      const minX = sorted[0].x;
      const maxX = sorted[sorted.length - 1].x;
      const gap = (maxX - minX) / (sorted.length - 1);
      const newMap = new Map();
      sorted.forEach((el, i) => newMap.set(el.id, minX + gap * i));
      setElements(prev => prev.map(el => newMap.has(el.id) ? { ...el, x: newMap.get(el.id) } : el));
    }
  };

  const rotateSelected = () => {
    setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, rotation: (el.rotation || 0) + 45 } : el));
  };

  // --- ★スマートアセット検索 ---
  const findBestAsset = (keywords) => {
    // まずキーワードを含むものを全検索
    let candidates = allAssets.filter(asset => 
      keywords.some(k => asset.name.includes(k))
    );
    // "上" (Top view) を含むものを最優先
    const topView = candidates.find(c => c.name.includes('上'));
    if (topView) return topView.src;
    // なければ "A" を含むもの
    const typeA = candidates.find(c => c.name.includes('A'));
    if (typeA) return typeA.src;
    // なければ最初に見つかったもの
    return candidates.length > 0 ? candidates[0].src : null;
  };

  // --- ★プリセットロジック群 ---
  const addItemsByPreset = (type) => {
    const chairSrc = findBestAsset(['椅子A上', '椅子', 'chair']);
    const standSrc = findBestAsset(['譜面台A', '譜面台', 'stand']);
    
    // アイコンが見つからない場合のフォールバック（椅子は必須）
    if (!chairSrc && !confirm("椅子の画像が見つかりません。続行しますか？")) return;

    const centerX = 595, centerY = 650;
    const newEls = [];

    if (type === 'quartet') {
      // 弦楽四重奏
      const angles = [210, 240, 300, 330];
      const labels = ['1st Vn', '2nd Vn', 'Vla', 'Vc'];
      angles.forEach((deg, i) => {
        const rad = deg * (Math.PI / 180);
        newEls.push({ id: uuidv4(), type:'image', name:'椅子', label:labels[i], src:chairSrc, x:centerX+150*Math.cos(rad), y:centerY+150*Math.sin(rad), rotation:deg+90 });
        if(standSrc) newEls.push({ id: uuidv4(), type:'image', name:'譜面台', src:standSrc, x:centerX+100*Math.cos(rad), y:centerY+100*Math.sin(rad), rotation:deg+90 });
      });
    } 
    else if (type === 'orchestra') {
      // オーケストラ (簡易2管)
      // 弦5部
      const strings = [
        {name:'1st Vn', start:190, end:260, r:250, count:6},
        {name:'2nd Vn', start:190, end:260, r:330, count:5},
        {name:'Vla', start:280, end:350, r:330, count:4},
        {name:'Vc', start:280, end:350, r:250, count:4},
        {name:'Cb', start:290, end:340, r:420, count:3},
      ];
      strings.forEach(sec => {
        const step = (sec.end - sec.start) / (sec.count-1 || 1);
        for(let i=0; i<sec.count; i++) {
          const deg = sec.start + step*i;
          const rad = deg * (Math.PI / 180);
          newEls.push({ id: uuidv4(), type:'image', name:'椅子', label:sec.name, src:chairSrc, x:centerX+sec.r*Math.cos(rad), y:centerY+sec.r*Math.sin(rad), rotation:deg+90 });
        }
      });
      // 木管 (Fl/Ob, Cl/Fg)
      for(let i=0; i<4; i++) { // 1列目
        const x = centerX - 90 + i*60;
        newEls.push({ id:uuidv4(), type:'image', name:'椅子', label:'WW1', src:chairSrc, x:x, y:centerY-100, rotation:0 });
      }
      for(let i=0; i<4; i++) { // 2列目
        const x = centerX - 90 + i*60;
        newEls.push({ id:uuidv4(), type:'image', name:'椅子', label:'WW2', src:chairSrc, x:x, y:centerY-160, rotation:0 });
      }
    }
    else if (type === 'bigband') {
      // ビッグバンド (雛壇イメージ)
      const rows = [
        {name:'Sax', y:centerY-100, count:5},
        {name:'Trb', y:centerY-180, count:4},
        {name:'Trp', y:centerY-260, count:4},
      ];
      rows.forEach(row => {
        const startX = centerX - ((row.count-1)*40);
        for(let i=0; i<row.count; i++) {
          newEls.push({ id:uuidv4(), type:'image', name:'椅子', label:row.name, src:chairSrc, x:startX + i*80, y:row.y, rotation:0 });
          if(standSrc) newEls.push({ id:uuidv4(), type:'image', name:'譜面台', src:standSrc, x:startX + i*80, y:row.y+40, rotation:0 });
        }
      });
      // リズム隊 (Dr, Pf, Ba, Gt) - 左側と右側に
      const rhythm = ['Dr', 'Pf', 'Ba', 'Gt'];
      rhythm.forEach((inst, i) => {
        const isLeft = i < 2;
        const x = isLeft ? centerX - 300 - (i*80) : centerX + 300 + ((i-2)*80);
        newEls.push({ id:uuidv4(), type:'image', name:'椅子', label:inst, src:chairSrc, x:x, y:centerY-50, rotation: isLeft?90:-90 });
      });
    }

    setElements(prev => [...prev, ...newEls]);
    setShowPresetMenu(false);
    setShowMobileMenu(false);
  };

  // --- API連携 ---
  const fetchProjectList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjectsList(await res.json());
    } catch (e) {}
  };

  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    try {
      const res = await fetch('/api/save', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) { 
        alert(`保存完了！\nID: ${currentId}`); 
        const newUrl = `${window.location.pathname}?id=${currentId}`;
        window.history.pushState({ path: newUrl }, '', newUrl);
        fetchProjectList();
      } else alert("保存失敗");
    } catch(e) { alert("通信エラー"); }
  };

  const loadFromServer = async (targetId) => {
    if(!targetId) return;
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentId(data.id); setProjectName(data.name || "無題");
        setElements(data.elements || []); setBgImage(data.bgImage || null);
        setShowLoadModal(false);
        const newUrl = `${window.location.pathname}?id=${data.id}`;
        window.history.pushState({ path: newUrl }, '', newUrl);
      } else alert("見つかりません");
    } catch (e) { alert("エラー"); }
  };

  const handleShare = () => {
    const url = `${window.location.origin}${window.location.pathname}?id=${currentId}`;
    navigator.clipboard.writeText(url);
    alert(`共有リンクをコピーしました！\n${url}`);
  };

  const getItemCounts = () => {
    return elements.reduce((acc, el) => {
      const key = el.label ? `${el.name}(${el.label})` : (el.name || (el.type === 'text' ? 'テキスト' : '不明'));
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  };

  // --- エクスポート ---
  const handleExport = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${currentId}`;
    setSelectedIds([]); setSelectionBox(null);

    setTimeout(() => {
      const dataURL = stage.toDataURL({ pixelRatio: 3, mimeType: type==='JPG'?'image/jpeg':'image/png', quality: 1 });

      if (type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        const pxToInch = 0.010416;
        slide.addText(projectName, { x:0.2, y:0.2, fontSize:18 });
        slide.addShape(pptx.ShapeType.rect, { x:0, y:0, w:11.69, h:8.27, fill:'FFFFFF' });

        elements.forEach(el => {
           const scaleX = el.scaleX || 1; const scaleY = el.scaleY || 1;
           let baseW = el.type === 'text' ? 100 : 80; let baseH = el.type === 'text' ? 30 : 80;
           const finalW = baseW * scaleX * pxToInch; const finalH = baseH * scaleY * pxToInch;
           const finalX = (el.x * pxToInch) - (finalW/2); const finalY = (el.y * pxToInch) - (finalH/2);
           
           if(el.type === 'image') {
             slide.addImage({ path: el.src, x: finalX, y: finalY, w: finalW, h: finalH, rotate: el.rotation||0 });
             if(el.label) slide.addText(el.label, { x: finalX, y: finalY-0.2, fontSize:10, color:'0000FF' });
           }
           else slide.addText(el.text, { x: finalX, y: finalY, fontSize: 12, rotate:el.rotation||0, color:'000000' });
        });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      } else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [1189, 841]);
        doc.addImage(dataURL, 'PNG', 0, 0, 1189, 841);
        doc.save(`${fileName}.pdf`);
      } else if (type === 'JPG') {
        const link = document.createElement('a'); link.download = `${fileName}.jpg`; link.href = dataURL; link.click();
      } else if (type === 'EXCEL') {
        const counts = getItemCounts();
        const ws = XLSX.utils.json_to_sheet(Object.entries(counts).map(([k,v])=>({ "品目":k, "数量":v })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "List");
        XLSX.writeFile(wb, `${fileName}.xlsx`);
      }
      setShowExportModal(false);
    }, 100);
  };

  // --- PCショートカット ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) { setElements(prev => prev.filter(el => !selectedIds.includes(el.id))); setSelectedIds([]); }
      }
      const step = e.shiftKey ? 10 : 1;
      const move = (dx, dy) => setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
      if (e.key === 'ArrowUp') move(0, -step);
      if (e.key === 'ArrowDown') move(0, step);
      if (e.key === 'ArrowLeft') move(-step, 0);
      if (e.key === 'ArrowRight') move(step, 0);
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        const targets = elements.filter(el => selectedIds.includes(el.id));
        if (targets.length > 0) setClipboard(targets);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (clipboard.length > 0) {
          const newItems = clipboard.map(item => ({ ...item, id: uuidv4(), x: item.x + 20, y: item.y + 20 }));
          setElements(prev => [...prev, ...newItems]);
          setSelectedIds(newItems.map(i => i.id));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, elements, clipboard]);

  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if(file){ const r = new FileReader(); r.onload=()=>setBgImage(r.result); r.readAsDataURL(file); }
  };

  const moveZ = (dir) => {
    const targetId = selectedIds[selectedIds.length - 1]; if (!targetId) return;
    const idx = elements.findIndex(e => e.id === targetId); if (idx === -1) return;
    const newEls = [...elements];
    if (dir === 'up' && idx < newEls.length-1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    setElements(newEls);
  };

  const moveSelection = (dx, dy) => {
    setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
  };

  // --- アセットリストUI ---
  const AssetListContent = () => (
    <div className="space-y-4 pb-20 md:pb-0">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => {const t=prompt("テキスト:"); if(t) {setElements([...elements, {id:uuidv4(), type:'text', text:t, x:600, y:400}]); setShowMobileMenu(false);}}} 
          className="py-3 bg-indigo-50 text-indigo-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-100 transition">
          <Type size={16}/> 文字追加
        </button>
        <button onClick={() => setShowPresetMenu(!showPresetMenu)} className="py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-200 transition">
          <Music size={16}/> プリセット配置
        </button>
      </div>

      {showPresetMenu && (
        <div className="bg-slate-50 p-2 rounded-xl space-y-2 border">
          <button onClick={()=>addItemsByPreset('quartet')} className="w-full text-left p-2 text-xs font-bold hover:bg-white rounded">🎻 弦楽四重奏</button>
          <button onClick={()=>addItemsByPreset('orchestra')} className="w-full text-left p-2 text-xs font-bold hover:bg-white rounded">🎻 オーケストラ(2管)</button>
          <button onClick={()=>addItemsByPreset('bigband')} className="w-full text-left p-2 text-xs font-bold hover:bg-white rounded">🎷 ビッグバンド</button>
        </div>
      )}

      {Object.entries(assets).map(([folder, items]) => (
        <details key={folder} className="group" open={false}>
          <summary className="flex items-center justify-between cursor-pointer p-3 hover:bg-slate-50 rounded-lg font-bold text-xs text-slate-500 uppercase tracking-widest transition">
            <span className="flex items-center gap-2"><FolderOpen size={14}/> {folder}</span>
            <FolderOpen size={14} className="hidden group-open:block text-indigo-500"/>
          </summary>
          <div className="grid grid-cols-4 md:grid-cols-3 gap-2 pl-1 mt-1">
            {items.map(item => (
              <button key={item.name} 
                onClick={() => {setElements([...elements, { id:uuidv4(), type:'image', src:item.src, name:item.name, x:600, y:450, rotation:0 }]); setShowMobileMenu(false);}}
                className="aspect-square flex flex-col items-center justify-center bg-white border border-slate-100 rounded-xl p-1 shadow-sm hover:border-indigo-500 transition active:scale-95">
                <img src={item.src} className="w-full h-8 object-contain mb-1" />
                <span className="text-[8px] truncate w-full text-center text-slate-400">{item.name}</span>
              </button>
            ))}
          </div>
        </details>
      ))}
      <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-500 cursor-pointer">
        <Upload size={16}/> 舞台図(下絵)読込
        <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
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
        <header className="h-14 bg-white/90 backdrop-blur-md border-b px-4 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-lg font-bold bg-transparent outline-none w-24 md:w-48 placeholder-slate-300 truncate" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-full border border-slate-200 text-xs shrink-0 max-w-[150px] md:max-w-[200px]">
               <span className="font-mono text-slate-500 hidden md:inline">ID:</span>
               <input value={currentId} readOnly className="bg-transparent font-mono font-bold text-slate-800 w-full outline-none cursor-default truncate" />
             </div>
             <button onClick={handleShare} className="p-1.5 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 shrink-0" title="共有URLをコピー"><Link size={14}/></button>
          </div>
          <div className="flex items-center gap-1 md:gap-3 shrink-0">
             {selectedIds.length > 0 && (
               <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-lg mr-2 animate-in fade-in">
                 <button onClick={()=>alignSelected('top')} className="p-1.5 hover:bg-white rounded" title="上揃え"><AlignStartVertical size={16}/></button>
                 <button onClick={()=>alignSelected('distributeX')} className="p-1.5 hover:bg-white rounded" title="等間隔"><AlignCenterHorizontal size={16}/></button>
                 <button onClick={rotateSelected} className="p-1.5 hover:bg-white rounded" title="回転"><RotateCw size={16}/></button>
               </div>
             )}
             <button onClick={()=>setShowCounter(!showCounter)} className={`btn-secondary ${showCounter?'bg-slate-200':''}`} title="備品リスト"><List size={16}/></button>
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={16}/> <span className="hidden md:inline">読込</span></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={16}/> <span className="hidden md:inline">出力</span></button>
             <button onClick={saveToServer} className="btn-primary"><Save size={16}/> <span className="hidden md:inline">保存</span></button>
          </div>
        </header>

        {/* 備品カウンター (表示/非表示切り替え) */}
        {showCounter && (
          <div className="absolute top-16 right-4 z-40 bg-white/90 backdrop-blur shadow-xl border border-slate-200 rounded-xl p-4 w-64 max-h-[50vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-sm flex items-center gap-2 text-slate-600"><List size={14}/> 備品集計</h3>
              <button onClick={()=>setShowCounter(false)}><X size={14}/></button>
            </div>
            <div className="space-y-1">
              {Object.entries(getItemCounts()).map(([name, count]) => (
                <div key={name} className="flex justify-between text-xs border-b border-slate-100 pb-1 last:border-0">
                  <span className="truncate w-40">{name}</span>
                  <span className="font-bold bg-slate-100 px-2 rounded-full">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {errorMsg && <div className="bg-red-50 text-red-600 px-4 py-2 text-xs border-b border-red-100 flex items-center gap-2"><AlertTriangle size={14}/> {errorMsg}</div>}

        {/* キャンバス */}
        <div className="flex-1 bg-slate-200 overflow-auto flex justify-center items-center p-8 custom-scrollbar relative">
          {/* A4用紙エリア（影付き） */}
          <div className="bg-white shadow-2xl relative" style={{ width: 1189, height: 841 }}>
             <Stage 
               width={1189} height={841} ref={stageRef} 
               onMouseDown={handleStageMouseDown} onMouseMove={handleStageMouseMove} onMouseUp={handleStageMouseUp}
               onTouchStart={handleStageMouseDown} onTouchMove={handleStageMouseMove} onTouchEnd={handleStageMouseUp}
             >
               <Layer>
                 {/* 白背景 (JPEG色反転対策 & 出力範囲ガイド) */}
                 <Rect x={0} y={0} width={1189} height={841} fill="white" listening={false} shadowColor="black" shadowBlur={10} shadowOpacity={0.1}/>
                 
                 {/* 背景画像 & グリッド */}
                 {bgImage && <BackgroundImage src={bgImage} />}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 
                 {/* アイテム */}
                 {elements.map((el) => <StageElement key={el.id} data={el} isSelected={selectedIds.includes(el.id)} onSelect={()=>handleSelect(el.id)} onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))} />)}
                 
                 {/* 範囲選択ボックス */}
                 {selectionBox && (
                   <Rect 
                     x={Math.min(selectionBox.x1, selectionBox.x2)} y={Math.min(selectionBox.y1, selectionBox.y2)}
                     width={Math.abs(selectionBox.x2 - selectionBox.x1)} height={Math.abs(selectionBox.y2 - selectionBox.y1)}
                     fill="rgba(0, 161, 255, 0.2)" stroke="#00a1ff" listening={false}
                   />
                 )}
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>

          {/* モバイルD-pad */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50 animate-in zoom-in">
               <button onClick={()=>moveSelection(0, -10)} className="dpad-btn"><ArrowUp size={20}/></button>
               <div className="flex gap-2">
                 <button onClick={()=>moveSelection(-10, 0)} className="dpad-btn"><ArrowLeft size={20}/></button>
                 <button onClick={rotateSelected} className="dpad-btn bg-indigo-50 text-indigo-600"><RotateCw size={20}/></button>
                 <button onClick={()=>moveSelection(10, 0)} className="dpad-btn"><ArrowRight size={20}/></button>
               </div>
               <button onClick={()=>moveSelection(0, 10)} className="dpad-btn"><ArrowDown size={20}/></button>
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