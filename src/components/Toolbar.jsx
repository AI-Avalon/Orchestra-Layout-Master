import React, { useState } from 'react';
import { MousePointer2, Type, Grid, Circle, Minus, Image as ImageIcon } from 'lucide-react';
import { calculateArcPositions, calculateLinePositions } from '../utils/alignTools';
import { v4 as uuidv4 } from 'uuid';

export default function Toolbar({ onAddElement, onImportImage, onAddText }) {
  const [arcParams, setArcParams] = useState({ count: 10, radius: 300, start: 200, end: 340 });

  const handleAddArc = () => {
    const positions = calculateArcPositions(
      arcParams.count, arcParams.radius, arcParams.start, arcParams.end, 600, 400
    );
    positions.forEach(pos => {
      onAddElement({ type: 'chair', ...pos });
    });
  };

  return (
    <div className="w-72 bg-white border-r border-slate-300 flex flex-col h-full shadow-lg z-10">
      <div className="p-4 bg-slate-800 text-white font-bold">Toolbox</div>
      
      <div className="p-4 space-y-6 overflow-y-auto flex-1">
        
        {/* 基本ツール */}
        <section>
          <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Basic Items</h3>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => onAddElement({ type: 'chair' })} className="tool-btn">🪑 椅子</button>
            <button onClick={() => onAddElement({ type: 'stand' })} className="tool-btn">🎼 譜面台</button>
            <button onClick={() => onAddElement({ type: 'podium' })} className="tool-btn col-span-2">指揮台</button>
            <button onClick={onAddText} className="tool-btn col-span-2 flex items-center justify-center gap-2">
               <Type size={14}/> テキスト追加
            </button>
            <button onClick={() => onAddElement({ type: 'dotted-line' })} className="tool-btn col-span-2 flex items-center justify-center gap-2">
               <Minus size={14}/> 点線
            </button>
          </div>
        </section>

        {/* 自動配置ツール */}
        <section className="border-t pt-4">
          <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Auto Layout (おわん型)</h3>
          <div className="space-y-3 bg-slate-50 p-3 rounded border">
            <div>
              <label className="text-xs text-slate-600">個数: {arcParams.count}</label>
              <input type="range" min="1" max="24" value={arcParams.count} onChange={e=>setArcParams({...arcParams, count: Number(e.target.value)})} className="w-full"/>
            </div>
            <div>
              <label className="text-xs text-slate-600">半径: {arcParams.radius}</label>
              <input type="range" min="100" max="600" value={arcParams.radius} onChange={e=>setArcParams({...arcParams, radius: Number(e.target.value)})} className="w-full"/>
            </div>
            <button onClick={handleAddArc} className="w-full py-2 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-700">
              配置実行
            </button>
          </div>
        </section>

        {/* インポート */}
        <section className="border-t pt-4">
           <label className="w-full py-2 border-2 border-dashed border-slate-300 rounded flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50">
             <ImageIcon size={20} className="text-slate-400 mb-1"/>
             <span className="text-xs text-slate-500">舞台図(画像/PDF)読込</span>
             <input type="file" accept="image/*" className="hidden" onChange={onImportImage} />
           </label>
        </section>

      </div>
      <style>{`
        .tool-btn { @apply p-2 bg-white border border-slate-200 rounded shadow-sm hover:bg-indigo-50 hover:border-indigo-300 text-sm transition text-slate-700; }
      `}</style>
    </div>
  );
}