import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Transformer, Line, Rect } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import { 
  Save, Download, Trash2, Layers, MoveUp, MoveDown, 
  ChevronRight, RefreshCw, Layout, Search 
} from 'lucide-react';

// --- カテゴリ定義 ---
const CATEGORIES = [
  "楽器", "人間・譜面台・椅子", "舞台", "音響", 
  "音響結線図", "照明", "映像", "コンピューター", "記事"
];

// --- SVGアイテムコンポーネント ---
const SvgElement = ({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(`/svg/${data.folder}/${data.type}.svg`);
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
        id={data.id}
        x={data.x} y={data.y}
        rotation={data.rotation}
        ref={shapeRef}
        draggable
        onClick={onSelect}
        onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          onChange({ ...data, x: node.x(), y: node.y(), rotation: node.rotation() });
        }}
      >
        {img ? (
          <KonvaImage image={img} width={40} height={40} offsetX={20} offsetY={20} />
        ) : (
          <Rect width={30} height={30} fill="#E2E8F0" offsetX={15} offsetY={15} cornerRadius={4} />
        )}
      </Group>
      {isSelected && <Transformer ref={trRef} rotateEnabled={true} />}
    </>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("名称未設定の配置図");
  const stageRef = useRef(null);

  // プロジェクト一覧読み込み
  const fetchList = async () => {
    const res = await fetch('/api/list');
    if (res.ok) setProjects(await res.json());
  };

  useEffect(() => { fetchList(); }, []);

  // 重ね順の操作
  const moveZIndex = (direction) => {
    if (!selectedId) return;
    const index = elements.findIndex(el => el.id === selectedId);
    const newElements = [...elements];
    if (direction === 'up' && index < elements.length - 1) {
      [newElements[index], newElements[index + 1]] = [newElements[index + 1], newElements[index]];
    } else if (direction === 'down' && index > 0) {
      [newElements[index], newElements[index - 1]] = [newElements[index - 1], newElements[index]];
    }
    setElements(newElements);
  };

  // 保存処理
  const handleSave = async () => {
    const res = await fetch('/api/save', {
      method: 'POST',
      body: JSON.stringify({ id: currentId, name: projectName, elements })
    });
    if (res.ok) {
      alert("保存完了しました。");
      fetchList();
    }
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-[#1E293B] font-sans overflow-hidden">
      {/* 左サイドバー: 楽器・備品リスト */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-sm">
        <div className="p-6 border-b flex items-center gap-3 bg-white">
          <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-lg shadow-indigo-100"><Layout size={20}/></div>
          <h1 className="font-black text-xl tracking-tight">StageMaster</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          {CATEGORIES.map(cat => (
            <details key={cat} className="group" open={cat === "楽器"}>
              <summary className="flex items-center justify-between cursor-pointer list-none p-2 hover:bg-slate-50 rounded-lg transition">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{cat}</span>
                <ChevronRight size={14} className="group-open:rotate-90 transition-transform text-slate-400" />
              </summary>
              <div className="grid grid-cols-4 gap-2 mt-2 px-1">
                {/* SVGの一覧。実際には各フォルダ内のリストをここに展開します。
                  例として、椅子、譜面台、楽器アイコンなどをループで表示。
                */}
                {["item1", "item2", "item3", "item4"].map(type => (
                  <button 
                    key={type}
                    onClick={() => setElements([...elements, { id: uuidv4(), folder: cat, type, x: 500, y: 400, rotation: 0 }])}
                    className="aspect-square bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-center hover:bg-indigo-50 hover:border-indigo-200 transition-all active:scale-90"
                  >
                    <img src={`/svg/${cat}/${type}.svg`} className="w-8 h-8 opacity-70" onError={e => e.target.style.display='none'} />
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>

        {/* 保存済みリスト */}
        <div className="p-4 border-t bg-slate-50 h-48 overflow-y-auto text-xs">
          <div className="flex justify-between items-center mb-2 font-bold text-slate-400 uppercase tracking-tighter">
            <span>Saved Projects</span>
            <button onClick={fetchList}><RefreshCw size={12}/></button>
          </div>
          <div className="space-y-1">
            {projects.map(p => (
              <button key={p.name} className="w-full text-left p-2 hover:bg-white rounded border border-transparent hover:border-slate-200 truncate transition">
                {p.name.replace('.json', '')}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* メインキャンバス */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200 px-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-4">
            <input 
              value={projectName} onChange={e => setProjectName(e.target.value)}
              className="text-lg font-bold bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-64 px-1"
            />
            <span className="text-[10px] bg-slate-100 px-2 py-1 rounded text-slate-400">ID: {currentId}</span>
          </div>

          <div className="flex items-center gap-3">
            {selectedId && (
              <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1 mr-4">
                <button onClick={() => moveZIndex('up')} className="p-1.5 hover:bg-white rounded transition" title="前面へ"><MoveUp size={16}/></button>
                <button onClick={() => moveZIndex('down')} className="p-1.5 hover:bg-white rounded transition" title="背面へ"><MoveDown size={16}/></button>
                <div className="w-px h-4 bg-slate-300 mx-1"></div>
                <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="p-1.5 hover:bg-red-50 text-red-500 rounded transition"><Trash2 size={16}/></button>
              </div>
            )}
            <button onClick={handleSave} className="bg-indigo-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition active:scale-95 flex items-center gap-2">
              <Save size={16}/> 保存
            </button>
          </div>
        </header>

        <div className="flex-1 p-10 bg-[#F1F5F9] flex justify-center items-center overflow-auto custom-scrollbar">
          <div className="bg-white shadow-2xl border border-slate-200 rounded-sm">
            <Stage 
              width={1189} height={841} ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <Layer>
                {/* 背景グリッド */}
                {[...Array(30)].map((_, i) => <Line key={i} points={[i*50, 0, i*50, 841]} stroke="#F1F5F9" strokeWidth={1} />)}
                {[...Array(20)].map((_, i) => <Line key={i} points={[0, i*50, 1189, i*50]} stroke="#F1F5F9" strokeWidth={1} />)}
                
                {elements.map((el) => (
                  <SvgElement
                    key={el.id} data={el} isSelected={el.id === selectedId}
                    onSelect={() => setSelectedId(el.id)}
                    onChange={(newData) => setElements(elements.map(item => item.id === el.id ? newData : item))}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
        </div>
      </main>
    </div>
  );
}