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
  Copy, Check, Share2, Monitor, Grid, Upload, Users, X, RefreshCw, AlertCircle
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

// --- 2. ステージ要素 ---
const StageElement = ({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();
  const trRef = useRef();

  let width = 50, height = 50;
  if (data.type === 'image' && img) {
    const maxSize = 80;
    const ratio = img.width / img.height;
    if (ratio >= 1) { width = maxSize; height = maxSize / ratio; } 
    else { height = maxSize; width = maxSize * ratio; }
  }

  useEffect(() => {
    if (isSelected && trRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected, width, height]);

  const handleDblClick = () => {
    if (data.type === 'text') {
      const text = prompt("テキスト編集:", data.text);
      if (text) onChange({ ...data, text });
    }
  };

  return (
    <>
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
      {isSelected && <Transformer ref={trRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />}
    </>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [projectsList, setProjectsList] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);

  // --- API連携: リスト取得 ---
  const fetchProjectList = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/list');
      const data = await res.json();
      
      if (!res.ok) {
        // APIがエラーを返した場合
        throw new Error(data.error || "API Error");
      }
      setProjectsList(data);
    } catch (e) {
      console.error("Fetch Error:", e);
      setErrorMsg("リスト取得失敗: Cloudflareの環境変数設定を確認してください。");
    } finally {
      setIsLoading(false);
    }
  };
  
  useEffect(() => { fetchProjectList(); }, []);

  // --- 機能: 保存 ---
  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    setIsLoading(true);
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: currentId, name: projectName, elements, bgImage 
        })
      });
      const data = await res.json();
      
      if (res.ok) {
        alert("保存しました！");
        fetchProjectList();
      } else {
        alert(`保存失敗: ${data.error}`);
      }
    } catch(e) { alert("通信エラー"); }
    finally { setIsLoading(false); }
  };

  // --- 機能: 読み込み ---
  const loadFromServer = async (targetId) => {
    if(!targetId) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentId(data.id);
        setProjectName(data.name || "無題");
        setElements(data.elements || []);
        setBgImage(data.bgImage || null);
        setShowLoadModal(false);
      } else {
        alert("読み込み失敗: ファイルが見つかりません");
      }
    } catch (e) { alert("通信エラー"); }
    finally { setIsLoading(false); }
  };

  // --- 機能: エクスポート (ここを修正) ---
  const handleExportAction = async (type) => {
    if (!stageRef.current) return;
    
    // 選択枠を消してからキャプチャする
    setSelectedId(null);
    
    // レンダリング待ちのために少し遅延させる
    setTimeout(() => {
      try {
        const stage = stageRef.current;
        const fileName = `${projectName}_${currentId}`;

        if (type === 'PPTX') {
          const pptx = new PptxGenJS();
          const slide = pptx.addSlide();
          const pxToInch = 0.010416; // 96dpi

          slide.addText(projectName, { x:0.2, y:0.2, fontSize:18, bold:true, color:'363636' });

          // オブジェクトごとの出力
          elements.forEach(el => {
             const w = (el.type==='text' ? 100 : 80) * (el.scaleX||1) * pxToInch;
             const h = (el.type==='text' ? 30 : 80) * (el.scaleY||1) * pxToInch;
             const x = (el.x * pxToInch) - (w/2);
             const y = (el.y * pxToInch) - (h/2);

             if(el.type === 'image') {
               slide.addImage({ path: el.src, x, y, w, h, rotate: el.rotation||0 });
             } else {
               slide.addText(el.text, { x, y, fontSize:12, rotate:el.rotation||0, color:'000000' });
             }
          });
          pptx.writeFile({ fileName: `${fileName}.pptx` });

        } else if (type === 'PDF') {
          const uri = stage.toDataURL({ pixelRatio: 2 });
          const doc = new jsPDF('l', 'px', [1189, 841]);
          doc.addImage(uri, 'PNG', 0, 0, 1189, 841);
          doc.save(`${fileName}.pdf`);

        } else if (type === 'JPG') {
          const uri = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
          const link = document.createElement('a');
          link.download = `${fileName}.jpg`;
          link.href = uri;
          link.click();

        } else if (type === 'EXCEL') {
          const summary = elements.reduce((acc, el) => {
             const key = el.type==='text' ? 'テキスト' : el.name || 'アイテム';
             acc[key] = (acc[key] || 0) + 1;
             return acc;
          }, {});
          const ws = XLSX.utils.json_to_sheet(Object.entries(summary).map(([k,v])=>({ "品目":k, "数量":v })));
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, "List");
          XLSX.writeFile(wb, `${fileName}.xlsx`);
        }
      } catch (e) {
        console.error(e);
        alert("出力エラー: ブラウザの設定を確認してください");
      }
      setShowExportModal(false);
    }, 100);
  };

  // --- その他の機能 ---
  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if(file){
       const reader = new FileReader();
       reader.onload = () => setBgImage(reader.result);
       reader.readAsDataURL(file);
    }
  };

  const moveZ = (dir) => {
    if (!selectedId) return;
    const idx = elements.findIndex(e => e.id === selectedId);
    if (idx === -1) return;
    const newEls = [...elements];
    if (dir === 'up' && idx < newEls.length-1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    setElements(newEls);
  };

  return (
    <div className="flex h-screen bg-[#F1F5F9] font-sans text-slate-800 overflow-hidden">
      
      {/* サイドバー */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col z-20 shadow-xl">
        <div className="p-5 bg-white border-b">
          <h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2">
            <Layout size={24} /> StagePro
          </h1>
        </div>
        
        {errorMsg && (
           <div className="p-4 bg-red-50 border-b border-red-100 flex items-start gap-2">
             <AlertCircle size={16} className="text-red-500 mt-0.5 shrink-0"/>
             <p className="text-xs text-red-600">{errorMsg}</p>
           </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
          <button onClick={() => {
            const t = prompt("テキスト:");
            if(t) setElements([...elements, {id:uuidv4(), type:'text', text:t, x:600, y:400}]);
          }} className="w-full py-3 bg-indigo-50 text-indigo-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-100 transition">
            <Type size={16}/> 文字追加
          </button>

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
        
        <div className="p-4 border-t bg-slate-50">
          <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-indigo-50 hover:border-indigo-300 transition text-xs font-bold text-slate-500">
            <Upload size={16}/> 舞台図読込
            <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
          </label>
        </div>
      </aside>

      {/* メイン */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/90 backdrop-blur-md border-b px-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-4">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-xl font-bold bg-transparent outline-none w-64 placeholder-slate-300" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
               <span className="text-xs font-mono text-slate-500">ID:</span>
               <input value={currentId} onChange={(e)=>setCurrentId(e.target.value)} className="bg-transparent text-xs font-mono font-bold text-slate-800 outline-none w-24" placeholder="ID入力"/>
             </div>
          </div>

          <div className="flex items-center gap-3">
             {selectedId && (
               <div className="flex bg-slate-100 rounded-full p-1 mr-4 animate-in fade-in zoom-in">
                 <button onClick={()=>moveZ('up')} className="p-2 hover:bg-white rounded-full"><MoveUp size={16}/></button>
                 <button onClick={()=>moveZ('down')} className="p-2 hover:bg-white rounded-full"><MoveDown size={16}/></button>
                 <button onClick={()=>setElements(elements.filter(e=>e.id!==selectedId))} className="p-2 hover:bg-red-100 text-red-500 rounded-full"><Trash2 size={16}/></button>
               </div>
             )}
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={16}/> 読込</button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={16}/> 出力</button>
             <button onClick={saveToServer} className="btn-primary" disabled={isLoading}>
                {isLoading ? <RefreshCw size={16} className="animate-spin"/> : <Save size={16}/>} 保存
             </button>
          </div>
        </header>

        <div className="flex-1 bg-slate-100 overflow-auto flex justify-center items-center p-8 custom-scrollbar">
          <div className="bg-white shadow-2xl rounded-lg overflow-hidden border border-slate-200 relative">
             <Stage width={1189} height={841} ref={stageRef} onMouseDown={e => e.target === e.target.getStage() && setSelectedId(null)}>
               <Layer>
                 {bgImage && <KonvaImage image={useImage(bgImage)[0]} width={1189} height={841} opacity={0.5}/>}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f3f4f6" strokeWidth={1} listening={false}/>)}
                 {elements.map((el) => <StageElement key={el.id} data={el} isSelected={el.id === selectedId} onSelect={()=>setSelectedId(el.id)} onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))} />)}
               </Layer>
             </Stage>
          </div>
        </div>
      </main>

      {/* エクスポートモーダル */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-lg animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2"><Share2 className="text-indigo-600"/> 出力形式を選択</h2>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={()=>handleExportAction('PPTX')} className="export-card group">
                <div className="bg-orange-100 text-orange-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><Monitor size={32}/></div>
                <span className="font-bold text-slate-700">PowerPoint</span>
              </button>
              <button onClick={()=>handleExportAction('PDF')} className="export-card group">
                <div className="bg-red-100 text-red-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><FileText size={32}/></div>
                <span className="font-bold text-slate-700">PDF</span>
              </button>
              <button onClick={()=>handleExportAction('JPG')} className="export-card group">
                <div className="bg-blue-100 text-blue-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><ImageIcon size={32}/></div>
                <span className="font-bold text-slate-700">JPEG</span>
              </button>
              <button onClick={()=>handleExportAction('EXCEL')} className="export-card group">
                <div className="bg-green-100 text-green-600 p-4 rounded-full mb-3 group-hover:scale-110 transition"><Grid size={32}/></div>
                <span className="font-bold text-slate-700">Excel</span>
              </button>
            </div>
            <button onClick={()=>setShowExportModal(false)} className="mt-6 w-full py-3 text-slate-400 font-bold hover:bg-slate-50 rounded-xl">キャンセル</button>
          </div>
        </div>
      )}

      {/* 読込モーダル */}
      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-4">
               <h2 className="text-lg font-bold">プロジェクト読込</h2>
               <button onClick={()=>setShowLoadModal(false)}><X size={20}/></button>
             </div>
             <div className="max-h-64 overflow-y-auto mb-4 border rounded-xl bg-slate-50">
               {projectsList.map(p => (
                 <button key={p.name} onClick={()=>loadFromServer(p.name.replace('.json',''))} className="w-full text-left p-3 text-sm border-b last:border-0 hover:bg-indigo-50 hover:text-indigo-600 transition flex justify-between items-center group bg-white">
                   <span className="truncate">{p.name.replace('.json','')}</span>
                   <Download size={14} className="opacity-0 group-hover:opacity-100"/>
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