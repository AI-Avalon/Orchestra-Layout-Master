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
  MousePointer2, CheckSquare, ArrowUp, ArrowDown, ArrowLeft, ArrowRight
} from 'lucide-react';

// --- SVG自動読み込み ---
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

// --- アイテムコンポーネント ---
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

  // テキスト編集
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
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  
  // 複数選択用State (IDの配列)
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false); // 複数選択モードフラグ

  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [projectsList, setProjectsList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [manualIdInput, setManualIdInput] = useState("");
  const [clipboard, setClipboard] = useState([]); // クリップボードも配列対応

  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);
  const transformerRef = useRef(null);

  // --- Transformerの制御 (複数選択対応) ---
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      const nodes = selectedIds.map(id => stageRef.current.findOne('#' + id)).filter(n => n);
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [selectedIds, elements]);

  // --- 選択ロジック ---
  const handleSelect = (id) => {
    if (multiSelectMode) {
      // 複数選択モード: 既に選ばれていれば解除、なければ追加
      if (selectedIds.includes(id)) {
        setSelectedIds(selectedIds.filter(sid => sid !== id));
      } else {
        setSelectedIds([...selectedIds, id]);
      }
    } else {
      // 通常モード: 単一選択 (他は解除)
      setSelectedIds([id]);
    }
  };

  const clearSelection = () => setSelectedIds([]);

  // --- 画面上コントローラー (移動) ---
  const moveSelection = (dx, dy) => {
    setElements(prev => prev.map(el => {
      if (selectedIds.includes(el.id)) {
        return { ...el, x: el.x + dx, y: el.y + dy };
      }
      return el;
    }));
  };

  // --- API連携: リスト取得 ---
  const fetchProjectList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjectsList(await res.json());
    } catch (e) {}
  };
  useEffect(() => { fetchProjectList(); }, []);

  // --- 保存 ---
  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) { alert("保存しました！"); fetchProjectList(); }
      else alert("保存失敗");
    } catch(e) { alert("通信エラー"); }
  };

  // --- 読み込み ---
  const loadFromServer = async (targetId) => {
    if(!targetId) return;
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentId(data.id);
        setProjectName(data.name || "無題");
        setElements(data.elements || []);
        setBgImage(data.bgImage || null);
        setShowLoadModal(false);
      } else alert("見つかりません");
    } catch (e) { alert("エラー"); }
  };

  // --- PowerPoint出力 ---
  const exportPPTX = () => {
    const pptx = new PptxGenJS();
    const slide = pptx.addSlide();
    const pxToInch = 0.010416;

    slide.addText(projectName, { x:0.2, y:0.2, fontSize:18, bold:true, color:'363636' });

    elements.forEach(el => {
      const scaleX = el.scaleX || 1;
      const scaleY = el.scaleY || 1;
      let baseW = el.type === 'text' ? 100 : 80;
      let baseH = el.type === 'text' ? 30 : 80;
      const finalW = baseW * scaleX * pxToInch;
      const finalH = baseH * scaleY * pxToInch;
      const finalX = (el.x * pxToInch) - (finalW / 2);
      const finalY = (el.y * pxToInch) - (finalH / 2);

      if (el.type === 'image') {
        slide.addImage({ path: el.src, x: finalX, y: finalY, w: finalW, h: finalH, rotate: el.rotation||0 });
      } else {
        slide.addText(el.text, { x: finalX, y: finalY, fontSize: 12, rotate:el.rotation||0, color:'000000' });
      }
    });
    pptx.writeFile({ fileName: `${projectName}.pptx` });
    setShowExportModal(false);
  };

  // --- その他エクスポート ---
  const exportSimple = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${currentId.slice(0,6)}`;
    setSelectedIds([]); // 枠を消す
    setTimeout(() => {
        if(type === 'PDF') {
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

  // --- 自動配置: 弦楽四重奏 (椅子4 + 譜面台4) ---
  const applyQuartet = () => {
    const newEls = [];
    const centerX = 600, centerY = 600;
    const radiusChair = 150;
    const radiusStand = 100;

    // 扇形の角度 (左から 1st, 2nd, Va, Vc)
    const angles = [210, 240, 300, 330]; // 度

    angles.forEach(deg => {
      const rad = deg * (Math.PI / 180);
      const rot = deg + 90;

      // 椅子
      newEls.push({
        id: uuidv4(), type: 'image', name: '椅子',
        src: '/src/assets/svg/人間・譜面台・椅子/椅子.svg', // ※実際のパスに合わせてください
        x: centerX + radiusChair * Math.cos(rad),
        y: centerY + radiusChair * Math.sin(rad),
        rotation: rot, scaleX: 1, scaleY: 1
      });

      // 譜面台 (少し内側)
      newEls.push({
        id: uuidv4(), type: 'image', name: '譜面台',
        src: '/src/assets/svg/人間・譜面台・椅子/譜面台.svg',
        x: centerX + radiusStand * Math.cos(rad),
        y: centerY + radiusStand * Math.sin(rad),
        rotation: rot, scaleX: 1, scaleY: 1
      });
    });

    setElements([...elements, ...newEls]);
  };

  // --- PC用ショートカットキー ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

      // 削除
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          setElements(prev => prev.filter(el => !selectedIds.includes(el.id)));
          setSelectedIds([]);
        }
      }
      // 矢印移動
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowUp') moveSelection(0, -step);
      if (e.key === 'ArrowDown') moveSelection(0, step);
      if (e.key === 'ArrowLeft') moveSelection(-step, 0);
      if (e.key === 'ArrowRight') moveSelection(step, 0);

      // コピー (Ctrl+C)
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        const targets = elements.filter(el => selectedIds.includes(el.id));
        if (targets.length > 0) setClipboard(targets);
      }
      // 貼り付け (Ctrl+V)
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (clipboard.length > 0) {
          const newItems = clipboard.map(item => ({
            ...item, id: uuidv4(), x: item.x + 20, y: item.y + 20
          }));
          setElements(prev => [...prev, ...newItems]);
          setSelectedIds(newItems.map(i => i.id));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, elements, clipboard]);

  // --- 背景インポート ---
  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if(file){
       const reader = new FileReader();
       reader.onload = () => setBgImage(reader.result);
       reader.readAsDataURL(file);
    }
  };

  // --- Z順序 ---
  const moveZ = (dir) => {
    // 選択されたものをまとめて移動させるのは複雑なため、
    // 最初の1つに対して操作するか、または選択解除して再描画させる
    // ここでは簡易的に「選択中の最後のID」を基準にする
    const targetId = selectedIds[selectedIds.length - 1];
    if (!targetId) return;
    const idx = elements.findIndex(e => e.id === targetId);
    if (idx === -1) return;
    const newEls = [...elements];
    if (dir === 'up' && idx < newEls.length-1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    setElements(newEls);
  };

  return (
    <div className="flex h-screen bg-[#F1F5F9] font-sans text-slate-800 overflow-hidden">
      
      {/* サイドバー */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col z-20 shadow-xl hidden md:flex">
        <div className="p-5 bg-white border-b">
          <h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2">
            <Layout size={24} /> StagePro
          </h1>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
          {/* テキスト & プリセット */}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => {const t=prompt("テキスト:"); if(t) setElements([...elements, {id:uuidv4(), type:'text', text:t, x:600, y:400}])}} 
              className="py-3 bg-indigo-50 text-indigo-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-100 transition">
              <Type size={16}/> 文字追加
            </button>
            <button onClick={applyQuartet} className="py-3 bg-slate-50 text-slate-600 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-100 transition">
              <Users size={16}/> 弦楽四重奏
            </button>
          </div>

          <div className="flex items-center gap-2 py-2 px-1">
             <button 
               onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) clearSelection();}} 
               className={`flex-1 py-2 text-xs font-bold rounded-lg border flex items-center justify-center gap-2 transition
                 ${multiSelectMode ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300'}`}
             >
               {multiSelectMode ? <CheckSquare size={14}/> : <MousePointer2 size={14}/>}
               複数選択: {multiSelectMode ? 'ON' : 'OFF'}
             </button>
          </div>

          {/* SVGリスト */}
          {Object.entries(assets).map(([folder, items]) => (
            <details key={folder} className="group">
              <summary className="flex items-center justify-between cursor-pointer p-3 hover:bg-slate-50 rounded-lg transition font-bold text-xs text-slate-500 uppercase tracking-widest select-none">
                <span className="flex items-center gap-2"><FolderOpen size={14}/> {folder}</span>
                <FolderOpen size={14} className="hidden group-open:block text-indigo-500"/>
              </summary>
              <div className="grid grid-cols-3 gap-2 pl-2 pb-2 mt-1">
                {items.map(item => (
                  <button key={item.name} 
                    onClick={() => setElements([...elements, { id:uuidv4(), type:'image', src:item.src, name:item.name, x:600, y:450, rotation:0 }])}
                    className="aspect-square flex flex-col items-center justify-center bg-white border border-slate-100 rounded-xl hover:border-indigo-500 hover:shadow-md transition p-1 group/item">
                    <img src={item.src} className="w-full h-8 object-contain mb-1" />
                    <span className="text-[9px] truncate w-full text-center text-slate-400 group-hover/item:text-indigo-600">{item.name}</span>
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>
        
        {/* 背景インポート */}
        <div className="p-4 border-t bg-slate-50">
          <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-indigo-50 hover:border-indigo-300 transition text-xs font-bold text-slate-500">
            <Upload size={16}/> 舞台図(下絵)読込
            <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
          </label>
        </div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/90 backdrop-blur-md border-b px-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-4">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-xl font-bold bg-transparent outline-none w-40 md:w-64 placeholder-slate-300" placeholder="プロジェクト名"/>
             <div className="hidden md:flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 group focus-within:ring-2 focus-within:ring-indigo-500">
               <span className="text-xs font-mono text-slate-500">ID:</span>
               <input value={currentId} onChange={(e)=>setCurrentId(e.target.value)} className="bg-transparent text-xs font-mono font-bold text-slate-800 outline-none w-24" />
               <Copy size={12} className="text-slate-400 cursor-pointer hover:text-indigo-600" onClick={()=>{navigator.clipboard.writeText(currentId); setCopied(true); setTimeout(()=>setCopied(false), 2000);}}/>
               {copied && <span className="text-[10px] text-green-500">Copied!</span>}
             </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
             {/* モバイル用複数選択トグル */}
             <button onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) clearSelection();}} 
                className={`md:hidden p-2 rounded-full border ${multiSelectMode ? 'bg-indigo-600 text-white' : 'bg-white text-slate-500'}`}>
                <CheckSquare size={18}/>
             </button>

             {selectedIds.length > 0 && (
               <div className="flex bg-slate-100 rounded-full p-1 mr-2 animate-in fade-in zoom-in">
                 <button onClick={()=>moveZ('up')} className="p-2 hover:bg-white rounded-full text-slate-600 hidden md:block"><MoveUp size={16}/></button>
                 <button onClick={()=>moveZ('down')} className="p-2 hover:bg-white rounded-full text-slate-600 hidden md:block"><MoveDown size={16}/></button>
                 <button onClick={()=>{
                    setElements(prev => prev.filter(el => !selectedIds.includes(el.id)));
                    setSelectedIds([]);
                 }} className="p-2 hover:bg-red-100 text-red-500 rounded-full"><Trash2 size={16}/></button>
               </div>
             )}
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={16}/> <span className="hidden md:inline">読込</span></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={16}/> <span className="hidden md:inline">出力</span></button>
             <button onClick={saveToServer} className="btn-primary"><Save size={16}/> <span className="hidden md:inline">保存</span></button>
          </div>
        </header>

        {/* キャンバス */}
        <div className="flex-1 bg-slate-100 overflow-auto flex justify-center items-center p-4 md:p-8 custom-scrollbar relative">
          <div className="bg-white shadow-2xl rounded-lg overflow-hidden border border-slate-200 relative">
             <Stage width={1189} height={841} ref={stageRef} 
               onMouseDown={e => {
                  if(e.target === e.target.getStage()) clearSelection();
               }}
               onTouchStart={e => {
                  if(e.target === e.target.getStage()) clearSelection();
               }}
             >
               <Layer>
                 {bgImage && <KonvaImage image={useImage(bgImage)[0]} width={1189} height={841} opacity={0.5}/>}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 
                 {elements.map((el) => (
                   <StageElement 
                     key={el.id} data={el} 
                     isSelected={selectedIds.includes(el.id)} 
                     onSelect={() => handleSelect(el.id)} 
                     onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))} 
                   />
                 ))}
                 
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>

          {/* モバイル/タブレット用: 画面上コントローラー (移動) */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-8 right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50">
               <span className="text-[10px] font-bold text-slate-400">MOVE</span>
               <button onClick={()=>moveSelection(0, -10)} className="p-2 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200"><ArrowUp size={20}/></button>
               <div className="flex gap-1">
                 <button onClick={()=>moveSelection(-10, 0)} className="p-2 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200"><ArrowLeft size={20}/></button>
                 <button onClick={()=>moveSelection(10, 0)} className="p-2 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200"><ArrowRight size={20}/></button>
               </div>
               <button onClick={()=>moveSelection(0, 10)} className="p-2 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200"><ArrowDown size={20}/></button>
            </div>
          )}
        </div>
      </main>

      {/* モーダル類 (前回と同様のため省略なし) */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-lg animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2"><Share2 className="text-indigo-600"/> 出力形式を選択</h2>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={exportPPTX} className="export-card group">
                <div className="bg-orange-100 text-orange-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><Monitor size={32}/></div>
                <span className="font-bold text-slate-700">PowerPoint</span>
                <span className="text-xs text-slate-400 mt-1">動かせる形式</span>
              </button>
              <button onClick={()=>exportSimple('PDF')} className="export-card group">
                <div className="bg-red-100 text-red-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><FileText size={32}/></div>
                <span className="font-bold text-slate-700">PDF</span>
              </button>
              <button onClick={()=>exportSimple('JPG')} className="export-card group">
                <div className="bg-blue-100 text-blue-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><ImageIcon size={32}/></div>
                <span className="font-bold text-slate-700">JPEG</span>
              </button>
              <button onClick={()=>exportSimple('EXCEL')} className="export-card group">
                <div className="bg-green-100 text-green-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><Grid size={32}/></div>
                <span className="font-bold text-slate-700">Excel</span>
              </button>
            </div>
            <button onClick={()=>setShowExportModal(false)} className="mt-6 w-full py-3 text-slate-400 font-bold hover:bg-slate-50 rounded-xl">キャンセル</button>
          </div>
        </div>
      )}

      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-4">
               <h2 className="text-lg font-bold">プロジェクト読込</h2>
               <button onClick={()=>setShowLoadModal(false)}><X size={20}/></button>
             </div>
             <div className="max-h-64 overflow-y-auto mb-4 border rounded-xl bg-slate-50">
               {projectsList.map(p => (
                 <button key={p.name} onClick={()=>loadFromServer(p.name.replace('.json',''))} className="w-full text-left p-3 text-sm border-b last:border-0 hover:bg-indigo-50 hover:text-indigo-600 transition truncate group bg-white">
                   {p.name.replace('.json','')}
                 </button>
               ))}
               {projectsList.length===0 && <div className="p-4 text-center text-xs text-slate-400">データなし</div>}
             </div>
             <div className="flex gap-2">
               <input id="manualId" placeholder="IDを入力" className="flex-1 border p-2 rounded-lg text-sm outline-none focus:border-indigo-500"/>
               <button onClick={()=>loadFromServer(document.getElementById('manualId').value)} className="bg-slate-800 text-white px-4 rounded-lg text-sm font-bold">読込</button>
             </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-primary { @apply bg-slate-900 text-white px-5 py-2.5 rounded-full font-bold shadow-lg hover:bg-slate-800 transition flex items-center gap-2 text-sm active:scale-95; }
        .btn-secondary { @apply bg-white text-slate-600 border border-slate-200 px-4 py-2.5 rounded-full font-bold shadow-sm hover:bg-slate-50 transition flex items-center gap-2 text-sm active:scale-95; }
        .export-card { @apply flex flex-col items-center justify-center p-6 border border-slate-200 rounded-2xl hover:border-indigo-400 hover:shadow-lg transition bg-white active:scale-95; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
      `}</style>
    </div>
  );
}