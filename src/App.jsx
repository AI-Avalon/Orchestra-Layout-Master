import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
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
  MousePointer2, CheckSquare, Settings2, MoreHorizontal
} from 'lucide-react';

// --- 1. SVG画像の自動読み込み ---
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });
const parseSvgStructure = () => {
  const structure = {};
  Object.keys(svgModules).forEach((path) => {
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', '');
    const folderName = parts.pop();
    if (!structure[folderName]) structure[folderName] = [];
    structure[folderName].push({ name: decodeURIComponent(fileName), src: svgModules[path] });
  });
  return structure;
};

// --- 2. アイテムコンポーネント (画像 & テキスト) ---
const StageElement = ({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();

  // アスペクト比維持のリサイズ計算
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
    }
  };

  return (
    <Group
      id={data.id} x={data.x} y={data.y} rotation={data.rotation}
      scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
      ref={shapeRef} draggable onClick={onSelect} onTap={onSelect}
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
        img ? <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} /> 
            : <Rect width={40} height={40} fill="#f0f0f0" stroke="#ccc" offsetX={20} offsetY={20} />
      ) : (
        <KonvaText text={data.text} fontSize={20} fill="#333" fontFamily="sans-serif" offsetX={data.text.length*5} offsetY={10} />
      )}
    </Group>
  );
};

