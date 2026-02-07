import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Transformer, Line, Rect } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Trash2, MoveUp, MoveDown, ChevronRight, RefreshCw, Layout, 
  FolderOpen, Upload, Download, FileText, Image as ImageIcon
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
    structure[folderName].push({
      name: decodeURIComponent(fileName),
      src: svgModules[path]
    });
  });
  return structure;
};

// --- 2. 背景画像コンポーネント ---
const BackgroundImage = ({ src }) => {
  const [img] = useImage(src);
  return img ? (
    <KonvaImage 
      image={img} 
      width={1189} 
      height={841} 
      opacity={0.5} // 下書き用に半透明
      listening={false} // クリックに反応させない
    />
  ) : null;
};

// --- 3. SVGアイテムコンポーネント (アスペクト比維持) ---
const SvgElement = ({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.src);
  const shapeRef = useRef();
  const trRef = useRef();

  // サイズ計算（アスペクト比維持）
  let width = 50, height = 50;
  if (img) {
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

  return (
    <>
      <Group
        id={data.id}
        x={data.x} y={data.y}
        rotation={data.rotation}
        scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
        ref={shapeRef}
        draggable
        onClick={onSelect}
        onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          onChange({ 
            ...data, x: node.x(), y: node.y(), rotation: node.rotation(), scaleX: node.scaleX(), scaleY: node.scaleY()
          });
        }}
      >
        {img ? (
          <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} />
        ) : (
          <Rect width={40} height={40} fill="#f0f0f0" stroke="#ccc" offsetX={20} offsetY={20} />
        )}
      </Group>
      {isSelected && <Transformer ref={trRef} boundBoxFunc={(oldBox, newBox) => (newBox.width < 5 ? oldBox : newBox)} />}
    </>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null); // 背景画像の状態
  const [selectedId, setSelectedId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("名称未設定の配置図");
  
  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);

  // --- API連携 ---
  const fetchList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjects(await res.json());
    } catch (e) {}
  };
  useEffect(() => { fetchList(); }, []);

  const handleSave = async () => {
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) { alert("保存しました"); fetchList(); }
      else { alert("保存エラー"); }
    } catch (e) { alert("通信エラー"); }
  };

  const loadProject = async (fileName) => {
    // 読み込みロジック (API経由を想定、ここでは簡易)
    // 実装時は /api/load?file=... を作るか、listに含まれる内容を展開
    alert("読み込み機能: サーバー側の実装に合わせて調整してください");
  };

  // --- 機能: 背景画像インポート ---
  const handleImageImport = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setBgImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // --- 機能: エクスポート ---
  const handleExport = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${new Date().toISOString().slice(0,10)}`;
    
    // 選択枠を一時的に消す
    setSelectedId(null);

    setTimeout(() => {
      if (type === 'JPG') {
        const uri = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
        const link = document.createElement('a');
        link.download = `${fileName}.jpg`; link.href = uri; link.click();
      }
      else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [1189, 841]);
        const uri = stage.toDataURL({ pixelRatio: 2 });
        doc.addImage(uri, 'PNG', 0, 0, 1189, 841);
        doc.save(`${fileName}.pdf`);
      }
      else if (type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        slide.addText(projectName, { x:0.5, y:0.5, fontSize:18 });
        const uri = stage.toDataURL({ pixelRatio: 2 });
        slide.addImage({ data:uri, x:0.5, y:1, w:9, h:5.5 });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      }
      else if (type === 'EXCEL') {
        const summary = elements.reduce((acc, el) => {
          const key = `${el.folder} / ${el.type}`;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
        const data = Object.entries(summary).map(([k, v]) => ({ "品目": k, "数量": v }));
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Equipment List");
        XLSX.writeFile(wb, `${fileName}.xlsx`);
      }
    }, 100);
  };

  // --- 機能: Z順序変更 ---
  const moveZIndex = (dir) => {
    if (!selectedId) return;
    const idx = elements.findIndex(e => e.id === selectedId);
    if (idx === -1) return;
    const newEls = [...elements];
    
    if (dir === 'up' && idx < newEls.length - 1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    if (dir === 'top') newEls.push(newEls.splice(idx, 1)[0]);
    if (dir === 'bottom') newEls.unshift(newEls.splice(idx, 1)[0]);
    setElements(newEls);
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* 左サイドバー: アセット & プロジェクト */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-lg z-20">
        <div className="p-4 border-b flex items-center gap-2 bg-white">
          <div className="bg-indigo-600 p-1.5 rounded text-white"><Layout size={18}/></div>
          <h1 className="font-bold text-base tracking-tight">StageMaster Pro</h1>
        </div>

        {/* 自動読み込みアセットリスト */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {Object.entries(assets).map(([folderName, items]) => (
            <details key={folderName} className="group">
              <summary className="flex items-center justify-between cursor-pointer list-none px-3 py-2 hover:bg-slate-100 rounded-md transition select-none">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                  <FolderOpen size={14} className="text-indigo-500"/> {folderName}
                </span>
                <ChevronRight size={14} className="group-open:rotate-90 transition-transform text-slate-400" />
              </summary>
              <div className="grid grid-cols-3 gap-2 mt-1 pl-2 pb-2">
                {items.map((item) => (
                  <button 
                    key={item.name}
                    title={item.name}
                    onClick={() => setElements([...elements, { 
                      id: uuidv4(), type: item.name, src: item.src, folder: folderName,
                      x: 600, y: 450, rotation: 0 
                    }])}
                    className="aspect-square flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded hover:bg-indigo-50 hover:border-indigo-300 transition group/btn overflow-hidden p-1"
                  >
                    <img src={item.src} alt={item.name} className="w-full h-8 object-contain mb-1" />
                    <span className="text-[8px] text-slate-500 truncate w-full text-center leading-tight">{item.name}</span>
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>

        {/* 背景読み込み & プロジェクト */}
        <div className="h-48 border-t border-slate-200 bg-slate-50 p-3 overflow-y-auto space-y-3">
           <div>
             <label className="flex items-center justify-center gap-2 w-full py-2 bg-white border border-dashed border-slate-300 rounded cursor-pointer hover:bg-indigo-50 transition">
               <Upload size={14} className="text-slate-500"/>
               <span className="text-xs font-bold text-slate-600">舞台図(画像)インポート</span>
               <input type="file" accept="image/*" className="hidden" onChange={handleImageImport}/>
             </label>
           </div>
           
           <div>
             <div className="flex justify-between items-center mb-1 px-1">
               <span className="text-[10px] font-bold text-slate-400 uppercase">Projects</span>
               <button onClick={fetchList}><RefreshCw size={12} className="text-slate-400"/></button>
             </div>
             {projects.map(p => (
               <button key={p.name} onClick={() => loadProject(p.name)} className="w-full text-left text-xs p-2 mb-1 bg-white border border-slate-200 rounded hover:border-indigo-400 transition truncate">
                 {p.name.replace('.json','')}
               </button>
             ))}
           </div>
        </div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-14 bg-white/90 backdrop-blur-sm border-b border-slate-200 px-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <input 
              value={projectName} onChange={e => setProjectName(e.target.value)}
              className="text-lg font-bold bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-64"
            />
            <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-400 font-mono">{currentId}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* エクスポートボタン群 */}
            <div className="flex bg-slate-100 rounded-lg p-1 mr-2">
               <button onClick={() => handleExport('JPG')} className="btn-icon" title="JPG保存"><ImageIcon size={14}/></button>
               <button onClick={() => handleExport('PDF')} className="btn-icon" title="PDF保存"><FileText size={14}/></button>
               <button onClick={() => handleExport('PPTX')} className="btn-icon" title="PowerPoint保存"><Download size={14}/></button>
               <button onClick={() => handleExport('EXCEL')} className="btn-icon text-green-600" title="Excel集計"><FileText size={14}/></button>
            </div>

            {/* 配置操作ボタン群 */}
            {selectedId && (
              <div className="flex bg-slate-100 p-1 rounded-lg mr-4 animate-in fade-in">
                <button onClick={() => moveZIndex('bottom')} className="btn-icon" title="最背面"><MoveDown size={14} className="rotate-180 text-slate-400"/></button>
                <button onClick={() => moveZIndex('down')} className="btn-icon" title="背面"><MoveDown size={14}/></button>
                <button onClick={() => moveZIndex('up')} className="btn-icon" title="前面"><MoveUp size={14}/></button>
                <button onClick={() => moveZIndex('top')} className="btn-icon" title="最前面"><MoveUp size={14} className="rotate-180 text-slate-400"/></button>
                <div className="w-px bg-slate-300 mx-1"></div>
                <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="btn-icon hover:bg-red-100 text-red-500"><Trash2 size={14}/></button>
              </div>
            )}
            
            <button onClick={handleSave} className="bg-indigo-600 text-white px-5 py-1.5 rounded-full text-sm font-bold shadow hover:bg-indigo-700 transition flex items-center gap-2">
              <Save size={14}/> 保存
            </button>
          </div>
        </header>

        <div className="flex-1 bg-[#F1F5F9] p-8 flex justify-center items-center overflow-auto custom-scrollbar">
          <div className="bg-white shadow-2xl border border-slate-200 relative">
            <Stage 
              width={1189} height={841} ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <Layer>
                {/* 背景画像 (最背面) */}
                {bgImage && <BackgroundImage src={bgImage} />}

                {/* グリッド (背景画像の上) */}
                {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                
                {/* 配置エレメント */}
                {elements.map((el) => (
                  <SvgElement
                    key={el.id} data={el} isSelected={el.id === selectedId}
                    onSelect={() => setSelectedId(el.id)}
                    onChange={(newData) => setElements(elements.map(e => e.id === el.id ? newData : e))}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
        .btn-icon { @apply p-2 hover:bg-white rounded transition text-slate-500; }
      `}</style>
    </div>
  );
}