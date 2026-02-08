import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Line, Rect, Circle, Arrow, Star } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { 
  Save, Trash2, MoveUp, MoveDown, Layout, FolderOpen, 
  Download, FileText, Image as ImageIcon, Type, Search, 
  Copy, Check, Share2, Monitor, Grid, Upload, Users, X, 
  Plus, Layers, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, 
  MousePointer2, CheckSquare, Link, List, AlertTriangle,
  AlignStartVertical, AlignCenterHorizontal, RotateCw, Music,
  AlignLeft, AlignRight, AlignTop, AlignBottom, 
  AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter,
  MoreHorizontal, Settings, RefreshCw, Wand2
} from 'lucide-react';

/**
 * ============================================================================
 * 1. 定数・ユーティリティ・データ定義
 * ============================================================================
 */

// A4サイズ定義 (px @ 96dpi, 1122x793 or similar. Here we use standard Konva sizing)
const STAGE_WIDTH = 1189;
const STAGE_HEIGHT = 841;
const GRID_SIZE = 50;

// SVG画像の自動読み込み (Vite glob import)
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });

// パス解析 & 構造化データの生成
const parseSvgStructure = () => {
  const structure = {};
  const flatList = [];

  Object.keys(svgModules).forEach((path) => {
    // 例: /src/assets/svg/楽器/ピアノ.svg
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', '');
    const folderName = parts.pop();
    const src = svgModules[path];

    // サイドバー用階層データ
    if (!structure[folderName]) structure[folderName] = [];
    structure[folderName].push({ name: decodeURIComponent(fileName), src });

    // 検索用フラットデータ
    flatList.push({ 
      name: decodeURIComponent(fileName), 
      folder: folderName, 
      src 
    });
  });
  return { structure, flatList };
};

/**
 * ============================================================================
 * 2. 独立コンポーネント群 (パフォーマンスと安定性のため分離)
 * ============================================================================
 */

// 背景画像コンポーネント (エラーハンドリング付き)
const BackgroundLayer = ({ src, opacity }) => {
  const [image] = useImage(src);
  if (!src || !image) return null;
  return (
    <KonvaImage 
      image={image} 
      width={STAGE_WIDTH} 
      height={STAGE_HEIGHT} 
      opacity={opacity} 
      listening={false} // 操作の邪魔にならないように
    />
  );
};

// アイテムコンポーネント (画像、テキスト、図形)
const StageItem = ({ data, isSelected, onSelect, onChange }) => {
  const [img, status] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();

  // 読み込み完了時のサイズ計算
  let width = 50, height = 50;
  if (data.type === 'image' && img) {
    const maxSize = 80;
    const ratio = img.width / img.height;
    if (ratio >= 1) { width = maxSize; height = maxSize / ratio; } 
    else { height = maxSize; width = maxSize * ratio; }
  }

  // ダブルクリックで編集
  const handleDblClick = () => {
    if (data.type === 'text') {
      const text = prompt("テキストを編集:", data.text);
      if (text !== null) onChange({ ...data, text });
    } else {
      const label = prompt("ラベルを入力 (空欄で削除):", data.label || "");
      if (label !== null) onChange({ ...data, label });
    }
  };

  return (
    <Group
      id={data.id}
      x={data.x} y={data.y}
      rotation={data.rotation || 0}
      scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
      ref={shapeRef}
      draggable
      onClick={(e) => { e.cancelBubble = true; onSelect(e); }}
      onTap={(e) => { e.cancelBubble = true; onSelect(e); }}
      onDblClick={handleDblClick} onDblTap={handleDblClick}
      onDragEnd={(e) => onChange({ ...data, x: e.target.x(), y: e.target.y() })}
      onTransformEnd={() => {
        const node = shapeRef.current;
        onChange({ 
          ...data, 
          x: node.x(), y: node.y(), 
          rotation: node.rotation(), 
          scaleX: node.scaleX(), scaleY: node.scaleY() 
        });
      }}
    >
      {/* 中身の描画 */}
      {data.type === 'image' ? (
        <>
          {img ? (
            <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} />
          ) : (
            // 画像ロード前やエラー時の代替表示
            <Group>
              <Rect width={40} height={40} fill="#f1f5f9" stroke="#94a3b8" offsetX={20} offsetY={20} cornerRadius={4}/>
              <KonvaText text={data.label || "IMG"} fontSize={10} align="center" width={40} offsetX={20} offsetY={-5} />
            </Group>
          )}
          {data.label && (
            <KonvaText 
              text={data.label} fontSize={14} fill="#2563eb" fontStyle="bold"
              offsetX={(data.label.length * 7) / 2} offsetY={-height/2 - 15}
              stroke="white" strokeWidth={0.5} listening={false}
            />
          )}
        </>
      ) : (
        <KonvaText 
          text={data.text} fontSize={data.fontSize || 24} 
          fill="#1e293b" fontFamily="sans-serif" 
          offsetX={(data.text.length * 12) / 2} offsetY={12}
        />
      )}
    </Group>
  );
};

