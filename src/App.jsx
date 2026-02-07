import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Line, Rect } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Trash2, MoveUp, MoveDown, ChevronRight, RefreshCw, Layout, 
  FolderOpen, Upload, Download, FileText, Image as ImageIcon, Menu, X, Type, Search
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

// --- 2. アイテムコンポーネント (画像 & テキスト) ---
const StageElement = ({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();
  const trRef = useRef();

  // 画像サイズ計算（アスペクト比維持）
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

  // ダブルクリックでテキスト編集
  const handleDoubleClick = () => {
    if (data.type === 'text') {
      const newText = prompt("テキストを入力してください:", data.text);
      if (newText !== null) onChange({ ...data, text: newText });
    }
  };

  return (
    <React.Fragment>
      <Group
        id={data.id}
        x={data.x} y={data.y}
        rotation={data.rotation}
        scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
        ref={shapeRef}
        draggable
        onClick={onSelect}
        onTap={onSelect} // スマホ用
        onDblClick={handleDoubleClick}
        onDblTap={handleDoubleClick} // スマホ用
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
          <KonvaText 
            text={data.text} 
            fontSize={20} 
            fill="#333" 
            fontFamily="sans-serif"
            offsetX={data.text.length * 5} 
            offsetY={10} 
          />
        )}
      </Group>
      {isSelected && <Transformer ref={trRef} boundBoxFunc={(oldBox, newBox) => (newBox.width < 5 ? oldBox : newBox)} />}
    </React.Fragment>
  );
};