export default function App() {
  // --- State管理 ---
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  // UI状態
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false); // モバイル用アセットメニュー
  
  const [projectsList, setProjectsList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [clipboard, setClipboard] = useState([]);

  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);
  const transformerRef = useRef(null);

  // --- Transformer (選択枠) の制御 ---
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      const nodes = selectedIds.map(id => stageRef.current.findOne('#' + id)).filter(n => n);
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [selectedIds, elements]);

  // --- 選択ロジック (単一/複数) ---
  const handleSelect = (id) => {
    if (multiSelectMode) {
      if (selectedIds.includes(id)) setSelectedIds(selectedIds.filter(sid => sid !== id));
      else setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds([id]);
    }
  };
  const clearSelection = () => setSelectedIds([]);

  // --- 移動ロジック (十字キー用) ---
  const moveSelection = (dx, dy) => {
    setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
  };

  // --- API連携: リスト取得 ---
  const fetchProjectList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjectsList(await res.json());
    } catch (e) { console.error(e); }
  };
  useEffect(() => { fetchProjectList(); }, []);

  // --- 機能: 保存 ---
  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    try {
      const res = await fetch('/api/save', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) { alert(`保存完了！\nID: ${currentId}`); fetchProjectList(); }
      else alert("保存失敗");
    } catch(e) { alert("通信エラー"); }
  };

  // --- 機能: 読込 ---
  const loadFromServer = async (targetId) => {
    if(!targetId) return;
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentId(data.id); setProjectName(data.name || "無題");
        setElements(data.elements || []); setBgImage(data.bgImage || null);
        setShowLoadModal(false);
      } else alert("見つかりません");
    } catch (e) { alert("エラー"); }
  };

  // --- 機能: エクスポート (完全版) ---
  const handleExport = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${currentId}`;
    setSelectedIds([]); // キャプチャ用に選択解除
    
    setTimeout(() => {
      if (type === 'PPTX') {
        // PowerPoint (動かせる形式)
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        const pxToInch = 0.010416; // 96dpi
        slide.addText(projectName, { x:0.2, y:0.2, fontSize:18, bold:true, color:'363636' });
        
        elements.forEach(el => {
           const scaleX = el.scaleX || 1; const scaleY = el.scaleY || 1;
           let baseW = el.type === 'text' ? 100 : 80; let baseH = el.type === 'text' ? 30 : 80;
           const finalW = baseW * scaleX * pxToInch; const finalH = baseH * scaleY * pxToInch;
           const finalX = (el.x * pxToInch) - (finalW/2); const finalY = (el.y * pxToInch) - (finalH/2);
           
           if(el.type === 'image') slide.addImage({ path: el.src, x: finalX, y: finalY, w: finalW, h: finalH, rotate: el.rotation||0 });
           else slide.addText(el.text, { x: finalX, y: finalY, fontSize: 12, rotate:el.rotation||0, color:'000000' });
        });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      } else if (type === 'PDF') {
        const uri = stage.toDataURL({ pixelRatio: 2 });
        const doc = new jsPDF('l', 'px', [1189, 841]);
        doc.addImage(uri, 'PNG', 0, 0, 1189, 841);
        doc.save(`${fileName}.pdf`);
      } else if (type === 'JPG') {
        const link = document.createElement('a');
        link.download = `${fileName}.jpg`;
        link.href = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
        link.click();
      } else if (type === 'EXCEL') {
        const summary = elements.reduce((acc, el) => {
           const key = el.type === 'text' ? 'テキスト' : el.name || 'アイテム';
           acc[key] = (acc[key] || 0) + 1;
           return acc;
        }, {});
        const ws = XLSX.utils.json_to_sheet(Object.entries(summary).map(([k,v])=>({ "品目":k, "数量":v })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "List");
        XLSX.writeFile(wb, `${fileName}.xlsx`);
      }
      setShowExportModal(false);
    }, 100);
  };

  // --- 機能: プリセット (弦楽四重奏) ---
  const applyQuartet = () => {
    const newEls = [];
    const centerX = 600, centerY = 600;
    const angles = [210, 240, 300, 330]; 
    angles.forEach(deg => {
      const rad = deg * (Math.PI / 180);
      const rot = deg + 90;
      // 椅子 (存在しない場合はRectになる安全策)
      newEls.push({ id: uuidv4(), type: 'image', name: '椅子', src: '/src/assets/svg/人間・譜面台・椅子/椅子.svg', x: centerX + 150 * Math.cos(rad), y: centerY + 150 * Math.sin(rad), rotation: rot });
      // 譜面台
      newEls.push({ id: uuidv4(), type: 'image', name: '譜面台', src: '/src/assets/svg/人間・譜面台・椅子/譜面台.svg', x: centerX + 100 * Math.cos(rad), y: centerY + 100 * Math.sin(rad), rotation: rot });
    });
    setElements([...elements, ...newEls]);
    setShowMobileMenu(false);
  };

  // --- 機能: Z順序変更 ---
  const moveZ = (dir) => {
    const targetId = selectedIds[selectedIds.length - 1];
    if (!targetId) return;
    const idx = elements.findIndex(e => e.id === targetId);
    if (idx === -1) return;
    const newEls = [...elements];
    if (dir === 'up' && idx < newEls.length-1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    setElements(newEls);
  };

  // --- 機能: 背景読込 ---
  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if(file){
       const reader = new FileReader();
       reader.onload = () => setBgImage(reader.result);
       reader.readAsDataURL(file);
    }
  };

  // --- PCショートカット ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) { setElements(prev => prev.filter(el => !selectedIds.includes(el.id))); setSelectedIds([]); }
      }
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowUp') moveSelection(0, -step);
      if (e.key === 'ArrowDown') moveSelection(0, step);
      if (e.key === 'ArrowLeft') moveSelection(-step, 0);
      if (e.key === 'ArrowRight') moveSelection(step, 0);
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

  // --- UI部品: アセットリスト (PC/Mobile共通) ---
  const AssetListContent = () => (
    <div className="space-y-4 pb-20 md:pb-0">
      {/* ツールボタン */}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => {const t=prompt("テキスト:"); if(t) {setElements([...elements, {id:uuidv4(), type:'text', text:t, x:600, y:400}]); setShowMobileMenu(false);}}} 
          className="py-3 bg-indigo-50 text-indigo-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-100 transition">
          <Type size={16}/> 文字追加
        </button>
        <button onClick={applyQuartet} className="py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-200 transition">
          <Users size={16}/> 弦楽四重奏
        </button>
      </div>

      {/* SVGフォルダ一覧 */}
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
      
      {/* 背景読込 */}
      <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-500 cursor-pointer">
        <Upload size={16}/> 舞台図(下絵)読込
        <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
      </label>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden flex-col md:flex-row">
      
      {/* --- [PC用] 左サイドバー --- */}
      <aside className="hidden md:flex w-80 bg-white border-r border-slate-200 flex-col z-20 shadow-xl">
        <div className="p-5 border-b"><h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2"><Layout size={24}/> StagePro</h1></div>
        <div className="flex-1 overflow-y-auto p-3 custom-scrollbar"><AssetListContent /></div>
      </aside>

      {/* --- メインエリア --- */}
      <main className="flex-1 flex flex-col relative h-full">
        {/* ヘッダー */}
        <header className="h-14 bg-white/90 backdrop-blur-md border-b px-4 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-lg font-bold bg-transparent outline-none w-32 md:w-64 placeholder-slate-300 truncate" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-full border border-slate-200 text-xs" onClick={() => {navigator.clipboard.writeText(currentId); setCopied(true); setTimeout(()=>setCopied(false), 2000);}}>
               <span className="font-mono text-slate-500 hidden md:inline">ID:</span>
               <input value={currentId} onChange={(e)=>setCurrentId(e.target.value)} className="bg-transparent font-mono font-bold text-slate-800 w-16 md:w-24 outline-none" />
               {copied ? <Check size={12} className="text-green-500"/> : <Copy size={12} className="text-slate-400"/>}
             </div>
          </div>
          <div className="flex items-center gap-1 md:gap-3">
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={16}/> <span className="hidden md:inline">読込</span></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={16}/> <span className="hidden md:inline">出力</span></button>
             <button onClick={saveToServer} className="btn-primary"><Save size={16}/> <span className="hidden md:inline">保存</span></button>
          </div>
        </header>

        {/* キャンバスエリア */}
        <div className="flex-1 bg-slate-100 overflow-auto flex justify-center items-start pt-4 md:items-center md:pt-0 custom-scrollbar relative">
          <div className="bg-white shadow-2xl rounded-lg overflow-hidden border border-slate-200 relative shrink-0">
             <Stage width={1189} height={841} ref={stageRef} onMouseDown={e => { if(e.target===e.target.getStage()) clearSelection(); }} onTouchStart={e => { if(e.target===e.target.getStage()) clearSelection(); }}>
               <Layer>
                 {bgImage && <KonvaImage image={useImage(bgImage)[0]} width={1189} height={841} opacity={0.5}/>}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {elements.map((el) => <StageElement key={el.id} data={el} isSelected={selectedIds.includes(el.id)} onSelect={()=>handleSelect(el.id)} onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))} />)}
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>

          {/* [スマホ用] 移動コントローラー (D-pad) - 選択時のみ出現 */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50 animate-in zoom-in slide-in-from-bottom-4">
               <button onClick={()=>moveSelection(0, -10)} className="dpad-btn"><ArrowUp size={20}/></button>
               <div className="flex gap-2">
                 <button onClick={()=>moveSelection(-10, 0)} className="dpad-btn"><ArrowLeft size={20}/></button>
                 <button onClick={()=>moveSelection(10, 0)} className="dpad-btn"><ArrowRight size={20}/></button>
               </div>
               <button onClick={()=>moveSelection(0, 10)} className="dpad-btn"><ArrowDown size={20}/></button>
            </div>
          )}
        </div>
      </main>

      {/* --- [スマホ用] ボトムナビゲーション --- */}
      <div className="md:hidden h-16 bg-white border-t flex items-center justify-around px-2 z-50 pb-safe shadow-lg">
        <button onClick={() => setShowMobileMenu(true)} className="nav-btn text-indigo-600">
          <Plus size={24}/><span className="text-[10px] font-bold">追加</span>
        </button>
        <button onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) clearSelection();}} 
          className={`nav-btn transition ${multiSelectMode ? 'text-indigo-600 bg-indigo-50 rounded-xl' : 'text-slate-500'}`}>
          {multiSelectMode ? <CheckSquare size={24}/> : <MousePointer2 size={24}/>}
          <span className="text-[10px] font-bold">選択: {multiSelectMode?'ON':'OFF'}</span>
        </button>
        <button onClick={() => {if(selectedIds.length) moveZ('up');}} className={`nav-btn ${selectedIds.length ? 'text-slate-600':'text-slate-300'}`}>
          <Layers size={24}/><span className="text-[10px] font-bold">前面へ</span>
        </button>
        <button onClick={() => {if(selectedIds.length) {setElements(prev=>prev.filter(e=>!selectedIds.includes(e.id))); setSelectedIds([]);}}} className={`nav-btn ${selectedIds.length ? 'text-red-500':'text-slate-300'}`}>
          <Trash2 size={24}/><span className="text-[10px] font-bold">削除</span>
        </button>
      </div>

      {/* --- [スマホ用] アセットドロワー (下から出るメニュー) --- */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm md:hidden" onClick={(e) => e.target === e.currentTarget && setShowMobileMenu(false)}>
          <div className="bg-white rounded-t-3xl h-[60vh] flex flex-col animate-in slide-in-from-bottom duration-300 shadow-2xl">
            <div className="p-4 border-b flex justify-between items-center">
              <h2 className="font-bold text-lg text-slate-700 flex items-center gap-2"><Layout size={20}/> アイテム追加</h2>
              <button onClick={()=>setShowMobileMenu(false)} className="p-2 bg-slate-100 rounded-full hover:bg-slate-200"><X size={20}/></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
              <AssetListContent />
            </div>
          </div>
        </div>
      )}

      {/* --- モーダル (出力) --- */}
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

      {/* --- モーダル (読込) --- */}
      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-4"><h2 className="text-lg font-bold">読込</h2><button onClick={()=>setShowLoadModal(false)}><X size={20}/></button></div>
             <div className="max-h-48 overflow-y-auto mb-4 border rounded-xl bg-slate-50">
               {projectsList.map(p => <button key={p.name} onClick={()=>loadFromServer(p.name.replace('.json',''))} className="w-full text-left p-3 text-sm border-b bg-white truncate hover:bg-indigo-50">{p.name.replace('.json','')}</button>)}
               {projectsList.length===0 && <p className="p-4 text-center text-xs text-slate-400">履歴なし</p>}
             </div>
             <div className="flex gap-2">
               <input id="manualId" placeholder="IDを入力" className="flex-1 border p-2 rounded-lg text-sm outline-none focus:border-indigo-500"/>
               <button onClick={()=>loadFromServer(document.getElementById('manualId').value)} className="bg-slate-800 text-white px-4 rounded-lg text-sm font-bold">読込</button>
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