/**
 * ============================================================================
 * 3. メインアプリケーション
 * ============================================================================
 */
export default function App() {
  // --- State Management ---
  const [elements, setElements] = useState([]);
  const [bgImage, setBgImage] = useState(null);
  const [bgOpacity, setBgOpacity] = useState(0.4);
  
  // 選択・操作状態
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectionBox, setSelectionBox] = useState(null);
  const [clipboard, setClipboard] = useState([]);
  
  // プロジェクト情報
  const [currentId, setCurrentId] = useState(uuidv4());
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  // UI状態制御
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  
  const [projectsList, setProjectsList] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [copied, setCopied] = useState(false);

  // 設定
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  // Refs
  const stageRef = useRef(null);
  const transformerRef = useRef(null);
  
  // データ読み込み
  const { structure: assets, flatList: allAssets } = useMemo(() => parseSvgStructure(), []);

  // --- 初期化処理: URLパラメータからの読み込み ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    if (urlId) {
      loadFromServer(urlId);
    } else {
      fetchProjectList();
    }
  }, []);

  // --- Transformer (選択枠) の同期 ---
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      const nodes = selectedIds.map(id => stageRef.current.findOne('#' + id)).filter(Boolean);
      transformerRef.current.nodes(nodes);
      transformerRef.current.getLayer().batchDraw();
    }
  }, [selectedIds, elements]);

  /**
   * ==========================================================================
   * 4. ロジック: スマート検索 & プリセット生成
   * ==========================================================================
   */
  
  // ファイル名から最適な画像を検索するロジック
  const findBestAsset = (keywords) => {
    // 全アセットからキーワードを含むものをフィルタ
    let candidates = allAssets.filter(asset => 
      keywords.some(k => asset.name.toLowerCase().includes(k.toLowerCase()) || asset.folder.includes(k))
    );
    
    // "上" (Top view) を含むものを最優先 (平面図には俯瞰が必要なため)
    const topView = candidates.find(c => c.name.includes('上') || c.name.includes('top'));
    if (topView) return topView.src;

    // 次点で "A" タイプ
    const typeA = candidates.find(c => c.name.includes('A'));
    if (typeA) return typeA.src;

    // なければ最初の候補
    return candidates.length > 0 ? candidates[0].src : null;
  };

  // プリセット適用関数
  const applyPreset = (type) => {
    const cx = STAGE_WIDTH / 2;
    const cy = STAGE_HEIGHT * 0.7; // 少し下寄り
    const newEls = [];

    // アセット検索 (見つからなければnull)
    const chairSrc = findBestAsset(['椅子', 'chair', 'seat']);
    const standSrc = findBestAsset(['譜面台', 'stand']);
    const timpSrc = findBestAsset(['ティンパニ', 'timpani']);
    const pianoSrc = findBestAsset(['ピアノ', 'piano']);

    // アイテム生成ヘルパー
    const add = (name, x, y, rot, src, label='') => {
      newEls.push({
        id: uuidv4(),
        type: src ? 'image' : 'text', // 画像がなければテキストで代用
        src: src,
        text: src ? null : name,      // 画像がない場合の文字
        label: label || name,
        x, y, rotation: rot,
        scaleX: 1, scaleY: 1
      });
    };

    if (type === 'orchestra') {
      // --- フルオーケストラ (2管編成基準) ---
      
      // 1. 弦5部 (扇形配置)
      const strings = [
        { name: '1st Vn', r: 250, start: 160, end: 230, count: 6 },
        { name: '2nd Vn', r: 350, start: 160, end: 230, count: 5 },
        { name: 'Va',     r: 350, start: 310, end: 380, count: 4 },
        { name: 'Vc',     r: 250, start: 310, end: 380, count: 4 },
        { name: 'Cb',     r: 450, start: 300, end: 360, count: 3 }
      ];
      strings.forEach(sec => {
        const step = (sec.end - sec.start) / (sec.count > 1 ? sec.count - 1 : 1);
        for(let i=0; i<sec.count; i++) {
          const rad = (sec.start + step * i) * Math.PI / 180;
          const x = cx + sec.r * Math.cos(rad);
          const y = cy + sec.r * Math.sin(rad) * 0.7;
          const rot = (sec.start + step * i) + 90;
          add('椅子', x, y, rot, chairSrc, sec.name);
          if(standSrc) add('譜面台', x - 20*Math.cos(rad), y - 20*Math.sin(rad), rot, standSrc);
        }
      });

      // 2. 木管 (雛壇1列目・2列目)
      for(let i=0; i<4; i++) { // Fl, Ob
        const x = cx - 100 + i * 66;
        const y = cy - 150;
        add('椅子', x, y, 0, chairSrc, ['Fl','Fl','Ob','Ob'][i]);
        if(standSrc) add('譜面台', x, y+30, 0, standSrc);
      }
      for(let i=0; i<4; i++) { // Cl, Fg
        const x = cx - 100 + i * 66;
        const y = cy - 220;
        add('椅子', x, y, 0, chairSrc, ['Cl','Cl','Fg','Fg'][i]);
        if(standSrc) add('譜面台', x, y+30, 0, standSrc);
      }

      // 3. 金管 & 打楽器
      for(let i=0; i<4; i++) { // Hr
        add('椅子', cx - 180 - i*50, cy - 200, 45, chairSrc, 'Hr');
      }
      for(let i=0; i<3; i++) { // Trp
        add('椅子', cx + 180 + i*50, cy - 200, -45, chairSrc, 'Trp');
      }
      if(timpSrc) add('Timp', cx, cy - 350, 0, timpSrc, 'Timp');

      // 指揮者
      add('Cond', cx, cy + 80, 0, null, 'Conductor');
    }
    else if (type === 'brassband') {
      // --- 吹奏楽 (小編成) ---
      const rows = [
        { r: 200, count: 8, name: 'Cl/Fl' },
        { r: 300, count: 10, name: 'Sax/Trp' },
        { r: 400, count: 12, name: 'Trb/Euph' }
      ];
      rows.forEach(row => {
        const start = 190, end = 350;
        const step = (end - start) / (row.count - 1);
        for(let i=0; i<row.count; i++) {
          const rad = (start + step*i) * Math.PI / 180;
          const x = cx + row.r * Math.cos(rad);
          const y = cy + row.r * Math.sin(rad) * 0.6;
          const rot = (start + step*i) + 90;
          add('椅子', x, y, rot, chairSrc, row.name);
          if(standSrc) add('譜面台', x-20*Math.cos(rad), y-20*Math.sin(rad), rot, standSrc);
        }
      });
      // 打楽器エリア
      add('Perc', cx - 300, cy - 100, 0, null, 'Percussion Area');
    }
    else if (type === 'bigband') {
      // --- ビッグバンド ---
      // Sax (前列)
      for(let i=0; i<5; i++) {
        add('Sax', cx - 160 + i*80, cy - 50, 0, chairSrc, 'Sax');
        if(standSrc) add('Stand', cx - 160 + i*80, cy - 20, 0, standSrc);
      }
      // Trb (中列)
      for(let i=0; i<4; i++) {
        add('Trb', cx - 120 + i*80, cy - 130, 0, chairSrc, 'Trb');
        if(standSrc) add('Stand', cx - 120 + i*80, cy - 100, 0, standSrc);
      }
      // Trp (後列)
      for(let i=0; i<4; i++) {
        add('Trp', cx - 120 + i*80, cy - 210, 0, chairSrc, 'Trp');
        if(standSrc) add('Stand', cx - 120 + i*80, cy - 180, 0, standSrc);
      }
      // リズム隊
      if(pianoSrc) add('Pf', cx - 400, cy, 0, pianoSrc, 'Pf');
      add('Dr', cx + 350, cy - 50, 0, null, 'Drums');
      add('Bs', cx + 450, cy, 0, chairSrc, 'Bass');
    }

    setElements(prev => [...prev, ...newEls]);
    setShowPresetMenu(false);
    setShowMobileMenu(false);
    setSuccessMsg(`${type} プリセットを配置しました`);
  };

  /**
   * ==========================================================================
   * 5. 操作ロジック: 選択・移動・整列
   * ==========================================================================
   */

  // 選択処理
  const handleSelect = (id) => {
    if (multiSelectMode) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  // ドラッグ完了時の処理 (グリッドスナップ)
  const handleDragEnd = (newData) => {
    let { x, y } = newData;
    if (snapToGrid) {
      x = Math.round(x / 50) * 50;
      y = Math.round(y / 50) * 50;
    }
    setElements(prev => prev.map(el => el.id === newData.id ? { ...newData, x, y } : el));
  };

  // 範囲選択 (ドラッグ)
  const handleStageMouseDown = (e) => {
    if (e.target !== e.target.getStage()) return;
    if (!multiSelectMode) setSelectedIds([]);
    const pos = e.target.getStage().getPointerPosition();
    setSelectionBox({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
  };

  const handleStageMouseMove = (e) => {
    if (!selectionBox) return;
    const pos = e.target.getStage().getPointerPosition();
    setSelectionBox({ ...selectionBox, x2: pos.x, y2: pos.y });
  };

  const handleStageMouseUp = () => {
    if (!selectionBox) return;
    const x1 = Math.min(selectionBox.x1, selectionBox.x2);
    const x2 = Math.max(selectionBox.x1, selectionBox.x2);
    const y1 = Math.min(selectionBox.y1, selectionBox.y2);
    const y2 = Math.max(selectionBox.y1, selectionBox.y2);
    
    // 小さすぎるドラッグは無視
    if (Math.abs(x2-x1) > 5 && Math.abs(y2-y1) > 5) {
      const found = elements.filter(el => el.x >= x1 && el.x <= x2 && el.y >= y1 && el.y <= y2).map(el => el.id);
      setSelectedIds(multiSelectMode ? [...new Set([...selectedIds, ...found])] : found);
    }
    setSelectionBox(null);
  };

  // 整列機能
  const alignElements = (type) => {
    if (selectedIds.length < 2) return;
    const targets = elements.filter(el => selectedIds.includes(el.id));
    
    if (type === 'top') {
      const val = Math.min(...targets.map(el => el.y));
      setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, y: val } : el));
    } else if (type === 'bottom') {
      const val = Math.max(...targets.map(el => el.y));
      setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, y: val } : el));
    } else if (type === 'left') {
      const val = Math.min(...targets.map(el => el.x));
      setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: val } : el));
    } else if (type === 'right') {
      const val = Math.max(...targets.map(el => el.x));
      setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: val } : el));
    } else if (type === 'distributeX') {
      const sorted = [...targets].sort((a,b) => a.x - b.x);
      const start = sorted[0].x;
      const end = sorted[sorted.length-1].x;
      const step = (end - start) / (sorted.length - 1);
      const newMap = new Map();
      sorted.forEach((el, i) => newMap.set(el.id, start + step * i));
      setElements(prev => prev.map(el => newMap.has(el.id) ? { ...el, x: newMap.get(el.id) } : el));
    } else if (type === 'distributeY') {
      const sorted = [...targets].sort((a,b) => a.y - b.y);
      const start = sorted[0].y;
      const end = sorted[sorted.length-1].y;
      const step = (end - start) / (sorted.length - 1);
      const newMap = new Map();
      sorted.forEach((el, i) => newMap.set(el.id, start + step * i));
      setElements(prev => prev.map(el => newMap.has(el.id) ? { ...el, y: newMap.get(el.id) } : el));
    }
  };

  // 回転機能
  const rotateSelected = (deg) => {
    setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, rotation: (el.rotation||0) + deg } : el));
  };

  // Z順序
  const moveZ = (dir) => {
    const targetId = selectedIds[selectedIds.length - 1]; if (!targetId) return;
    const idx = elements.findIndex(e => e.id === targetId); if (idx === -1) return;
    const newEls = [...elements];
    if (dir === 'up' && idx < newEls.length-1) [newEls[idx], newEls[idx+1]] = [newEls[idx+1], newEls[idx]];
    if (dir === 'down' && idx > 0) [newEls[idx], newEls[idx-1]] = [newEls[idx-1], newEls[idx]];
    setElements(newEls);
  };

  // 十字キー移動
  const moveSelection = (dx, dy) => {
    setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
  };

  /**
   * ==========================================================================
   * 6. サーバー連携 & ファイル処理
   * ==========================================================================
   */

  // 背景画像アップロード (FileReaderの安全利用)
  const handleBgImport = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setBgImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const saveToServer = async () => {
    if(!currentId) return alert("IDを入力してください");
    try {
      const res = await fetch('/api/save', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ id: currentId, name: projectName, elements, bgImage })
      });
      if (res.ok) {
        setSuccessMsg(`保存完了 (ID: ${currentId})`);
        const newUrl = `${window.location.pathname}?id=${currentId}`;
        window.history.pushState({ path: newUrl }, '', newUrl);
        fetchProjectList();
      } else {
        const err = await res.json();
        setErrorMsg(`保存失敗: ${err.error || "Unknown"}`);
      }
    } catch(e) { setErrorMsg("通信エラー"); }
  };

  const loadFromServer = async (targetId) => {
    if(!targetId) return;
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentId(data.id); setProjectName(data.name || "無題");
        setElements(data.elements || []); setBgImage(data.bgImage || null);
        setShowLoadModal(false);
        setSuccessMsg(`読み込み成功: ${data.name}`);
      } else setErrorMsg("プロジェクトが見つかりません");
    } catch (e) { setErrorMsg("読み込みエラー"); }
  };

  const fetchProjectList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjectsList(await res.json());
    } catch(e) {}
  };

  // URL共有
  const handleShare = () => {
    const url = `${window.location.origin}${window.location.pathname}?id=${currentId}`;
    navigator.clipboard.writeText(url);
    setSuccessMsg("共有URLをコピーしました！");
    setCopied(true);
    setTimeout(()=>setCopied(false), 2000);
  };

  // エクスポート (A4白紙付き)
  const handleExport = (type) => {
    const stage = stageRef.current;
    const fileName = `${projectName}_${currentId}`;
    setSelectedIds([]); setSelectionBox(null);

    setTimeout(() => {
      const dataURL = stage.toDataURL({ pixelRatio: 3, mimeType: type==='JPG'?'image/jpeg':'image/png', quality: 1 });

      if (type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        const pxToInch = 0.010416; // 96dpi
        
        // 白背景を追加
        slide.addShape(pptx.ShapeType.rect, { x:0, y:0, w:11.69, h:8.27, fill:'FFFFFF' });
        
        slide.addText(projectName, { x:0.2, y:0.2, fontSize:18 });

        // 要素を個別に配置
        elements.forEach(el => {
           const w = (el.type==='text'?100:80) * (el.scaleX||1) * pxToInch;
           const h = (el.type==='text'?30:80) * (el.scaleY||1) * pxToInch;
           const x = (el.x * pxToInch) - (w/2);
           const y = (el.y * pxToInch) - (h/2);
           
           if(el.type === 'image') {
             slide.addImage({ path: el.src, x, y, w, h, rotate: el.rotation||0 });
             if(el.label) slide.addText(el.label, { x, y:y+h, fontSize:9, color:'0000FF', align:'center' });
           } else {
             slide.addText(el.text, { x, y, fontSize:12, rotate:el.rotation||0 });
           }
        });
        pptx.writeFile({ fileName: `${fileName}.pptx` });
      } 
      else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [STAGE_WIDTH, STAGE_HEIGHT]);
        doc.addImage(dataURL, 'PNG', 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        doc.save(`${fileName}.pdf`);
      }
      else if (type === 'JPG') {
        const link = document.createElement('a'); link.download = `${fileName}.jpg`; link.href = dataURL; link.click();
      }
      setShowExportModal(false);
    }, 100);
  };

  /**
   * ==========================================================================
   * 7. キーボードショートカット
   * ==========================================================================
   */
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) { setElements(prev => prev.filter(el => !selectedIds.includes(el.id))); setSelectedIds([]); }
      }
      
      const step = e.shiftKey ? 10 : 1;
      const move = (dx, dy) => setElements(prev => prev.map(el => selectedIds.includes(el.id) ? { ...el, x: el.x + dx, y: el.y + dy } : el));
      
      if (e.key === 'ArrowUp') move(0, -step);
      if (e.key === 'ArrowDown') move(0, step);
      if (e.key === 'ArrowLeft') move(-step, 0);
      if (e.key === 'ArrowRight') move(step, 0);
      
      // Ctrl+C / Ctrl+V
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        const targets = elements.filter(el => selectedIds.includes(el.id));
        if (targets.length > 0) { setClipboard(targets); setSuccessMsg(`${targets.length}個コピー`); }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (clipboard.length > 0) {
          const newItems = clipboard.map(item => ({ ...item, id: uuidv4(), x: item.x + 20, y: item.y + 20 }));
          setElements(prev => [...prev, ...newItems]);
          setSelectedIds(newItems.map(i => i.id));
          setSuccessMsg('貼り付けました');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, elements, clipboard]);

  // --- アセットリストコンポーネント (サイドバー/モバイルメニュー共通) ---
  const AssetListContent = () => (
    <div className="space-y-4 pb-20 md:pb-0">
      {/* プリセットメニュー */}
      <div className="bg-slate-100 p-2 rounded-xl border border-slate-200">
        <button onClick={()=>setShowPresetMenu(!showPresetMenu)} className="w-full flex justify-between items-center text-sm font-bold text-slate-700 p-2 hover:bg-white rounded transition">
          <span className="flex items-center gap-2"><Music size={16}/> 自動配置プリセット</span>
          <ArrowDown size={14} className={`transition ${showPresetMenu ? 'rotate-180':''}`}/>
        </button>
        {showPresetMenu && (
          <div className="mt-2 space-y-1 pl-2 animate-in slide-in-from-top-2">
            <button onClick={()=>applyPreset('orchestra')} className="w-full text-left p-2 text-xs hover:bg-indigo-50 text-indigo-700 rounded">🎻 フルオーケストラ</button>
            <button onClick={()=>applyPreset('brassband')} className="w-full text-left p-2 text-xs hover:bg-orange-50 text-orange-700 rounded">🎺 吹奏楽 (小編成)</button>
            <button onClick={()=>applyPreset('bigband')} className="w-full text-left p-2 text-xs hover:bg-pink-50 text-pink-700 rounded">🎷 ビッグバンド</button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => {const t=prompt("テキスト:"); if(t) {setElements([...elements, {id:uuidv4(), type:'text', text:t, x:STAGE_WIDTH/2, y:STAGE_HEIGHT/2}]); setShowMobileMenu(false);}}} 
          className="py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-700 shadow transition">
          <Type size={16}/> 文字追加
        </button>
        <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-500 cursor-pointer hover:bg-slate-50 transition">
          <Upload size={16}/> 下絵読込
          <input type="file" accept="image/*" className="hidden" onChange={handleBgImport}/>
        </label>
      </div>

      {Object.entries(assets).map(([folder, items]) => (
        <details key={folder} className="group">
          <summary className="flex items-center justify-between cursor-pointer p-3 hover:bg-slate-50 rounded-lg font-bold text-xs text-slate-600 uppercase tracking-widest transition select-none">
            <span className="flex items-center gap-2"><FolderOpen size={14} className="text-slate-400"/> {folder}</span>
            <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full text-slate-400">{items.length}</span>
          </summary>
          <div className="grid grid-cols-4 md:grid-cols-3 gap-2 pl-2 mt-1 pb-2">
            {items.map(item => (
              <button key={item.name} 
                onClick={() => {setElements([...elements, { id:uuidv4(), type:'image', src:item.src, label:item.name, x:STAGE_WIDTH/2, y:STAGE_HEIGHT/2, rotation:0 }]); setShowMobileMenu(false);}}
                className="aspect-square flex flex-col items-center justify-center bg-white border border-slate-100 rounded-xl p-1 shadow-sm hover:border-indigo-500 hover:shadow-md transition active:scale-95 group/item relative">
                <img src={item.src} className="w-full h-8 object-contain mb-1" />
                <span className="text-[8px] truncate w-full text-center text-slate-400 group-hover/item:text-indigo-600">{item.name}</span>
              </button>
            ))}
          </div>
        </details>
      ))}
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden flex-col md:flex-row">
      
      {/* PCサイドバー */}
      <aside className="hidden md:flex w-80 bg-white border-r border-slate-200 flex-col z-20 shadow-xl">
        <div className="p-5 border-b"><h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2"><Layout size={24}/> StagePro <span className="text-[10px] bg-slate-100 px-2 rounded text-slate-400">v3.0</span></h1></div>
        <div className="flex-1 overflow-y-auto p-3 custom-scrollbar"><AssetListContent /></div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative h-full">
        <header className="h-16 bg-white/90 backdrop-blur-md border-b px-4 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-xl font-bold bg-transparent outline-none w-32 md:w-64 placeholder-slate-300 truncate" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-1 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 text-xs shrink-0 max-w-[200px] min-w-[140px]">
               <span className="font-mono text-slate-500 hidden md:inline">ID:</span>
               <input value={currentId} readOnly className="bg-transparent font-mono font-bold text-slate-800 w-full outline-none cursor-default truncate" />
             </div>
             <button onClick={handleShare} className="p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 shrink-0" title="共有URLをコピー"><Link size={16}/></button>
          </div>
          <div className="flex items-center gap-1 md:gap-3 shrink-0">
             {selectedIds.length > 0 && (
               <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-lg mr-2 animate-in fade-in">
                 <button onClick={()=>alignElements('top')} className="p-1.5 hover:bg-white rounded" title="上揃え"><AlignStartVertical size={18}/></button>
                 <button onClick={()=>alignElements('distributeX')} className="p-1.5 hover:bg-white rounded" title="等間隔"><AlignHorizontalDistributeCenter size={18}/></button>
                 <button onClick={()=>rotateSelected(45)} className="p-1.5 hover:bg-white rounded" title="回転"><RotateCw size={18}/></button>
               </div>
             )}
             <button onClick={()=>setShowCounter(!showCounter)} className={`btn-secondary ${showCounter?'bg-slate-200':''}`} title="備品リスト"><List size={18}/></button>
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={18}/> <span className="hidden md:inline">読込</span></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={18}/> <span className="hidden md:inline">出力</span></button>
             <button onClick={saveToServer} className="btn-primary"><Save size={18}/> <span className="hidden md:inline">保存</span></button>
          </div>
        </header>

        {/* トースト通知 */}
        {(errorMsg || successMsg) && (
          <div className={`absolute top-20 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-xl z-50 flex items-center gap-2 animate-in slide-in-from-top-4 ${errorMsg ? 'bg-red-500 text-white' : 'bg-slate-800 text-white'}`}>
            {errorMsg ? <AlertTriangle size={18}/> : <Check size={18}/>}
            <span className="font-bold text-sm">{errorMsg || successMsg}</span>
            <button onClick={()=>{setErrorMsg(null);setSuccessMsg(null)}}><X size={14} className="opacity-50 hover:opacity-100"/></button>
          </div>
        )}

        {/* 備品カウンター */}
        {showCounter && (
          <div className="absolute top-20 right-4 z-40 bg-white/90 backdrop-blur shadow-2xl border border-slate-200 rounded-xl p-4 w-72 max-h-[60vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-3 pb-2 border-b">
              <h3 className="font-bold text-sm flex items-center gap-2 text-slate-700"><List size={16} className="text-indigo-500"/> 備品集計</h3>
              <button onClick={()=>setShowCounter(false)}><X size={16} className="text-slate-400 hover:text-slate-700"/></button>
            </div>
            <div className="space-y-1">
              {Object.entries(elements.reduce((acc, el) => {
                const key = el.label || el.name || (el.type === 'text' ? 'テキスト' : '不明');
                acc[key] = (acc[key] || 0) + 1;
                return acc;
              }, {})).map(([name, count]) => (
                <div key={name} className="flex justify-between text-xs py-1.5 border-b border-slate-50 last:border-0 hover:bg-slate-50 px-1 rounded">
                  <span className="truncate w-48 text-slate-600">{name}</span>
                  <span className="font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full min-w-[24px] text-center">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* キャンバス */}
        <div className="flex-1 bg-slate-200 overflow-auto flex justify-center items-center p-8 custom-scrollbar relative">
          <div className="bg-white shadow-2xl relative" style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}>
             <Stage 
               width={STAGE_WIDTH} height={STAGE_HEIGHT} ref={stageRef} 
               onMouseDown={handleStageMouseDown} onMouseMove={handleStageMouseMove} onMouseUp={handleStageMouseUp}
               onTouchStart={handleStageMouseDown} onTouchMove={handleStageMouseMove} onTouchEnd={handleStageMouseUp}
             >
               <Layer>
                 {/* A4白紙ベース (出力範囲の目安 & JPEG透過防止) */}
                 <Rect x={0} y={0} width={STAGE_WIDTH} height={STAGE_HEIGHT} fill="white" listening={false} shadowColor="black" shadowBlur={20} shadowOpacity={0.1}/>
                 
                 {/* 背景画像 */}
                 {bgImage && <BackgroundImage src={bgImage} opacity={bgOpacity}/>}
                 
                 {/* グリッド (表示のみ) */}
                 {showGrid && [...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,STAGE_HEIGHT]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                 {showGrid && [...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,STAGE_WIDTH,i*50]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                 
                 {/* アイテム */}
                 {elements.map((el) => <StageElement key={el.id} data={el} isSelected={selectedIds.includes(el.id)} onSelect={()=>handleSelect(el.id)} onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))} />)}
                 
                 {/* 範囲選択ボックス */}
                 {selectionBox && (
                   <Rect 
                     x={Math.min(selectionBox.x1, selectionBox.x2)} y={Math.min(selectionBox.y1, selectionBox.y2)}
                     width={Math.abs(selectionBox.x2 - selectionBox.x1)} height={Math.abs(selectionBox.y2 - selectionBox.y1)}
                     fill="rgba(79, 70, 229, 0.1)" stroke="#4f46e5" listening={false}
                   />
                 )}
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>

          {/* モバイルD-pad */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50 animate-in zoom-in">
               <button onClick={()=>moveSelection(0, -10)} className="dpad-btn"><ArrowUp size={20}/></button>
               <div className="flex gap-2">
                 <button onClick={()=>moveSelection(-10, 0)} className="dpad-btn"><ArrowLeft size={20}/></button>
                 <button onClick={()=>rotateSelected(45)} className="dpad-btn bg-indigo-50 text-indigo-600"><RotateCw size={20}/></button>
                 <button onClick={()=>moveSelection(10, 0)} className="dpad-btn"><ArrowRight size={20}/></button>
               </div>
               <button onClick={()=>moveSelection(0, 10)} className="dpad-btn"><ArrowDown size={20}/></button>
            </div>
          )}
        </div>
      </main>

      {/* スマホボトムナビ */}
      <div className="md:hidden h-16 bg-white border-t flex items-center justify-around px-2 z-50 pb-safe shadow-2xl">
        <button onClick={() => setShowMobileMenu(true)} className="nav-btn text-indigo-600"><Plus size={24}/><span className="text-[10px] font-bold">追加</span></button>
        <button onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) {setSelectedIds([]);}}} className={`nav-btn ${multiSelectMode ? 'text-indigo-600 bg-indigo-50 rounded-xl' : 'text-slate-500'}`}>{multiSelectMode ? <CheckSquare size={24}/> : <MousePointer2 size={24}/>}<span className="text-[10px] font-bold">選択</span></button>
        <button onClick={() => {if(selectedIds.length) moveZ('up');}} className={`nav-btn ${selectedIds.length ? 'text-slate-600':'text-slate-300'}`}><Layers size={24}/><span className="text-[10px] font-bold">前面</span></button>
        <button onClick={() => {if(selectedIds.length) {setElements(prev=>prev.filter(e=>!selectedIds.includes(e.id))); setSelectedIds([]);}}} className={`nav-btn ${selectedIds.length ? 'text-red-500':'text-slate-300'}`}><Trash2 size={24}/><span className="text-[10px] font-bold">削除</span></button>
      </div>

      {/* モバイルメニュー */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm md:hidden" onClick={(e) => e.target === e.currentTarget && setShowMobileMenu(false)}>
          <div className="bg-white rounded-t-3xl h-[60vh] flex flex-col animate-in slide-in-from-bottom">
            <div className="p-4 border-b flex justify-between items-center"><h2 className="font-bold text-lg text-slate-700">アイテム追加</h2><button onClick={()=>setShowMobileMenu(false)} className="p-2 bg-slate-100 rounded-full"><X size={20}/></button></div>
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar"><AssetListContent /></div>
          </div>
        </div>
      )}

      {/* 出力モーダル */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Share2 className="text-indigo-600"/> 出力形式</h2>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={()=>handleExport('PPTX')} className="export-card"><Monitor size={24} className="text-orange-500 mb-2"/><span className="font-bold text-sm">PowerPoint</span></button>
              <button onClick={()=>handleExport('PDF')} className="export-card"><FileText size={24} className="text-red-500 mb-2"/><span className="font-bold text-sm">PDF</span></button>
              <button onClick={()=>handleExport('JPG')} className="export-card"><ImageIcon size={24} className="text-blue-500 mb-2"/><span className="font-bold text-sm">JPEG</span></button>
              <button onClick={()=>handleExport('EXCEL')} className="export-card"><Grid size={24} className="text-green-500 mb-2"/><span className="font-bold text-sm">Excel</span></button>
            </div>
            <button onClick={()=>setShowExportModal(false)} className="mt-4 w-full py-3 bg-slate-100 font-bold rounded-xl text-slate-500">キャンセル</button>
          </div>
        </div>
      )}

      {/* 読込モーダル */}
      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
             <div className="flex justify-between items-center mb-4"><h2 className="text-lg font-bold">読込</h2><button onClick={()=>setShowLoadModal(false)}><X size={20}/></button></div>
             <div className="max-h-48 overflow-y-auto mb-4 border rounded-xl bg-slate-50">
               {projectsList.map(p => <button key={p.name} onClick={()=>loadFromServer(p.name.replace('.json',''))} className="w-full text-left p-3 text-sm border-b bg-white truncate hover:bg-indigo-50">{p.name.replace('.json','')}</button>)}
               {projectsList.length===0 && <p className="p-4 text-center text-xs text-slate-400">履歴なし</p>}
             </div>
             <div className="flex gap-2">
               <input id="manualId" placeholder="IDを入力" className="flex-1 border p-2 rounded-lg text-sm"/><button onClick={()=>loadFromServer(document.getElementById('manualId').value)} className="bg-slate-800 text-white px-4 rounded-lg text-sm font-bold">読込</button>
             </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-primary { @apply bg-slate-900 text-white px-3 py-2 rounded-full font-bold shadow hover:bg-slate-800 transition flex items-center gap-1 text-xs md:text-sm active:scale-95; }
        .btn-secondary { @apply bg-white text-slate-600 border border-slate-200 px-3 py-2 rounded-full font-bold shadow-sm hover:bg-slate-50 transition flex items-center gap-1 text-xs md:text-sm active:scale-95; }
        .export-card { @apply flex flex-col items-center justify-center p-4 border border-slate-200 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 transition active:scale-95 bg-white; }
        .nav-btn { @apply flex flex-col items-center justify-center w-full h-full active:scale-90 transition; }
        .dpad-btn { @apply p-3 bg-slate-100 hover:bg-indigo-100 rounded-full active:bg-indigo-200 shadow-sm transition border border-slate-200; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 4px; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
      `}</style>
    </div>
  );
}