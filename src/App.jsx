import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Text, Group, Line, Image as KonvaImage, Transformer } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Download, Settings, RefreshCw, Type, Trash2, Layout, 
  Music, Volume2, Video, Cpu, Lamp, Users, FileText, Share2, Castle
} from 'lucide-react';

// --- カテゴリとアイコンのマッピング ---
const CATEGORIES = [
  { name: "楽器", icon: <Music size={16}/> },
  { name: "人間・譜面台・椅子", icon: <Users size={16}/> },
  { name: "舞台", icon: <Castle size={16}/> },
  { name: "音響", icon: <Volume2 size={16}/> },
  { name: "音響結線図", icon: <Share2 size={16}/> },
  { name: "照明", icon: <Lamp size={16}/> },
  { name: "映像", icon: <Video size={16}/> },
  { name: "コンピューター", icon: <Cpu size={16}/> },
  { name: "記事", icon: <FileText size={16}/> },
];

const SvgItem = ({ id, type, folder, x, y, rotation, isSelected, onSelect, onChange }) => {
  const [image] = useImage(`/svg/${folder}/${type}.svg`);
  const shapeRef = useRef();
  const trRef = useRef();

  useEffect(() => {
    if (isSelected && trRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected]);

  return (
    <React.Fragment>
      <Group
        id={id} x={x} y={y} rotation={rotation}
        ref={shapeRef} draggable onClick={onSelect}
        onDragEnd={(e) => onChange({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          onChange({ x: node.x(), y: node.y(), rotation: node.rotation() });
        }}
      >
        {image ? (
          <KonvaImage image={image} width={40} height={40} offsetX={20} offsetY={20} />
        ) : (
          <Rect width={30} height={30} fill="#E5E7EB" stroke="#9CA3AF" offsetX={15} offsetY={15} cornerRadius={4} />
        )}
      </Group>
      {isSelected && <Transformer ref={trRef} boundBoxFunc={(oldBox, newBox) => (newBox.width < 5 ? oldBox : newBox)} />}
    </React.Fragment>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [projectName, setProjectName] = useState("公演配置図");
  const stageRef = useRef(null);

  // --- 万能書き出し機能 (修正版) ---
  const handleExport = async (format) => {
    const stage = stageRef.current;
    const dateStr = new Date().toISOString().slice(0,10);
    const fileName = `${projectName}_${dateStr}`;

    setSelectedId(null); // 書き出し前に選択枠を消す
    
    setTimeout(async () => {
      if (format === 'JPG') {
        const uri = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
        const link = document.createElement('a');
        link.download = `${fileName}.jpg`; link.href = uri; link.click();
      } 
      else if (format === 'PDF') {
        const doc = new jsPDF('l', 'px', [1189, 841]);
        const uri = stage.toDataURL({ pixelRatio: 2 });
        doc.addImage(uri, 'PNG', 0, 0, 1189, 841);
        doc.save(`${fileName}.pdf`);
      } 
      else if (format === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        const uri = stage.toDataURL({ pixelRatio: 2 });
        slide.addText(projectName, { x: 0.5, y: 0.2, fontSize: 18 });
        slide.addImage({ data: uri, x: 0.5, y: 0.8, w: 9, h: 5 });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      } 
      else if (format === 'EXCEL') {
        const counts = elements.reduce((acc, el) => {
          const key = `${el.folder}/${el.type}`;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
        const ws = XLSX.utils.json_to_sheet(Object.entries(counts).map(([k, v]) => ({ "項目": k, "数": v })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Equipment");
        XLSX.writeFile(wb, `${fileName}_備品表.xlsx`);
      }
    }, 50);
  };

  // GitHub保存 (サーバー経由)
  const saveToGitHub = async () => {
    const res = await fetch('/api/save', {
      method: 'POST',
      body: JSON.stringify({ id: uuidv4().slice(0,8), name: projectName, elements })
    });
    if (res.ok) alert("GitHubに保存しました！");
  };

  // プリセット配置 (オーケストラ基本形)
  const applyPreset = () => {
    const orch = [];
    const center = { x: 594, y: 750 };
    // 椅子を12脚、おわん型に配置する例
    for(let i=0; i<12; i++) {
      const angle = (200 + (140 / 11) * i) * (Math.PI / 180);
      orch.push({
        id: uuidv4(), folder: "人間・譜面台・椅子", type: "椅子",
        x: center.x + 350 * Math.cos(angle), y: center.y + 350 * Math.sin(angle),
        rotation: (angle * 180 / Math.PI) + 90
      });
    }
    setElements([...elements, ...orch]);
  };

  return (
    <div className="flex h-screen bg-slate-100 font-sans text-slate-900 overflow-hidden">
      {/* ツールバー */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-lg z-20">
        <div className="p-6 border-b flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg text-white"><Layout size={20}/></div>
          <h1 className="font-black text-xl tracking-tight">StageMaster</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {CATEGORIES.map(cat => (
            <div key={cat.name} className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 px-1">
                {cat.icon} {cat.name}
              </label>
              <div className="grid grid-cols-3 gap-1">
                {/* フォルダ内のファイル名はここでは仮に3つずつ表示 */}
                {[1, 2, 3].map(i => (
                  <button 
                    key={i}
                    onClick={() => setElements([...elements, { id: uuidv4(), folder: cat.name, type: `item${i}`, x: 500, y: 400, rotation: 0 }])}
                    className="aspect-square bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-center hover:bg-indigo-50 hover:border-indigo-200 transition-all active:scale-95 group"
                  >
                    <img src={`/svg/${cat.name}/item${i}.svg`} className="w-8 h-8 opacity-60 group-hover:opacity-100" onError={e => e.target.src="https://www.svgrepo.com/show/509121/image.svg"} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* メイン画面 */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200 px-6 flex items-center justify-between z-10">
          <input 
            value={projectName} onChange={e => setProjectName(e.target.value)}
            className="text-lg font-bold bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-64 px-2"
          />
          <div className="flex items-center gap-2">
            <button onClick={applyPreset} className="px-3 py-1.5 text-xs font-bold bg-slate-100 rounded-md hover:bg-slate-200 transition">オケ編成(自動)</button>
            <div className="h-4 w-px bg-slate-300 mx-2"></div>
            <button onClick={() => handleExport('JPG')} className="btn-exp">JPG</button>
            <button onClick={() => handleExport('PDF')} className="btn-exp">PDF</button>
            <button onClick={() => handleExport('PPTX')} className="btn-exp">PPTX</button>
            <button onClick={() => handleExport('EXCEL')} className="btn-exp text-green-600 font-bold">集計Excel</button>
            <button onClick={saveToGitHub} className="ml-4 bg-indigo-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-md shadow-indigo-100 hover:bg-indigo-700 transition">保存</button>
          </div>
        </header>

        <div className="flex-1 p-10 bg-slate-100 flex justify-center items-center overflow-auto">
          <div className="bg-white shadow-2xl border border-slate-200 rounded-sm">
            <Stage 
              width={1189} height={841} ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <Layer>
                {/* 1818mmグリッド */}
                {[...Array(20)].map((_, i) => <Line key={i} points={[i*90, 0, i*90, 841]} stroke="#F1F5F9" strokeWidth={1} />)}
                {[...Array(15)].map((_, i) => <Line key={i} points={[0, i*90, 1189, i*90]} stroke="#F1F5F9" strokeWidth={1} />)}
                
                {elements.map((el) => (
                  <SvgItem
                    key={el.id} {...el} isSelected={el.id === selectedId}
                    onSelect={() => setSelectedId(el.id)}
                    onChange={(newAttrs) => setElements(elements.map(item => item.id === el.id ? { ...item, ...newAttrs } : item))}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
        </div>

        {selectedId && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white px-6 py-3 rounded-full shadow-2xl border border-slate-200 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Selected Item</span>
            <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="text-red-500 hover:bg-red-50 p-2 rounded-full transition"><Trash2 size={18}/></button>
          </div>
        )}
      </main>

      <style>{`
        .btn-exp { @apply px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-md transition; }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 10px; }
      `}</style>
    </div>
  );
}