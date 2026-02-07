import React, { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Toolbar from './components/Toolbar';
import CanvasArea from './components/CanvasArea';
import { exportToPPTX, exportToExcel, exportToPDF, exportToJPEG } from './utils/exporters';
import { saveProject, fetchProjects, loadProjectContent } from './utils/githubStorage';
import { Save, Download, Settings, Github, RefreshCw } from 'lucide-react';

export default function App() {
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [projectInfo, setProjectInfo] = useState({ id: uuidv4().slice(0,8), name: 'Untitled Project' });
  
  const [ghConfig, setGhConfig] = useState(JSON.parse(localStorage.getItem('ghConfig') || '{}'));
  const [showSettings, setShowSettings] = useState(false);
  const [savedProjects, setSavedProjects] = useState([]);

  const stageRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('ghConfig', JSON.stringify(ghConfig));
  }, [ghConfig]);

  // 要素追加
  const addElement = (props) => {
    setElements([...elements, { id: uuidv4(), x: 600, y: 400, rotation: 0, ...props }]);
  };

  const addText = () => {
    const text = prompt("テキストを入力してください", "Vn.1");
    if(text) addElement({ type: 'text', text });
  };

  // 画像インポート
  const handleImportImage = (e) => {
    const file = e.target.files[0];
    if(file){
      const reader = new FileReader();
      reader.onload = () => setBgImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // GitHub系アクション
  const handleSave = async () => {
    if(!ghConfig.token) return alert("GitHub設定を行ってください");
    const success = await saveProject(ghConfig, { ...projectInfo, elements, bgImage });
    if(success) { alert("保存しました！"); loadProjectList(); }
  };

  const loadProjectList = async () => {
    if(ghConfig.token) setSavedProjects(await fetchProjects(ghConfig));
  };

  const handleLoad = async (filename) => {
    const data = await loadProjectContent(ghConfig, filename);
    setProjectInfo({ id: data.id, name: data.name });
    setElements(data.elements || []);
    setBgImage(data.bgImage || null);
  };

  return (
    <div className="flex flex-col h-screen text-slate-800 font-sans">
      {/* ヘッダー */}
      <header className="h-16 bg-white border-b flex items-center justify-between px-6 shadow-sm z-20">
        <div className="flex items-center gap-4">
          <div className="bg-indigo-600 text-white p-2 rounded">OrchMaster</div>
          <input 
            value={projectInfo.name} 
            onChange={e=>setProjectInfo({...projectInfo, name: e.target.value})}
            className="text-lg font-bold border-b border-transparent hover:border-slate-300 focus:border-indigo-500 outline-none px-2"
          />
        </div>
        
        <div className="flex items-center gap-2">
          {/* Export Menu */}
          <div className="flex bg-slate-100 rounded p-1 gap-1">
            <button onClick={() => exportToPPTX(stageRef, projectInfo.name)} className="btn-sm">PPTX</button>
            <button onClick={() => exportToExcel(elements, projectInfo.name)} className="btn-sm">Excel</button>
            <button onClick={() => exportToPDF(stageRef, projectInfo.name)} className="btn-sm">PDF</button>
            <button onClick={() => exportToJPEG(stageRef, projectInfo.name)} className="btn-sm">JPG</button>
          </div>

          <div className="h-6 w-px bg-slate-300 mx-2"></div>

          <button onClick={handleSave} className="btn-primary bg-green-600 hover:bg-green-700">
            <Save size={16}/> Save
          </button>
          <button onClick={() => setShowSettings(true)} className="btn-icon">
            <Settings size={20}/>
          </button>
        </div>
      </header>

      {/* メイン画面 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左：ツールバー + プロジェクトリスト */}
        <div className="flex flex-col border-r bg-white">
            <Toolbar onAddElement={addElement} onImportImage={handleImportImage} onAddText={addText} />
            
            {/* 簡易プロジェクトローダー */}
            <div className="p-4 border-t bg-slate-50 flex-1 overflow-y-auto w-72">
               <div className="flex justify-between items-center mb-2">
                 <h4 className="text-xs font-bold text-slate-500">GitHub Projects</h4>
                 <button onClick={loadProjectList}><RefreshCw size={12}/></button>
               </div>
               <ul className="space-y-1">
                 {savedProjects.map(p => (
                   <li key={p.name} onClick={() => handleLoad(p.name)} className="text-xs cursor-pointer hover:text-indigo-600 truncate p-1">
                     {p.name.replace('.json','')}
                   </li>
                 ))}
               </ul>
            </div>
        </div>

        {/* 右：キャンバス */}
        <CanvasArea 
          stageRef={stageRef} 
          elements={elements} 
          setElements={setElements} 
          bgImage={bgImage} 
          selectedId={selectedId} 
          selectElement={setSelectedId} 
        />
      </div>

      {/* GitHub設定モーダル */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg w-96 shadow-xl">
            <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Github/> GitHub Config</h3>
            <div className="space-y-3">
              <input placeholder="Owner (User Name)" className="input" value={ghConfig.owner||''} onChange={e=>setGhConfig({...ghConfig, owner: e.target.value})} />
              <input placeholder="Repository Name" className="input" value={ghConfig.repo||''} onChange={e=>setGhConfig({...ghConfig, repo: e.target.value})} />
              <input type="password" placeholder="Token (repo scope)" className="input" value={ghConfig.token||''} onChange={e=>setGhConfig({...ghConfig, token: e.target.value})} />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowSettings(false)} className="px-4 py-2 text-slate-500">Close</button>
              <button onClick={() => { loadProjectList(); setShowSettings(false); }} className="px-4 py-2 bg-indigo-600 text-white rounded">Connect</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-sm { @apply px-3 py-1 text-xs font-bold text-slate-600 hover:bg-white hover:text-indigo-600 rounded transition; }
        .btn-primary { @apply flex items-center gap-2 px-4 py-2 text-white rounded shadow hover:shadow-md transition text-sm font-bold; }
        .btn-icon { @apply p-2 text-slate-500 hover:bg-slate-100 rounded-full transition; }
        .input { @apply w-full border border-slate-300 rounded px-3 py-2 text-sm focus:border-indigo-500 outline-none; }
      `}</style>
    </div>
  );
}