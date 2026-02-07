import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Text, Group, Line, Image as KonvaImage, Transformer, Circle } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Download, Settings, Github, RefreshCw, Type, 
  Trash2, Layers, MousePointer2, Box, Info, ChevronRight, Layout,
  Cpu, Video, Volume2, Share2, Music, FileText, Lamp, Users, Castle
} from 'lucide-react';

// --- カテゴリとアイコンの定義 ---
const CATEGORIES = {
  "コンピューター": { icon: <Cpu size={16}/>, path: "コンピューター" },
  "映像": { icon: <Video size={16}/>, path: "映像" },
  "音響": { icon: <Volume2 size={16}/>, path: "音響" },
  "音響結線図": { icon: <Share2 size={16}/>, path: "音響結線図" },
  "楽器": { icon: <Music size={16}/>, path: "楽器" },
  "記事": { icon: <FileText size={16}/>, path: "記事" },
  "照明": { icon: <Lamp size={16}/>, path: "照明" },
  "人間・譜面台・椅子": { icon: <Users size={16}/>, path: "人間・譜面台・椅子" },
  "舞台": { icon: <Castle size={16}/>, path: "舞台" },
};

// --- アイテムコンポーネント ---
const SvgItem = ({ id, type, folder, x, y, rotation, scaleX, scaleY, isSelected, onSelect, onChange }) => {
  const [image] = useImage(`/svg/${folder}/${type}.svg`);
  const shapeRef = useRef();
  const trRef = useRef();

  useEffect(() => {
    if (isSelected) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected]);

  return (
    <>
      <Group
        id={id}
        x={x}
        y={y}
        rotation={rotation}
        scaleX={scaleX}
        scaleY={scaleY}
        ref={shapeRef}
        draggable
        onClick={onSelect}
        onDragEnd={(e) => {
          onChange({ x: e.target.x(), y: e.target.y() });
        }}
        onTransformEnd={(e) => {
          const node = shapeRef.current;
          onChange({
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            scaleX: node.scaleX(),
            scaleY: node.scaleY(),
          });
        }}
      >
        {image ? (
          <KonvaImage image={image} width={40} height={40} offsetX={20} offsetY={20} />
        ) : (
          <Rect width={30} height={30} fill="#f1f5f9" stroke="#cbd5e1" offsetX={15} offsetY={15} cornerRadius={4} />
        )}
      </Group>
      {isSelected && (
        <Transformer 
          ref={trRef} 
          boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 5 ? oldBox : newBox)}
        />
      )}
    </>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [projectName, setProjectName] = useState("公演配置図");
  const [ghConfig, setGhConfig] = useState(JSON.parse(localStorage.getItem('gh_config') || '{}'));
  const [showSettings, setShowSettings] = useState(false);
  const stageRef = useRef(null);

  // --- 万能エクスポート機能 ---
  const handleExport = async (format) => {
    const stage = stageRef.current;
    const name = `${projectName}_${new Date().toISOString().slice(0,10)}`;

    if (format === 'JPG') {
      const uri = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
      const link = document.createElement('a');
      link.download = `${name}.jpg`; link.href = uri; link.click();
    } 
    else if (format === 'PDF') {
      const doc = new jsPDF('l', 'px', [1189, 841]);
      const uri = stage.toDataURL({ pixelRatio: 2 });
      doc.addImage(uri, 'PNG', 0, 0, 1189, 841);
      doc.save(`${name}.pdf`);
    } 
    else if (format === 'PPTX') {
      const pptx = new PptxGenJS();
      const slide = pptx.addSlide();
      slide.addText(projectName, { x: 0.5, y: 0.3, fontSize: 20 });
      const uri = stage.toDataURL({ pixelRatio: 2 });
      slide.addImage({ data: uri, x: 0.5, y: 1, w: 9, h: 5 });
      pptx.writeFile({ fileName: `${name}.pptx` });
    } 
    else if (format === 'EXCEL') {
      const summary = elements.reduce((acc, el) => {
        const key = `${el.folder}/${el.type}`;
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});
      const data = Object.entries(summary).map(([k, v]) => ({ "カテゴリ/品目": k, "数量": v }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "備品リスト");
      XLSX.writeFile(wb, `${name}_備品表.xlsx`);
    }
  };

  // --- 配置ツール ---
  const addElement = (folder, type) => {
    const newEl = { 
      id: uuidv4(), folder, type, x: 400, y: 300, 
      rotation: 0, scaleX: 1, scaleY: 1 
    };
    setElements([...elements, newEl]);
  };

  const applyAutoLayout = (mode) => {
    if (elements.length === 0) return;
    const center = { x: 594, y: 650 };
    const radius = 350;
    const newEls = [...elements];

    if (mode === 'arc') {
      const startAngle = 200, endAngle = 340;
      const step = (endAngle - startAngle) / (elements.length - 1 || 1);
      newEls.forEach((el, i) => {
        const angle = (startAngle + step * i) * (Math.PI / 180);
        el.x = center.x + radius * Math.cos(angle);
        el.y = center.y + radius * Math.sin(angle);
        el.rotation = (angle * 180 / Math.PI) + 90;
      });
    } else {
      newEls.forEach((el, i) => { el.x = 200 + i * 60; el.y = 400; el.rotation = 0; });
    }
    setElements(newEls);
  };

  return (
    <div className="flex h-screen bg-[#F2F2F7] text-[#1C1C1E] font-sans overflow-hidden">
      
      {/* サイドバー */}
      <aside className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-xl z-20">
        <div className="p-6 bg-white border-b border-gray-100">
          <h1 className="text-xl font-black tracking-tighter text-indigo-600 flex items-center gap-2">
            <Layout size={24}/> STAGE MASTER PRO
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          {Object.entries(CATEGORIES).map(([name, info]) => (
            <div key={name} className="space-y-2">
              <h3 className="flex items-center gap-2 text-[11px] font-bold text-gray-400 uppercase tracking-widest px-1">
                {info.icon} {name}
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {/* 自動読み込みの代替策: 
                  各フォルダ内のファイル名を配列で管理するか、
                  ユーザーがフォルダにファイルを入れるたびにここに追加 
                */}
                {["item1", "item2", "item3"].map(item => (
                  <button 
                    key={item} 
                    onClick={() => addElement(info.path, item)}
                    className="aspect-square flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50 hover:bg-indigo-50 hover:border-indigo-200 transition-all active:scale-95 group"
                  >
                    <img 
                      src={`/svg/${info.path}/${item}.svg`} 
                      className="w-8 h-8 opacity-70 group-hover:opacity-100" 
                      onError={(e) => { e.target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect width='18' height='18' x='3' y='3' rx='2' ry='2'%3E%3C/rect%3E%3C/svg%3E"; }}
                    />
                    <span className="text-[9px] mt-1 text-gray-500 font-medium truncate w-full px-1 text-center">{item}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* メインキャンバス */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/90 backdrop-blur-xl border-b border-gray-200 px-6 flex items-center justify-between z-10">
          <input 
            value={projectName} 
            onChange={e => setProjectName(e.target.value)}
            className="text-lg font-bold bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none transition-all px-2 w-64"
          />
          
          <div className="flex items-center gap-2">
            <div className="bg-gray-100 p-1 rounded-lg flex mr-4">
              <button onClick={() => applyAutoLayout('arc')} className="px-3 py-1.5 text-xs font-bold rounded-md hover:bg-white hover:shadow-sm transition">おわん型</button>
              <button onClick={() => applyAutoLayout('line')} className="px-3 py-1.5 text-xs font-bold rounded-md hover:bg-white hover:shadow-sm transition">直線</button>
            </div>
            
            <button onClick={() => handleExport('JPG')} className="btn-export">JPG</button>
            <button onClick={() => handleExport('PDF')} className="btn-export">PDF</button>
            <button onClick={() => handleExport('PPTX')} className="btn-export">PPTX</button>
            <button onClick={() => handleExport('EXCEL')} className="btn-export text-green-600">Excel集計</button>
            
            <button onClick={() => setShowSettings(true)} className="p-2 text-gray-400 hover:text-indigo-600 transition"><Settings size={20}/></button>
            <button className="ml-2 bg-indigo-600 text-white px-5 py-2 rounded-full text-sm font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition">
              保存
            </button>
          </div>
        </header>

        <div className="flex-1 p-12 overflow-auto bg-[#F2F2F7] flex justify-center items-center">
          <div className="bg-white shadow-[0_30px_60px_-12px_rgba(0,0,0,0.12)] border border-gray-100 rounded-sm">
            <Stage 
              width={1189} 
              height={841} 
              ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <Layer>
                {/* 一間グリッド */}
                {[...Array(20)].map((_, i) => (
                  <Line key={'v'+i} points={[i*90, 0, i*90, 841]} stroke="#F2F2F7" strokeWidth={1} />
                ))}
                {[...Array(15)].map((_, i) => (
                  <Line key={'h'+i} points={[0, i*90, 1189, i*90]} stroke="#F2F2F7" strokeWidth={1} />
                ))}

                {elements.map((el) => (
                  <SvgItem
                    key={el.id}
                    {...el}
                    isSelected={el.id === selectedId}
                    onSelect={() => setSelectedId(el.id)}
                    onChange={(newAttrs) => {
                      setElements(elements.map(item => item.id === el.id ? { ...item, ...newAttrs } : item));
                    }}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
        </div>

        {selectedId && (
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur-2xl px-6 py-3 rounded-full shadow-2xl border border-gray-200 flex items-center gap-6 animate-in fade-in slide-in-from-bottom-4">
            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Selected Object</span>
            <div className="h-4 w-px bg-gray-200"></div>
            <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="text-red-500 hover:bg-red-50 p-2 rounded-full transition"><Trash2 size={20}/></button>
          </div>
        )}
      </main>

      {/* GitHub設定モーダル等は前回同様 */}
      <style>{`
        .btn-export { @apply px-3 py-2 text-xs font-bold text-gray-500 hover:bg-gray-100 rounded-lg transition; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #E5E5EA; border-radius: 10px; }
      `}</style>
    </div>
  );
}