export default function App() {
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8)); // 初期ID
  const [inputLoadId, setInputLoadId] = useState(""); // 読み込み用ID入力
  const [projectName, setProjectName] = useState("名称未設定");
  const [isSidebarOpen, setSidebarOpen] = useState(false); // モバイル用メニュー開閉
  
  const assets = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);

  // --- API連携 (リスト取得) ---
  const fetchList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjects(await res.json());
    } catch (e) {}
  };
  useEffect(() => { fetchList(); }, []);

  // --- 保存機能 ---
  const handleSave = async () => {
    if (!confirm(`ID: ${currentId}\nこのIDで保存しますか？`)) return;
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) { alert("保存しました！"); fetchList(); }
      else { alert("保存エラー: Cloudflareの設定を確認してください"); }
    } catch (e) { alert("通信エラー"); }
  };

  // --- 読み込み機能 (リストから & ID指定) ---
  const loadProjectData = async (fileNameOrId) => {
    // ID入力の場合はファイル名形式に変換 (.jsonが付いてなければ付ける)
    let target = fileNameOrId;
    if (!target.endsWith('.json')) target += '.json';

    // Cloudflareの /api/load などを実装するか、listから探すのが一般的ですが
    // 今回は list から content を探す簡易実装、または raw.githubusercontent などを叩く想定
    // ※実運用では /api/load?file=xxx を作るのがベストです。
    // ここでは「リストにある」前提で簡易的なアラートにします
    
    alert(`読み込みロジック: ${target} をサーバーから取得して展開します。\n(API実装が必要です)`);
    
    // API実装例:
    /*
    const res = await fetch(`/api/load?file=${target}`);
    const data = await res.json();
    setCurrentId(data.id);
    setProjectName(data.name);
    setElements(data.elements);
    setBgImage(data.bgImage);
    */
    setSidebarOpen(false); // モバイルなら閉じる
  };

  const handleManualLoad = () => {
    if (!inputLoadId) return alert("IDを入力してください");
    loadProjectData(inputLoadId);
  };

  // --- テキスト追加 ---
  const addText = () => {
    const text = prompt("追加するテキスト:", "Text");
    if (text) {
      setElements([...elements, {
        id: uuidv4(), type: 'text', text, x: 600, y: 400, rotation: 0, scaleX: 1, scaleY: 1
      }]);
      setSidebarOpen(false);
    }
  };

  // --- その他機能 (画像追加, エクスポート, Z順序) ---
  const addImage = (item, folder) => {
    setElements([...elements, {
      id: uuidv4(), type: 'image', src: item.src, folder, name: item.name,
      x: 600, y: 450, rotation: 0, scaleX: 1, scaleY: 1
    }]);
    if (window.innerWidth < 768) setSidebarOpen(false); // スマホなら閉じる
  };

  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setBgImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleExport = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${currentId}`;
    setSelectedId(null);
    setTimeout(() => {
      if (type === 'JPG') {
        const link = document.createElement('a');
        link.download = `${fileName}.jpg`;
        link.href = stage.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg' });
        link.click();
      } else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [1189, 841]);
        doc.addImage(stage.toDataURL({ pixelRatio: 2 }), 'PNG', 0, 0, 1189, 841);
        doc.save(`${fileName}.pdf`);
      } else if (type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        slide.addText(projectName, { x:0.5, y:0.5, fontSize:18 });
        slide.addImage({ data: stage.toDataURL({ pixelRatio: 2 }), x:0.5, y:1, w:9, h:5.5 });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      } else if (type === 'EXCEL') {
        const summary = elements.reduce((acc, el) => {
          const key = el.type === 'text' ? 'テキスト' : `${el.folder}/${el.name}`;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
        const ws = XLSX.utils.json_to_sheet(Object.entries(summary).map(([k, v]) => ({ "品目": k, "数量": v })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "List");
        XLSX.writeFile(wb, `${fileName}.xlsx`);
      }
    }, 100);
  };

  const moveZ = (dir) => {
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
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* モバイル用ヘッダー (ハンバーガーメニュー) */}
      <div className="md:hidden h-14 bg-white border-b flex items-center justify-between px-4 z-50">
        <h1 className="font-bold text-lg">StagePro</h1>
        <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="p-2 bg-slate-100 rounded">
          {isSidebarOpen ? <X size={20}/> : <Menu size={20}/>}
        </button>
      </div>

      {/* サイドバー (スマホではオーバーレイ、PCでは常時表示) */}
      <aside className={`
        fixed md:static inset-0 z-40 bg-white md:w-80 border-r border-slate-200 flex flex-col shadow-xl transition-transform duration-300
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* PC用ロゴ */}
        <div className="hidden md:flex p-4 border-b items-center gap-2 bg-white">
          <div className="bg-indigo-600 p-1.5 rounded text-white"><Layout size={18}/></div>
          <h1 className="font-bold text-base">StageMaster Pro</h1>
        </div>

        {/* ID読み込みエリア */}
        <div className="p-3 border-b bg-slate-50">
          <div className="flex gap-1 mb-2">
            <input 
              value={inputLoadId} onChange={e => setInputLoadId(e.target.value)}
              placeholder="IDを入力して読込" 
              className="w-full text-xs p-2 border rounded"
            />
            <button onClick={handleManualLoad} className="bg-indigo-600 text-white p-2 rounded"><Search size={14}/></button>
          </div>
          <div className="max-h-24 overflow-y-auto space-y-1">
            {projects.map(p => (
               <button key={p.name} onClick={() => loadProjectData(p.name)} className="block w-full text-left text-[10px] truncate px-2 py-1 bg-white border rounded hover:border-indigo-500">
                 {p.name}
               </button>
            ))}
          </div>
        </div>

        {/* アセットリスト */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {/* テキスト追加ボタン */}
          <button onClick={addText} className="w-full py-2 bg-indigo-50 border border-indigo-200 rounded text-indigo-700 font-bold text-xs flex items-center justify-center gap-2 mb-2">
            <Type size={14}/> テキストを追加
          </button>

          {Object.entries(assets).map(([folderName, items]) => (
            <details key={folderName} className="group">
              <summary className="flex items-center justify-between cursor-pointer p-2 hover:bg-slate-100 rounded transition select-none">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                  <FolderOpen size={14} className="text-indigo-500"/> {folderName}
                </span>
                <ChevronRight size={14} className="group-open:rotate-90 transition-transform text-slate-400" />
              </summary>
              <div className="grid grid-cols-3 gap-2 mt-1 pl-2 pb-2">
                {items.map((item) => (
                  <button 
                    key={item.name}
                    onClick={() => addImage(item, folderName)}
                    className="aspect-square flex flex-col items-center justify-center bg-slate-50 border rounded hover:border-indigo-400 overflow-hidden p-1"
                  >
                    <img src={item.src} className="w-full h-8 object-contain mb-1" />
                    <span className="text-[8px] truncate w-full text-center">{item.name}</span>
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>

        {/* インポートエリア */}
        <div className="p-3 border-t bg-slate-50">
          <label className="flex items-center justify-center gap-2 w-full py-2 bg-white border border-dashed rounded cursor-pointer hover:bg-indigo-50">
            <Upload size={14}/>
            <span className="text-xs font-bold">背景画像読込</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
          </label>
        </div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative h-full">
        {/* ツールバー (PC/Mobile共通) */}
        <header className="h-auto py-2 bg-white border-b px-4 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <input 
              value={projectName} onChange={e => setProjectName(e.target.value)}
              className="text-lg font-bold bg-transparent border-b focus:border-indigo-500 outline-none w-full md:w-64"
              placeholder="プロジェクト名"
            />
            <span className="text-[10px] bg-slate-100 px-2 rounded text-slate-400 font-mono whitespace-nowrap">ID: {currentId}</span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-hide">
            <div className="flex bg-slate-100 rounded-lg p-1 mr-2 shrink-0">
               <button onClick={() => handleExport('JPG')} className="btn-icon"><ImageIcon size={16}/></button>
               <button onClick={() => handleExport('PDF')} className="btn-icon"><FileText size={16}/></button>
               <button onClick={() => handleExport('PPTX')} className="btn-icon"><Download size={16}/></button>
               <button onClick={() => handleExport('EXCEL')} className="btn-icon text-green-600"><FileText size={16}/></button>
            </div>
            
            {selectedId && (
              <div className="flex bg-slate-100 p-1 rounded-lg mr-2 shrink-0 animate-in fade-in">
                <button onClick={() => moveZ('bottom')} className="btn-icon"><MoveDown size={16} className="rotate-180 text-slate-400"/></button>
                <button onClick={() => moveZ('down')} className="btn-icon"><MoveDown size={16}/></button>
                <button onClick={() => moveZ('up')} className="btn-icon"><MoveUp size={16}/></button>
                <button onClick={() => moveZ('top')} className="btn-icon"><MoveUp size={16} className="rotate-180 text-slate-400"/></button>
                <div className="w-px bg-slate-300 mx-1"></div>
                <button onClick={() => setElements(elements.filter(e => e.id !== selectedId))} className="btn-icon text-red-500"><Trash2 size={16}/></button>
              </div>
            )}
            
            <button onClick={handleSave} className="bg-indigo-600 text-white px-4 py-1.5 rounded-full text-sm font-bold shadow hover:bg-indigo-700 shrink-0 flex items-center gap-1">
              <Save size={14}/> <span className="hidden md:inline">保存</span>
            </button>
          </div>
        </header>

        {/* キャンバス */}
        <div className="flex-1 bg-[#F1F5F9] overflow-auto flex justify-center items-start pt-8 md:items-center">
          <div className="bg-white shadow-2xl border border-slate-200 relative shrink-0">
            <Stage 
              width={1189} height={841} ref={stageRef}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
              onTouchStart={(e) => e.target === e.target.getStage() && setSelectedId(null)} // スマホ対応
            >
              <Layer>
                {bgImage && <KonvaImage image={useImage(bgImage)[0]} width={1189} height={841} opacity={0.5} listening={false}/>}
                
                {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,841]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,1189,i*50]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}

                {elements.map((el) => (
                  <StageElement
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
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
        .btn-icon { @apply p-2 hover:bg-white rounded transition text-slate-500; }
        .scrollbar-hide::-webkit-scrollbar { display: none; } /* モバイルツールバー用 */
      `}</style>
    </div>
  );
}