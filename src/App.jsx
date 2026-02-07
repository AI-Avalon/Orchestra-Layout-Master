import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Transformer, Line, Rect } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import { 
  Save, Trash2, MoveUp, MoveDown, ChevronRight, RefreshCw, Layout, Search, FolderOpen 
} from 'lucide-react';

// --- 1. SVG画像の自動読み込みロジック ---
// src/assets/svg 以下のすべての.svgを取得します
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });

// パスからカテゴリとファイル名を抽出して整理する関数
const parseSvgStructure = () => {
  const structure = {};
  
  Object.keys(svgModules).forEach((path) => {
    // パス例: /src/assets/svg/映像/カメラA.svg
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', ''); // "カメラA"
    const folderName = parts.pop(); // "映像"

    if (!structure[folderName]) {
      structure[folderName] = [];
    }
    // 日本語ファイル名もそのまま扱えます
    structure[folderName].push({
      name: decodeURIComponent(fileName),
      src: svgModules[path] // 実際の画像URL
    });
  });
  return structure;
};

// --- SVG描画用コンポーネント ---
const SvgElement = ({ data, isSelected, onSelect, onChange }) => {
  // 画像URLを直接渡す形に変更
  const [img] = useImage(data.src);
  const shapeRef = useRef();
  const trRef = useRef();

  useEffect(() => {
    if (isSelected && trRef.current) {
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
        scaleX={data.scaleX || 1}
        scaleY={data.scaleY || 1}
        ref={shapeRef}
        draggable
        onClick={onSelect}
        onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          onChange({ 
            ...data, 
            x: node.x(), y: node.y(), 
            rotation: node.rotation(),
            scaleX: node.scaleX(),
            scaleY: node.scaleY()
          });
        }}
      >
        {img ? (
          <KonvaImage image={img} width={50} height={50} offsetX={25} offsetY={25} />
        ) : (
          // 読み込み中のプレースホルダー
          <Rect width={40} height={40} fill="#f0f0f0" stroke="#ccc" offsetX={20} offsetY={20} />
        )}
      </Group>
      {isSelected && <Transformer ref={trRef} boundBoxFunc={(oldBox, newBox) => (newBox.width < 5 ? oldBox : newBox)} />}
    </>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("名称未設定の配置図");
  
  // 自動生成されたアセットリスト
  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);

  // --- API連携 (保存・読み込み) ---
  const fetchList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjects(await res.json());
    } catch (e) { console.error("API Error:", e); }
  };
  useEffect(() => { fetchList(); }, []);

  const handleSave = async () => {
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        body: JSON.stringify({ id: currentId, name: projectName, elements })
      });
      if (res.ok) { alert("保存しました"); fetchList(); }
      else { alert("保存に失敗しました。設定を確認してください。"); }
    } catch (e) { alert("エラーが発生しました"); }
  };

  const loadProject = async (fileName) => {
    // ここで実際に読み込むAPIを追加実装、またはJSONパースロジック
    // 今回は簡易的にalertのみ
    alert(`プロジェクト ${fileName} を読み込むロジックを実装してください`);
  };

  // --- 編集機能 ---
  const moveZIndex = (dir) => {
    if (!selectedId) return;
    const idx = elements.findIndex(e => e.id === selectedId);
    if (idx === -1) return;
    const newEls = [...elements];
    
    if (dir === 'up' && idx < newEls.length - 1) {
      [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    } else if (dir === 'down' && idx > 0) {
      [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    } else if (dir === 'top') {
      const item = newEls.splice(idx, 1)[0];
      newEls.push(item);
    } else if (dir === 'bottom') {
      const item = newEls.splice(idx, 1)[0];
      newEls.unshift(item);
    }
    setElements(newEls);
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* 左サイドバー: 自動生成メニュー */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-lg z-20">
        <div className="p-5 border-b flex items-center gap-3 bg-white">
          <div className="bg-indigo-600 p-2 rounded text-white"><Layout size={20}/></div>
          <h1 className="font-bold text-lg tracking-tight">StageMaster Pro</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
          {Object.keys(assets).length === 0 && (
            <div className="text-xs text-red-500 p-4 border border-red-200 bg-red-50 rounded">
              画像が見つかりません。<br/>src/assets/svg フォルダを確認してください。
            </div>
          )}

          {Object.entries(assets).map(([folderName, items]) => (
            <details key={folderName} className="group" open={folderName === "映像"}>
              <summary className="flex items-center justify-between cursor-pointer list-none px-3 py-2 hover:bg-slate-100 rounded-lg transition select-none">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                  <FolderOpen size={14} className="text-indigo-500"/> {folderName}
                </span>
                <ChevronRight size={14} className="group-open:rotate-90 transition-transform text-slate-400" />
              </summary>
              
              <div className="grid grid-cols-3 gap-2 mt-2 pl-2">
                {items.map((item) => (
                  <button 
                    key={item.name}
                    title={item.name}
                    onClick={() => setElements([...elements, { 
                      id: uuidv4(), 
                      type: item.name, 
                      src: item.src, // URLを直接保持
                      folder: folderName,
                      x: 600, y: 450, rotation: 0 
                    }])}
                    className="aspect-square flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded hover:bg-indigo-50 hover:border-indigo-300 transition group/btn"
                  >
                    <img src={item.src} alt={item.name} className="w-8 h-8 object-contain mb-1" />
                    <span className="text-[9px] text-slate-500 truncate w-full px-1 text-center group-hover/btn:text-indigo-600">
                      {item.name.length > 5 ? item.name.slice(0,5)+'..' : item.name}
                    </span>
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>

        {/* プロジェクトリスト */}
        <div className="h-1/4 border-t border-slate-200 bg-slate-50 p-4 overflow-y-auto">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Cloud Projects</span>
            <button onClick={fetchList}><RefreshCw size={12} className="text-slate-400 hover:text-indigo-600"/></button>
          </div>
          {projects.map(p => (
            <button key={p.name} onClick={() => loadProject(p.name)} className="w-full text-left text-xs p-2 mb-1 bg-white border border-slate-200 rounded hover:border-indigo-400 transition truncate">
              {p.name.replace('.json','')}
            </button>
          ))}
        </div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 bg-white/90 backdrop-blur-sm border-b border-slate-200 px-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <input 
              value={projectName} onChange={e => setProjectName(e.target.value)}
              className="text-lg font-bold bg-transparent border-b-2 border-transparent focus:border-indigo-500 outline-none w-64"
            />
            <span className="text-[10px] bg-slate-200 px-2 py-1 rounded text-slate-500 font-mono">{currentId}</span>
          </div>

          <div className="flex items-center gap-2">
            {selectedId && (
              <div className="flex bg-slate-100 p-1 rounded-lg mr-4 animate-in fade-in">
                <button onClick={() => moveZIndex('bottom')} className="p-2 hover:bg-white rounded" title="最背面"><MoveDown size={14} className="rotate-180 text-slate-400"/></button>
                <button onClick={() => moveZIndex('down')} className="p-2 hover:bg-white rounded" title="背面"><MoveDown size={14}/></button>
                <button onClick={() => moveZIndex('up')} className="p-2 hover:bg-white rounded" title="前面"><MoveUp size={14}/></button>
                <button onClick={() => moveZIndex('top')} className="p-2 hover:bg-white rounded" title="最前面"><MoveUp size={14} className="rotate-180 text-slate-400"/></button>
                <div className="w-px bg-slate-300 mx-1"></div>
                <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="p-2 hover:bg-red-100 text-red-500 rounded"><Trash2 size={14}/></button>
              </div>
            )}
            <button onClick={handleSave} className="bg-indigo-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg hover:bg-indigo-700 transition flex items-center gap-2">
              <Save size={16}/> 保存
            </button>
          </div>
        </header>

        <div className="flex-1 bg-[#F1F5F9] p-8 flex justify-center items-center overflow-auto custom-scrollbar">
          <div className="bg-white shadow-2xl border border-slate-200">
            <Stage 
              width={1189} height={841} ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <Layer>
                {/* 背景グリッド */}
                {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f1f5f9" strokeWidth={1}/>)}
                {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f1f5f9" strokeWidth={1}/>)}
                
                {elements.map((el) => (
                  <SvgElement
                    key={el.id}
                    data={el}
                    isSelected={el.id === selectedId}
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
      `}</style>
    </div>
  );
}