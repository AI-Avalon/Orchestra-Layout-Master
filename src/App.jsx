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
  Undo, Redo, ZoomIn, ZoomOut, Maximize2, Square, Circle as CircleIcon,
  GitBranch, Pipette, Settings, Sun, Moon, Eye, EyeOff,
  AlignLeft, AlignCenter, AlignRight, AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter, Lock, Unlock, Palette, Minus,
  ChevronRight, ChevronLeft, Home, Sparkles, Wand2
} from 'lucide-react';

// --- SVG画像の自動読み込み ---
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });

const parseSvgStructure = () => {
  const structure = {};
  const flatList = [];
  Object.keys(svgModules).forEach((path) => {
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', '');
    const folderName = parts.pop();
    const src = svgModules[path];
    if (!structure[folderName]) structure[folderName] = [];
    structure[folderName].push({ name: decodeURIComponent(fileName), src });
    flatList.push({ name: decodeURIComponent(fileName), folder: folderName, src });
  });
  return { structure, flatList };
};

// --- 背景画像コンポーネント ---
const BackgroundImage = ({ src, opacity = 0.3 }) => {
  const [image] = useImage(src);
  if (!image) return null;
  return <KonvaImage image={image} width={1189} height={841} opacity={opacity} listening={false} />;
};

// --- 図形コンポーネント ---
const ShapeElement = ({ data, color = '#6366f1' }) => {
  switch (data.shapeType) {
    case 'rect':
      return <Rect width={80} height={60} fill={color} opacity={0.8} cornerRadius={4} offsetX={40} offsetY={30} />;
    case 'circle':
      return <Circle radius={40} fill={color} opacity={0.8} />;
    case 'arrow':
      return <Arrow points={[-40, 0, 40, 0]} fill={color} stroke={color} strokeWidth={3} pointerLength={10} pointerWidth={10} />;
    case 'star':
      return <Star numPoints={5} innerRadius={20} outerRadius={40} fill={color} opacity={0.8} />;
    case 'line':
      return <Line points={[-40, 0, 40, 0]} stroke={color} strokeWidth={3} lineCap="round" />;
    default:
      return null;
  }
};

// --- アイテムコンポーネント ---
const StageElement = ({ data, isSelected, onSelect, onChange, theme }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();

  let width = 50, height = 50;
  if (data.type === 'image' && img) {
    const maxSize = 80;
    const ratio = img.width / img.height;
    if (ratio >= 1) { width = maxSize; height = maxSize / ratio; } 
    else { height = maxSize; width = maxSize * ratio; }
  }

  const handleDblClick = () => {
    if (data.type === 'text') {
      const text = prompt("テキスト編集:", data.text);
      if (text !== null) onChange({ ...data, text });
    } else if (data.type === 'image') {
      const currentLabel = data.label || "";
      const newLabel = prompt("ラベルを入力 (空欄で削除):", currentLabel);
      if (newLabel !== null) onChange({ ...data, label: newLabel });
    }
  };

  const opacity = data.opacity !== undefined ? data.opacity : 1;
  const locked = data.locked || false;

  return (
    <Group
      id={data.id} 
      x={data.x} 
      y={data.y} 
      rotation={data.rotation || 0}
      scaleX={data.scaleX || 1} 
      scaleY={data.scaleY || 1}
      opacity={opacity}
      ref={shapeRef} 
      draggable={!locked}
      onClick={(e) => { e.cancelBubble = true; onSelect(e); }}
      onTap={(e) => { e.cancelBubble = true; onSelect(e); }}
      onDblClick={handleDblClick} 
      onDblTap={handleDblClick}
      onDragEnd={(e) => !locked && onChange({ ...data, x: e.target.x(), y: e.target.y() })}
      onTransformEnd={() => {
        if (locked) return;
        const node = shapeRef.current;
        onChange({ 
          ...data, 
          x: node.x(), 
          y: node.y(), 
          rotation: node.rotation(), 
          scaleX: node.scaleX(), 
          scaleY: node.scaleY()
        });
      }}
    >
      {data.type === 'image' ? (
        <>
          {img ? (
            <KonvaImage 
              image={img} 
              width={width} 
              height={height} 
              offsetX={width/2} 
              offsetY={height/2}
              filters={data.filters || []}
            />
          ) : (
            <Rect 
              width={40} 
              height={40} 
              fill={theme === 'dark' ? '#334155' : '#f0f0f0'} 
              stroke={theme === 'dark' ? '#475569' : '#ccc'} 
              offsetX={20} 
              offsetY={20} 
            />
          )}
          {data.label && (
            <KonvaText 
              text={data.label} 
              fontSize={14} 
              fill={data.color || (theme === 'dark' ? '#a5b4fc' : '#4f46e5')}
              fontStyle="bold"
              offsetX={(data.label.length * 7) / 2} 
              offsetY={-height/2 - 5}
              stroke={theme === 'dark' ? '#1e293b' : 'white'} 
              strokeWidth={0.5}
            />
          )}
        </>
      ) : data.type === 'shape' ? (
        <ShapeElement data={data} color={data.color || '#6366f1'} />
      ) : (
        <KonvaText 
          text={data.text} 
          fontSize={data.fontSize || 20} 
          fill={data.color || (theme === 'dark' ? '#e2e8f0' : '#333')}
          fontFamily={data.fontFamily || 'sans-serif'} 
          fontStyle={data.fontStyle || 'normal'}
          offsetX={data.text.length * (data.fontSize || 20) / 4} 
          offsetY={(data.fontSize || 20) / 2}
        />
      )}
      {locked && (
        <Lock 
          size={16} 
          color={theme === 'dark' ? '#64748b' : '#94a3b8'}
          style={{ position: 'absolute', top: -25, right: -25 }}
        />
      )}
    </Group>
  );
};

// --- プリセット配置データ ---
const PRESETS = {
  orchestra: {
    name: 'オーケストラ配置',
    icon: Music,
    elements: [
      // バイオリン
      { type: 'text', text: '第1バイオリン', x: 200, y: 100, fontSize: 16 },
      { type: 'text', text: '第2バイオリン', x: 400, y: 100, fontSize: 16 },
      // ビオラ・チェロ
      { type: 'text', text: 'ビオラ', x: 600, y: 150, fontSize: 16 },
      { type: 'text', text: 'チェロ', x: 800, y: 200, fontSize: 16 },
      // 木管楽器
      { type: 'text', text: 'フルート', x: 300, y: 300, fontSize: 16 },
      { type: 'text', text: 'オーボエ', x: 450, y: 300, fontSize: 16 },
      { type: 'text', text: 'クラリネット', x: 600, y: 300, fontSize: 16 },
      // 金管楽器
      { type: 'text', text: 'ホルン', x: 250, y: 450, fontSize: 16 },
      { type: 'text', text: 'トランペット', x: 450, y: 450, fontSize: 16 },
      { type: 'text', text: 'トロンボーン', x: 700, y: 450, fontSize: 16 },
      // 指揮者
      { type: 'text', text: '🎼 指揮者', x: 595, y: 600, fontSize: 20, fontStyle: 'bold' },
    ]
  },
  band: {
    name: 'バンド編成',
    icon: Sparkles,
    elements: [
      { type: 'text', text: '🎤 ボーカル', x: 595, y: 150, fontSize: 18 },
      { type: 'text', text: '🎸 ギター', x: 350, y: 300, fontSize: 16 },
      { type: 'text', text: '🎹 キーボード', x: 850, y: 300, fontSize: 16 },
      { type: 'text', text: '🥁 ドラム', x: 595, y: 550, fontSize: 16 },
      { type: 'text', text: '🎸 ベース', x: 595, y: 400, fontSize: 16 },
    ]
  },
  classroom: {
    name: '教室配置',
    icon: Grid,
    elements: Array.from({ length: 24 }, (_, i) => ({
      type: 'shape',
      shapeType: 'rect',
      x: 150 + (i % 6) * 150,
      y: 150 + Math.floor(i / 6) * 150,
      color: '#94a3b8'
    }))
  }
};

export default function App() {
  // --- State ---
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [bgImage, setBgImage] = useState(null);
  const [bgOpacity, setBgOpacity] = useState(0.3);
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectionBox, setSelectionBox] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  
  const [currentId, setCurrentId] = useState(uuidv4());
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  
  const [projectsList, setProjectsList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [clipboard, setClipboard] = useState([]);
  const [theme, setTheme] = useState('light');
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [gridSize, setGridSize] = useState(50);
  const [autoSave, setAutoSave] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTool, setSelectedTool] = useState('select');
  const [colorPicker, setColorPicker] = useState('#6366f1');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { structure: assets, flatList: allAssets } = useMemo(() => parseSvgStructure(), []);
  const stageRef = useRef(null);
  const transformerRef = useRef(null);
  const containerRef = useRef(null);
  const autoSaveTimerRef = useRef(null);

  // --- 履歴管理 ---
  const addToHistory = useCallback((newElements) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(newElements)));
    if (newHistory.length > 50) newHistory.shift();
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setElements(JSON.parse(JSON.stringify(history[historyIndex - 1])));
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setElements(JSON.parse(JSON.stringify(history[historyIndex + 1])));
    }
  }, [history, historyIndex]);

  // --- 要素更新時に履歴に追加 ---
  useEffect(() => {
    if (elements.length > 0 || historyIndex > 0) {
      const timer = setTimeout(() => {
        if (JSON.stringify(elements) !== JSON.stringify(history[historyIndex])) {
          addToHistory(elements);
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [elements]);

  // --- 自動保存 ---
  useEffect(() => {
    if (autoSave && elements.length > 0) {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        saveToServer(true);
      }, 30000); // 30秒ごと
    }
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [elements, autoSave]);

  // --- ショートカットキー ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl/Cmd + Z (アンドゥ)
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      // Ctrl/Cmd + Shift + Z または Ctrl/Cmd + Y (リドゥ)
      if (((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z') || 
          ((e.ctrlKey || e.metaKey) && e.key === 'y')) {
        e.preventDefault();
        redo();
      }
      // Ctrl/Cmd + C (コピー)
      if ((e.ctrlKey || e.metaKey) && e.key === 'c' && selectedIds.length > 0) {
        e.preventDefault();
        copySelected();
      }
      // Ctrl/Cmd + V (ペースト)
      if ((e.ctrlKey || e.metaKey) && e.key === 'v' && clipboard.length > 0) {
        e.preventDefault();
        pasteClipboard();
      }
      // Delete (削除)
      if (e.key === 'Delete' && selectedIds.length > 0) {
        e.preventDefault();
        deleteSelected();
      }
      // Ctrl/Cmd + A (全選択)
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault();
        setSelectedIds(elements.map(el => el.id));
      }
      // Ctrl/Cmd + G (グループ化)
      if ((e.ctrlKey || e.metaKey) && e.key === 'g' && selectedIds.length > 1) {
        e.preventDefault();
        groupSelected();
      }
      // 矢印キー (移動)
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0) {
        e.preventDefault();
        const shift = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') moveSelection(0, -shift);
        if (e.key === 'ArrowDown') moveSelection(0, shift);
        if (e.key === 'ArrowLeft') moveSelection(-shift, 0);
        if (e.key === 'ArrowRight') moveSelection(shift, 0);
      }
      // Ctrl/Cmd + S (保存)
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveToServer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, clipboard, elements, undo, redo]);

  // --- 初期化 ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    if (urlId) loadFromServer(urlId);
    else fetchProjectList();
  }, []);

  // --- Transformer更新 ---
  useEffect(() => {
    if (transformerRef.current) {
      const stage = stageRef.current;
      const selectedNodes = selectedIds.map(id => stage.findOne(`#${id}`)).filter(Boolean);
      transformerRef.current.nodes(selectedNodes);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedIds]);

  // --- メッセージ自動非表示 ---
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  useEffect(() => {
    if (errorMsg) {
      const timer = setTimeout(() => setErrorMsg(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMsg]);

  // --- 選択処理 ---
  const handleSelect = (id) => {
    if (multiSelectMode) {
      setSelectedIds(prev => 
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      );
    } else {
      setSelectedIds([id]);
    }
  };

  const handleStageMouseDown = (e) => {
    if (e.target === e.target.getStage()) {
      if (selectedTool === 'select') {
        setSelectedIds([]);
        const pos = e.target.getPointerPosition();
        setSelectionBox({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
      }
    }
  };

  const handleStageMouseMove = (e) => {
    if (selectionBox) {
      const pos = e.target.getPointerPosition();
      setSelectionBox({ ...selectionBox, x2: pos.x, y2: pos.y });
    }
  };

  const handleStageMouseUp = (e) => {
    if (selectionBox) {
      const box = {
        x1: Math.min(selectionBox.x1, selectionBox.x2),
        y1: Math.min(selectionBox.y1, selectionBox.y2),
        x2: Math.max(selectionBox.x1, selectionBox.x2),
        y2: Math.max(selectionBox.y1, selectionBox.y2)
      };
      const selected = elements.filter(el => 
        el.x >= box.x1 && el.x <= box.x2 && el.y >= box.y1 && el.y <= box.y2
      ).map(el => el.id);
      setSelectedIds(selected);
      setSelectionBox(null);
    }
  };

  // --- ツール操作 ---
  const addText = () => {
    const text = prompt("テキストを入力:");
    if (text) {
      setElements([...elements, { 
        id: uuidv4(), 
        type: 'text', 
        text, 
        x: 595, 
        y: 420, 
        fontSize: 20,
        color: colorPicker
      }]);
    }
  };

  const addShape = (shapeType) => {
    setElements([...elements, {
      id: uuidv4(),
      type: 'shape',
      shapeType,
      x: 595,
      y: 420,
      color: colorPicker
    }]);
  };

  const addImage = (src, name, folder) => {
    setElements([...elements, { 
      id: uuidv4(), 
      type: 'image', 
      src, 
      x: 595, 
      y: 420, 
      label: name, 
      folder 
    }]);
    setShowMobileMenu(false);
  };

  const deleteSelected = () => {
    setElements(prev => prev.filter(e => !selectedIds.includes(e.id)));
    setSelectedIds([]);
  };

  const copySelected = () => {
    const selectedElements = elements.filter(el => selectedIds.includes(el.id));
    setClipboard(selectedElements);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setSuccessMsg('コピーしました');
  };

  const pasteClipboard = () => {
    const newElements = clipboard.map(el => ({
      ...el,
      id: uuidv4(),
      x: el.x + 20,
      y: el.y + 20
    }));
    setElements([...elements, ...newElements]);
    setSelectedIds(newElements.map(el => el.id));
    setSuccessMsg('ペーストしました');
  };

  const duplicateSelected = () => {
    copySelected();
    setTimeout(() => pasteClipboard(), 100);
  };

  const moveSelection = (dx, dy) => {
    setElements(prev => prev.map(el => 
      selectedIds.includes(el.id) 
        ? { ...el, x: el.x + dx, y: el.y + dy }
        : el
    ));
  };

  const rotateSelected = (angle = 45) => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id)
        ? { ...el, rotation: (el.rotation || 0) + angle }
        : el
    ));
  };

  const moveZ = (direction) => {
    setElements(prev => {
      const newElements = [...prev];
      selectedIds.forEach(id => {
        const index = newElements.findIndex(el => el.id === id);
        if (index === -1) return;
        const [el] = newElements.splice(index, 1);
        if (direction === 'up') newElements.push(el);
        else if (direction === 'down') newElements.unshift(el);
        else if (direction === 'top') newElements.push(el);
        else if (direction === 'bottom') newElements.unshift(el);
      });
      return newElements;
    });
  };

  const groupSelected = () => {
    if (selectedIds.length < 2) return;
    const groupId = uuidv4();
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId } : el
    ));
    setSuccessMsg('グループ化しました');
  };

  const ungroupSelected = () => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: undefined } : el
    ));
    setSuccessMsg('グループ解除しました');
  };

  // --- 整列機能 ---
  const alignElements = (type) => {
    if (selectedIds.length < 2) return;
    const selectedElements = elements.filter(el => selectedIds.includes(el.id));
    
    switch (type) {
      case 'left':
        const minX = Math.min(...selectedElements.map(el => el.x));
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, x: minX } : el
        ));
        break;
      case 'center-h':
        const avgX = selectedElements.reduce((sum, el) => sum + el.x, 0) / selectedElements.length;
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, x: avgX } : el
        ));
        break;
      case 'right':
        const maxX = Math.max(...selectedElements.map(el => el.x));
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, x: maxX } : el
        ));
        break;
      case 'top':
        const minY = Math.min(...selectedElements.map(el => el.y));
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, y: minY } : el
        ));
        break;
      case 'center-v':
        const avgY = selectedElements.reduce((sum, el) => sum + el.y, 0) / selectedElements.length;
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, y: avgY } : el
        ));
        break;
      case 'bottom':
        const maxY = Math.max(...selectedElements.map(el => el.y));
        setElements(prev => prev.map(el =>
          selectedIds.includes(el.id) ? { ...el, y: maxY } : el
        ));
        break;
      case 'distribute-h':
        const sortedX = selectedElements.sort((a, b) => a.x - b.x);
        const totalWidth = sortedX[sortedX.length - 1].x - sortedX[0].x;
        const spacing = totalWidth / (sortedX.length - 1);
        sortedX.forEach((el, i) => {
          setElements(prev => prev.map(e =>
            e.id === el.id ? { ...e, x: sortedX[0].x + spacing * i } : e
          ));
        });
        break;
      case 'distribute-v':
        const sortedY = selectedElements.sort((a, b) => a.y - b.y);
        const totalHeight = sortedY[sortedY.length - 1].y - sortedY[0].y;
        const spacingY = totalHeight / (sortedY.length - 1);
        sortedY.forEach((el, i) => {
          setElements(prev => prev.map(e =>
            e.id === el.id ? { ...e, y: sortedY[0].y + spacingY * i } : e
          ));
        });
        break;
    }
    setSuccessMsg('整列しました');
  };

  // --- ロック/アンロック ---
  const toggleLock = () => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, locked: !el.locked } : el
    ));
  };

  // --- 透明度調整 ---
  const changeOpacity = (value) => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, opacity: value / 100 } : el
    ));
  };

  // --- ズーム ---
  const handleZoom = (delta) => {
    const newZoom = Math.max(0.1, Math.min(3, zoom + delta));
    setZoom(newZoom);
  };

  const resetZoom = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };

  // --- プリセット適用 ---
  const applyPreset = (presetKey) => {
    const preset = PRESETS[presetKey];
    const newElements = preset.elements.map(el => ({
      ...el,
      id: uuidv4()
    }));
    setElements([...elements, ...newElements]);
    setShowPresetMenu(false);
    setSuccessMsg(`${preset.name}を適用しました`);
  };

  // --- 備品カウント ---
  const getItemCounts = () => {
    const counts = {};
    elements.forEach(el => {
      const name = el.label || el.text || el.shapeType || 'その他';
      counts[name] = (counts[name] || 0) + 1;
    });
    return counts;
  };

  // --- サーバー操作 ---
  const saveToServer = async (isAutoSave = false) => {
    try {
      const data = {
        id: currentId,
        name: projectName,
        elements,
        bgImage,
        bgOpacity,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem(`project_${currentId}`, JSON.stringify(data));
      if (!isAutoSave) {
        setSuccessMsg('保存しました');
        window.history.pushState({}, '', `?id=${currentId}`);
      }
      fetchProjectList();
    } catch (error) {
      if (!isAutoSave) setErrorMsg('保存に失敗しました');
    }
  };

  const loadFromServer = (id) => {
    try {
      const data = localStorage.getItem(`project_${id}`);
      if (data) {
        const parsed = JSON.parse(data);
        setElements(parsed.elements || []);
        setBgImage(parsed.bgImage || null);
        setBgOpacity(parsed.bgOpacity || 0.3);
        setProjectName(parsed.name || '無題のプロジェクト');
        setCurrentId(id);
        setHistory([parsed.elements || []]);
        setHistoryIndex(0);
        setSuccessMsg('読み込みました');
        setShowLoadModal(false);
        window.history.pushState({}, '', `?id=${id}`);
      } else {
        setErrorMsg('プロジェクトが見つかりません');
      }
    } catch (error) {
      setErrorMsg('読み込みに失敗しました');
    }
  };

  const fetchProjectList = () => {
    try {
      const projects = Object.keys(localStorage)
        .filter(key => key.startsWith('project_'))
        .map(key => {
          const data = JSON.parse(localStorage.getItem(key));
          return { name: data.name + '.json', id: data.id, timestamp: data.timestamp };
        })
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setProjectsList(projects);
    } catch (error) {
      console.error('プロジェクト一覧の取得に失敗:', error);
    }
  };

  const newProject = () => {
    if (confirm('新規プロジェクトを作成しますか？（現在の内容は保存されません）')) {
      setElements([]);
      setBgImage(null);
      setSelectedIds([]);
      setCurrentId(uuidv4());
      setProjectName("無題のプロジェクト");
      setHistory([[]]);
      setHistoryIndex(0);
      window.history.pushState({}, '', window.location.pathname);
      setSuccessMsg('新規プロジェクトを作成しました');
    }
  };

  // --- 出力処理 ---
  const handleExport = async (format) => {
    try {
      setShowExportModal(false);
      
      if (format === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        const dataURL = stageRef.current.toDataURL({ pixelRatio: 2 });
        slide.addImage({ data: dataURL, x: 0, y: 0, w: 10, h: 7.07 });
        await pptx.writeFile({ fileName: `${projectName}.pptx` });
        setSuccessMsg('PowerPointをエクスポートしました');
      } else if (format === 'PDF') {
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const dataURL = stageRef.current.toDataURL({ pixelRatio: 2 });
        pdf.addImage(dataURL, 'PNG', 0, 0, 297, 210);
        pdf.save(`${projectName}.pdf`);
        setSuccessMsg('PDFをエクスポートしました');
      } else if (format === 'JPG') {
        const dataURL = stageRef.current.toDataURL({ pixelRatio: 3, mimeType: 'image/jpeg', quality: 1 });
        const link = document.createElement('a');
        link.download = `${projectName}.jpg`;
        link.href = dataURL;
        link.click();
        setSuccessMsg('画像をエクスポートしました');
      } else if (format === 'EXCEL') {
        const counts = getItemCounts();
        const data = Object.entries(counts).map(([name, count]) => ({ 品目: name, 数量: count }));
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "備品リスト");
        XLSX.writeFile(wb, `${projectName}_備品リスト.xlsx`);
        setSuccessMsg('Excelをエクスポートしました');
      }
    } catch (error) {
      setErrorMsg('エクスポートに失敗しました');
    }
  };

  // --- ファイルアップロード ---
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setBgImage(event.target.result);
        setSuccessMsg('背景画像を設定しました');
      };
      reader.readAsDataURL(file);
    }
  };

  // --- アセットリスト ---
  const AssetListContent = () => {
    const filteredAssets = allAssets.filter(asset =>
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.folder.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const groupedAssets = filteredAssets.reduce((acc, asset) => {
      if (!acc[asset.folder]) acc[asset.folder] = [];
      acc[asset.folder].push(asset);
      return acc;
    }, {});

    return (
      <div className="space-y-4">
        <div className="sticky top-0 bg-white dark:bg-slate-800 z-10 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="アイテムを検索..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-200 dark:border-slate-600 rounded-xl bg-slate-50 dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          </div>
        </div>
        
        {Object.entries(groupedAssets).map(([folder, items]) => (
          <div key={folder}>
            <h3 className="font-bold text-sm text-slate-600 dark:text-slate-300 mb-2 px-2 flex items-center gap-2">
              <Music size={14} className="text-indigo-500" />
              {folder}
            </h3>
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {items.map((asset) => (
                <button
                  key={asset.src}
                  onClick={() => addImage(asset.src, asset.name, folder)}
                  className="aspect-square p-3 border border-slate-200 dark:border-slate-600 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition group bg-white dark:bg-slate-700"
                  title={asset.name}
                >
                  <img src={asset.src} alt={asset.name} className="w-full h-full object-contain group-hover:scale-110 transition" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={`h-screen flex flex-col ${theme === 'dark' ? 'dark bg-slate-900' : 'bg-slate-50'}`}>
      {/* ヘッダー */}
      <header className="h-16 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-900 dark:via-purple-900 dark:to-pink-900 shadow-xl flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-white">
            <Music size={28} className="animate-pulse" />
            <h1 className="font-black text-xl hidden md:block tracking-tight">StageArranger Pro</h1>
          </div>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="bg-white/20 backdrop-blur text-white placeholder-white/60 px-4 py-2 rounded-lg border border-white/30 focus:ring-2 focus:ring-white/50 focus:border-transparent transition w-48 md:w-64 font-medium"
            placeholder="プロジェクト名"
          />
        </div>
        
        <div className="hidden md:flex items-center gap-2">
          <button onClick={undo} disabled={historyIndex === 0} className="toolbar-btn" title="元に戻す (Ctrl+Z)">
            <Undo size={18} />
          </button>
          <button onClick={redo} disabled={historyIndex === history.length - 1} className="toolbar-btn" title="やり直す (Ctrl+Y)">
            <Redo size={18} />
          </button>
          <div className="w-px h-6 bg-white/30" />
          <button onClick={() => setShowCounter(!showCounter)} className="toolbar-btn" title="備品集計">
            <List size={18} />
          </button>
          <button onClick={() => setShowLayersPanel(!showLayersPanel)} className="toolbar-btn" title="レイヤー">
            <Layers size={18} />
          </button>
          <button onClick={() => setShowSettingsPanel(!showSettingsPanel)} className="toolbar-btn" title="設定">
            <Settings size={18} />
          </button>
          <div className="w-px h-6 bg-white/30" />
          <button onClick={newProject} className="toolbar-btn" title="新規">
            <Plus size={18} />
          </button>
          <button onClick={() => setShowLoadModal(true)} className="toolbar-btn" title="開く">
            <FolderOpen size={18} />
          </button>
          <button onClick={() => setShowExportModal(true)} className="toolbar-btn" title="エクスポート">
            <Share2 size={18} />
          </button>
          <button onClick={() => saveToServer()} className="bg-white text-indigo-600 px-4 py-2 rounded-lg font-bold shadow-lg hover:shadow-xl transition active:scale-95 flex items-center gap-2" title="保存 (Ctrl+S)">
            <Save size={18} />
            <span>保存</span>
          </button>
        </div>

        <div className="md:hidden flex items-center gap-2">
          <button onClick={undo} disabled={historyIndex === 0} className="toolbar-btn-mobile">
            <Undo size={20} />
          </button>
          <button onClick={redo} disabled={historyIndex === history.length - 1} className="toolbar-btn-mobile">
            <Redo size={20} />
          </button>
          <button onClick={() => saveToServer()} className="bg-white text-indigo-600 px-3 py-2 rounded-lg font-bold">
            <Save size={20} />
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* サイドバー */}
        {!sidebarCollapsed && (
          <aside className="hidden lg:flex flex-col w-80 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shadow-lg">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="font-bold text-lg text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <ImageIcon size={20} className="text-indigo-500" />
                アイテム
              </h2>
            </div>
            
            <div className="p-4 space-y-3 border-b border-slate-200 dark:border-slate-700">
              <div className="grid grid-cols-2 gap-2">
                <button onClick={addText} className="tool-btn">
                  <Type size={18} />
                  <span>テキスト</span>
                </button>
                <button onClick={() => addShape('rect')} className="tool-btn">
                  <Square size={18} />
                  <span>四角形</span>
                </button>
                <button onClick={() => addShape('circle')} className="tool-btn">
                  <CircleIcon size={18} />
                  <span>円</span>
                </button>
                <button onClick={() => addShape('arrow')} className="tool-btn">
                  <ArrowRight size={18} />
                  <span>矢印</span>
                </button>
                <button onClick={() => addShape('star')} className="tool-btn">
                  <Star size={18} />
                  <span>星</span>
                </button>
                <button onClick={() => addShape('line')} className="tool-btn">
                  <Minus size={18} />
                  <span>線</span>
                </button>
              </div>
              
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-600 dark:text-slate-300">カラー:</label>
                <input
                  type="color"
                  value={colorPicker}
                  onChange={(e) => setColorPicker(e.target.value)}
                  className="w-12 h-10 rounded-lg border-2 border-slate-200 dark:border-slate-600 cursor-pointer"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{colorPicker}</span>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
              <AssetListContent />
            </div>
          </aside>
        )}

        {/* サイドバー切り替えボタン */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden lg:flex items-center justify-center w-6 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 transition border-r border-slate-300 dark:border-slate-600"
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        {/* メインキャンバスエリア */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* ツールバー */}
          <div className="h-14 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-4 gap-2 shadow-sm">
            <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar-thin">
              {/* 選択ツール */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
                <button
                  onClick={() => {setSelectedTool('select'); setMultiSelectMode(false);}}
                  className={`tool-icon-btn ${selectedTool === 'select' && !multiSelectMode ? 'active' : ''}`}
                  title="選択"
                >
                  <MousePointer2 size={18} />
                </button>
                <button
                  onClick={() => {setSelectedTool('select'); setMultiSelectMode(true);}}
                  className={`tool-icon-btn ${multiSelectMode ? 'active' : ''}`}
                  title="複数選択"
                >
                  <CheckSquare size={18} />
                </button>
              </div>

              <div className="w-px h-8 bg-slate-300 dark:bg-slate-600" />

              {/* レイヤー操作 */}
              <div className="flex items-center gap-1">
                <button onClick={() => moveZ('top')} disabled={!selectedIds.length} className="tool-icon-btn" title="最前面へ">
                  <ArrowUp size={18} />
                </button>
                <button onClick={() => moveZ('up')} disabled={!selectedIds.length} className="tool-icon-btn" title="前面へ">
                  <MoveUp size={18} />
                </button>
                <button onClick={() => moveZ('down')} disabled={!selectedIds.length} className="tool-icon-btn" title="背面へ">
                  <MoveDown size={18} />
                </button>
                <button onClick={() => moveZ('bottom')} disabled={!selectedIds.length} className="tool-icon-btn" title="最背面へ">
                  <ArrowDown size={18} />
                </button>
              </div>

              <div className="w-px h-8 bg-slate-300 dark:bg-slate-600" />

              {/* 整列 */}
              <div className="flex items-center gap-1">
                <button onClick={() => alignElements('left')} disabled={selectedIds.length < 2} className="tool-icon-btn" title="左揃え">
                  <AlignLeft size={18} />
                </button>
                <button onClick={() => alignElements('center-h')} disabled={selectedIds.length < 2} className="tool-icon-btn" title="中央揃え">
                  <AlignCenterHorizontal size={18} />
                </button>
                <button onClick={() => alignElements('right')} disabled={selectedIds.length < 2} className="tool-icon-btn" title="右揃え">
                  <AlignRight size={18} />
                </button>
                <button onClick={() => alignElements('top')} disabled={selectedIds.length < 2} className="tool-icon-btn" title="上揃え">
                  <AlignStartVertical size={18} />
                </button>
                <button onClick={() => alignElements('distribute-h')} disabled={selectedIds.length < 3} className="tool-icon-btn" title="水平分散">
                  <AlignHorizontalDistributeCenter size={18} />
                </button>
                <button onClick={() => alignElements('distribute-v')} disabled={selectedIds.length < 3} className="tool-icon-btn" title="垂直分散">
                  <AlignVerticalDistributeCenter size={18} />
                </button>
              </div>

              <div className="w-px h-8 bg-slate-300 dark:bg-slate-600" />

              {/* 操作 */}
              <button onClick={copySelected} disabled={!selectedIds.length} className="tool-icon-btn" title="コピー (Ctrl+C)">
                <Copy size={18} />
              </button>
              <button onClick={pasteClipboard} disabled={!clipboard.length} className="tool-icon-btn" title="ペースト (Ctrl+V)">
                {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
              </button>
              <button onClick={duplicateSelected} disabled={!selectedIds.length} className="tool-icon-btn" title="複製">
                <Plus size={18} />
              </button>
              <button onClick={toggleLock} disabled={!selectedIds.length} className="tool-icon-btn" title="ロック/解除">
                {elements.some(el => selectedIds.includes(el.id) && el.locked) ? <Lock size={18} /> : <Unlock size={18} />}
              </button>
              <button onClick={deleteSelected} disabled={!selectedIds.length} className="tool-icon-btn text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20" title="削除 (Delete)">
                <Trash2 size={18} />
              </button>

              <div className="w-px h-8 bg-slate-300 dark:bg-slate-600" />

              {/* グループ */}
              <button onClick={groupSelected} disabled={selectedIds.length < 2} className="tool-icon-btn" title="グループ化 (Ctrl+G)">
                <GitBranch size={18} />
              </button>
              <button onClick={ungroupSelected} disabled={!selectedIds.length} className="tool-icon-btn" title="グループ解除">
                <GitBranch size={18} className="rotate-180" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* ズーム */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg px-2 py-1">
                <button onClick={() => handleZoom(-0.1)} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition">
                  <ZoomOut size={16} />
                </button>
                <span className="text-xs font-mono w-12 text-center text-slate-600 dark:text-slate-300">
                  {(zoom * 100).toFixed(0)}%
                </span>
                <button onClick={() => handleZoom(0.1)} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition">
                  <ZoomIn size={16} />
                </button>
                <button onClick={resetZoom} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition" title="リセット">
                  <Home size={16} />
                </button>
              </div>

              {/* テーマ切り替え */}
              <button
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                title="テーマ切り替え"
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
            </div>
          </div>

          {/* ステータス/通知バー */}
          {(errorMsg || successMsg) && (
            <div className={`px-4 py-2 text-sm flex items-center gap-2 ${
              errorMsg 
                ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-b border-red-100 dark:border-red-800' 
                : 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-b border-green-100 dark:border-green-800'
            }`}>
              {errorMsg ? <AlertTriangle size={16} /> : <Check size={16} />}
              <span>{errorMsg || successMsg}</span>
            </div>
          )}

          {/* キャンバス */}
          <div className="flex-1 bg-slate-200 dark:bg-slate-900 overflow-auto flex justify-center items-center p-8 custom-scrollbar relative" ref={containerRef}>
            {/* プリセットボタン */}
            <div className="absolute top-4 right-4 z-30">
              <button
                onClick={() => setShowPresetMenu(!showPresetMenu)}
                className="bg-white dark:bg-slate-800 shadow-xl rounded-xl px-4 py-2 flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 hover:shadow-2xl transition"
              >
                <Wand2 size={18} className="text-purple-500" />
                <span className="hidden md:inline">プリセット</span>
              </button>
              
              {showPresetMenu && (
                <div className="absolute right-0 top-full mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-in zoom-in-95 w-64">
                  {Object.entries(PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      onClick={() => applyPreset(key)}
                      className="w-full px-4 py-3 text-left hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition flex items-center gap-3 border-b border-slate-100 dark:border-slate-700 last:border-0"
                    >
                      <preset.icon size={20} className="text-indigo-500" />
                      <span className="font-medium text-slate-700 dark:text-slate-200">{preset.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* A4用紙エリア */}
            <div 
              className="bg-white dark:bg-slate-800 shadow-2xl relative transition-transform"
              style={{ 
                width: 1189 * zoom, 
                height: 841 * zoom,
                transform: `translate(${panOffset.x}px, ${panOffset.y}px)`
              }}
            >
              <Stage 
                width={1189} 
                height={841} 
                ref={stageRef}
                scaleX={zoom}
                scaleY={zoom}
                onMouseDown={handleStageMouseDown} 
                onMouseMove={handleStageMouseMove} 
                onMouseUp={handleStageMouseUp}
                onTouchStart={handleStageMouseDown} 
                onTouchMove={handleStageMouseMove} 
                onTouchEnd={handleStageMouseUp}
              >
                <Layer>
                  {/* 背景 */}
                  <Rect 
                    x={0} 
                    y={0} 
                    width={1189} 
                    height={841} 
                    fill={theme === 'dark' ? '#1e293b' : 'white'}
                    listening={false}
                  />
                  
                  {/* 背景画像 */}
                  {bgImage && <BackgroundImage src={bgImage} opacity={bgOpacity} />}
                  
                  {/* グリッド */}
                  {showGrid && [...Array(Math.ceil(1189/gridSize))].map((_, i) => (
                    <Line 
                      key={'v'+i} 
                      points={[i*gridSize, 0, i*gridSize, 841]} 
                      stroke={theme === 'dark' ? '#334155' : '#f3f4f6'}
                      strokeWidth={1} 
                      listening={false}
                    />
                  ))}
                  {showGrid && [...Array(Math.ceil(841/gridSize))].map((_, i) => (
                    <Line 
                      key={'h'+i} 
                      points={[0, i*gridSize, 1189, i*gridSize]} 
                      stroke={theme === 'dark' ? '#334155' : '#f3f4f6'}
                      strokeWidth={1} 
                      listening={false}
                    />
                  ))}
                  
                  {/* アイテム */}
                  {elements.map((el) => (
                    <StageElement 
                      key={el.id} 
                      data={el} 
                      isSelected={selectedIds.includes(el.id)} 
                      onSelect={() => handleSelect(el.id)} 
                      onChange={newData => setElements(elements.map(e => e.id === el.id ? newData : e))}
                      theme={theme}
                    />
                  ))}
                  
                  {/* 範囲選択ボックス */}
                  {selectionBox && (
                    <Rect 
                      x={Math.min(selectionBox.x1, selectionBox.x2)} 
                      y={Math.min(selectionBox.y1, selectionBox.y2)}
                      width={Math.abs(selectionBox.x2 - selectionBox.x1)} 
                      height={Math.abs(selectionBox.y2 - selectionBox.y1)}
                      fill="rgba(99, 102, 241, 0.2)" 
                      stroke="#6366f1"
                      strokeWidth={2}
                      listening={false}
                    />
                  )}
                  
                  <Transformer 
                    ref={transformerRef} 
                    boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox}
                    borderStroke="#6366f1"
                    anchorStroke="#6366f1"
                    anchorFill="#ffffff"
                    anchorSize={8}
                  />
                </Layer>
              </Stage>
            </div>

            {/* モバイルD-pad */}
            {selectedIds.length > 0 && (
              <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/95 dark:bg-slate-800/95 backdrop-blur p-2 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 animate-in zoom-in">
                <button onClick={() => moveSelection(0, -10)} className="dpad-btn">
                  <ArrowUp size={20} />
                </button>
                <div className="flex gap-2">
                  <button onClick={() => moveSelection(-10, 0)} className="dpad-btn">
                    <ArrowLeft size={20} />
                  </button>
                  <button onClick={() => rotateSelected()} className="dpad-btn bg-indigo-50 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
                    <RotateCw size={20} />
                  </button>
                  <button onClick={() => moveSelection(10, 0)} className="dpad-btn">
                    <ArrowRight size={20} />
                  </button>
                </div>
                <button onClick={() => moveSelection(0, 10)} className="dpad-btn">
                  <ArrowDown size={20} />
                </button>
              </div>
            )}
          </div>
        </main>

        {/* 備品カウンターパネル */}
        {showCounter && (
          <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shadow-lg animate-in slide-in-from-right">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <List size={18} className="text-indigo-500" />
                備品集計
              </h3>
              <button onClick={() => setShowCounter(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
              {Object.entries(getItemCounts()).map(([name, count]) => (
                <div key={name} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-100 dark:border-slate-600">
                  <span className="truncate flex-1 text-sm text-slate-700 dark:text-slate-200">{name}</span>
                  <span className="font-bold bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-3 py-1 rounded-full text-sm ml-2">
                    {count}
                  </span>
                </div>
              ))}
              {Object.keys(getItemCounts()).length === 0 && (
                <p className="text-center text-slate-400 dark:text-slate-500 py-8">アイテムがありません</p>
              )}
            </div>
          </aside>
        )}

        {/* レイヤーパネル */}
        {showLayersPanel && (
          <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shadow-lg animate-in slide-in-from-right">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <Layers size={18} className="text-purple-500" />
                レイヤー
              </h3>
              <button onClick={() => setShowLayersPanel(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {[...elements].reverse().map((el, index) => (
                <button
                  key={el.id}
                  onClick={() => handleSelect(el.id)}
                  className={`w-full p-3 text-left rounded-lg transition flex items-center justify-between ${
                    selectedIds.includes(el.id)
                      ? 'bg-indigo-100 dark:bg-indigo-900/50 border-2 border-indigo-500'
                      : 'bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="text-sm truncate text-slate-700 dark:text-slate-200">
                    {el.label || el.text || el.shapeType || `アイテム ${elements.length - index}`}
                  </span>
                  {el.locked && <Lock size={14} className="text-slate-400" />}
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* 設定パネル */}
        {showSettingsPanel && (
          <aside className="hidden md:flex flex-col w-80 bg-white dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shadow-lg animate-in slide-in-from-right">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h3 className="font-bold text-lg flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <Settings size={18} className="text-orange-500" />
                設定
              </h3>
              <button onClick={() => setShowSettingsPanel(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
              {/* グリッド設定 */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-600 dark:text-slate-300">グリッド</h4>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">表示</span>
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">スナップ</span>
                  <input
                    type="checkbox"
                    checked={snapToGrid}
                    onChange={(e) => setSnapToGrid(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
                <label className="block">
                  <span className="text-sm text-slate-600 dark:text-slate-300">サイズ: {gridSize}px</span>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="10"
                    value={gridSize}
                    onChange={(e) => setGridSize(parseInt(e.target.value))}
                    className="w-full mt-1"
                  />
                </label>
              </div>

              {/* 背景設定 */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-600 dark:text-slate-300">背景</h4>
                <label className="block">
                  <span className="text-sm text-slate-600 dark:text-slate-300">画像をアップロード</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="block w-full text-sm mt-1 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-50 dark:file:bg-indigo-900/50 file:text-indigo-700 dark:file:text-indigo-300 file:font-medium hover:file:bg-indigo-100 dark:hover:file:bg-indigo-900"
                  />
                </label>
                {bgImage && (
                  <>
                    <label className="block">
                      <span className="text-sm text-slate-600 dark:text-slate-300">透明度: {Math.round(bgOpacity * 100)}%</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={bgOpacity * 100}
                        onChange={(e) => setBgOpacity(parseInt(e.target.value) / 100)}
                        className="w-full mt-1"
                      />
                    </label>
                    <button
                      onClick={() => {setBgImage(null); setSuccessMsg('背景画像を削除しました');}}
                      className="w-full bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-4 py-2 rounded-lg font-medium hover:bg-red-100 dark:hover:bg-red-900/30 transition"
                    >
                      背景画像を削除
                    </button>
                  </>
                )}
              </div>

              {/* 選択アイテムの設定 */}
              {selectedIds.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-bold text-sm text-slate-600 dark:text-slate-300">
                    選択中のアイテム ({selectedIds.length})
                  </h4>
                  <label className="block">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      透明度: {Math.round((elements.find(el => selectedIds.includes(el.id))?.opacity || 1) * 100)}%
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={(elements.find(el => selectedIds.includes(el.id))?.opacity || 1) * 100}
                      onChange={(e) => changeOpacity(parseInt(e.target.value))}
                      className="w-full mt-1"
                    />
                  </label>
                </div>
              )}

              {/* その他設定 */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-600 dark:text-slate-300">その他</h4>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">自動保存</span>
                  <input
                    type="checkbox"
                    checked={autoSave}
                    onChange={(e) => setAutoSave(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* スマホボトムナビ */}
      <div className="md:hidden h-16 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-around px-2 z-50 pb-safe shadow-lg">
        <button onClick={() => setShowMobileMenu(true)} className="nav-btn text-indigo-600 dark:text-indigo-400">
          <Plus size={24} />
          <span className="text-[10px] font-bold">追加</span>
        </button>
        <button 
          onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) setSelectedIds([]);}} 
          className={`nav-btn ${multiSelectMode ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {multiSelectMode ? <CheckSquare size={24} /> : <MousePointer2 size={24} />}
          <span className="text-[10px] font-bold">選択</span>
        </button>
        <button 
          onClick={() => {if(selectedIds.length) moveZ('up');}} 
          className={`nav-btn ${selectedIds.length ? 'text-slate-600 dark:text-slate-300' : 'text-slate-300 dark:text-slate-600'}`}
        >
          <Layers size={24} />
          <span className="text-[10px] font-bold">前面</span>
        </button>
        <button 
          onClick={deleteSelected}
          className={`nav-btn ${selectedIds.length ? 'text-red-500 dark:text-red-400' : 'text-slate-300 dark:text-slate-600'}`}
        >
          <Trash2 size={24} />
          <span className="text-[10px] font-bold">削除</span>
        </button>
      </div>

      {/* モバイルメニュー */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm md:hidden animate-in fade-in" onClick={(e) => e.target === e.currentTarget && setShowMobileMenu(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-t-3xl h-[70vh] flex flex-col animate-in slide-in-from-bottom">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
              <h2 className="font-bold text-lg text-slate-700 dark:text-slate-200">アイテム追加</h2>
              <button onClick={() => setShowMobileMenu(false)} className="p-2 bg-slate-100 dark:bg-slate-700 rounded-full">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 grid grid-cols-3 gap-2">
              <button onClick={() => {addText(); setShowMobileMenu(false);}} className="tool-btn-mobile">
                <Type size={20} />
                <span>テキスト</span>
              </button>
              <button onClick={() => {addShape('rect'); setShowMobileMenu(false);}} className="tool-btn-mobile">
                <Square size={20} />
                <span>四角形</span>
              </button>
              <button onClick={() => {addShape('circle'); setShowMobileMenu(false);}} className="tool-btn-mobile">
                <CircleIcon size={20} />
                <span>円</span>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
              <AssetListContent />
            </div>
          </div>
        </div>
      )}

      {/* 出力モーダル */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Share2 className="text-indigo-600 dark:text-indigo-400" />
              出力形式
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => handleExport('PPTX')} className="export-card">
                <Monitor size={28} className="text-orange-500 mb-2" />
                <span className="font-bold text-sm text-slate-700 dark:text-slate-200">PowerPoint</span>
              </button>
              <button onClick={() => handleExport('PDF')} className="export-card">
                <FileText size={28} className="text-red-500 mb-2" />
                <span className="font-bold text-sm text-slate-700 dark:text-slate-200">PDF</span>
              </button>
              <button onClick={() => handleExport('JPG')} className="export-card">
                <ImageIcon size={28} className="text-blue-500 mb-2" />
                <span className="font-bold text-sm text-slate-700 dark:text-slate-200">JPEG</span>
              </button>
              <button onClick={() => handleExport('EXCEL')} className="export-card">
                <Grid size={28} className="text-green-500 mb-2" />
                <span className="font-bold text-sm text-slate-700 dark:text-slate-200">Excel</span>
              </button>
            </div>
            <button 
              onClick={() => setShowExportModal(false)} 
              className="mt-4 w-full py-3 bg-slate-100 dark:bg-slate-700 font-bold rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition"
            >
              キャンセル
            </button>
          </div>
        </div>
      )}

      {/* 読込モーダル */}
      {showLoadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-md animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-700 dark:text-slate-200">プロジェクトを開く</h2>
              <button onClick={() => setShowLoadModal(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition">
                <X size={20} />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto mb-4 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900/50 custom-scrollbar">
              {projectsList.map(p => (
                <button 
                  key={p.id} 
                  onClick={() => loadFromServer(p.id)} 
                  className="w-full text-left p-4 text-sm border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 truncate hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition last:border-0 flex items-center justify-between"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">{p.name.replace('.json', '')}</span>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    {new Date(p.timestamp).toLocaleDateString('ja-JP')}
                  </span>
                </button>
              ))}
              {projectsList.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">保存されたプロジェクトはありません</p>
              )}
            </div>
            <div className="flex gap-2">
              <input 
                id="manualId" 
                placeholder="IDを入力" 
                className="flex-1 border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 p-3 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
              <button 
                onClick={() => loadFromServer(document.getElementById('manualId').value)} 
                className="bg-indigo-600 dark:bg-indigo-500 text-white px-6 rounded-lg text-sm font-bold hover:bg-indigo-700 dark:hover:bg-indigo-600 transition active:scale-95"
              >
                読込
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&display=swap');
        
        * {
          font-family: 'Noto Sans JP', sans-serif;
        }

        @keyframes slide-in-from-bottom {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        
        @keyframes slide-in-from-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        
        @keyframes zoom-in-95 {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        .animate-in {
          animation-duration: 0.2s;
          animation-fill-mode: both;
        }
        
        .slide-in-from-bottom { animation-name: slide-in-from-bottom; }
        .slide-in-from-right { animation-name: slide-in-from-right; }
        .zoom-in-95 { animation-name: zoom-in-95; }
        .fade-in { animation-name: fade-in; }
        
        .toolbar-btn {
          @apply bg-white/10 hover:bg-white/20 text-white px-3 py-2 rounded-lg transition flex items-center gap-1 backdrop-blur active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed;
        }
        
        .toolbar-btn-mobile {
          @apply bg-white/10 hover:bg-white/20 text-white p-2 rounded-lg transition backdrop-blur active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed;
        }
        
        .tool-btn {
          @apply flex flex-col items-center justify-center gap-1 p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition active:scale-95 text-slate-700 dark:text-slate-200;
        }
        
        .tool-btn-mobile {
          @apply flex flex-col items-center justify-center gap-1 p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition active:scale-95 text-slate-700 dark:text-slate-200;
        }
        
        .tool-icon-btn {
          @apply p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed text-slate-600 dark:text-slate-300;
        }
        
        .tool-icon-btn.active {
          @apply bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400;
        }
        
        .export-card {
          @apply flex flex-col items-center justify-center p-6 border-2 border-slate-200 dark:border-slate-600 rounded-xl hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition active:scale-95 bg-white dark:bg-slate-700;
        }
        
        .nav-btn {
          @apply flex flex-col items-center justify-center w-full h-full active:scale-90 transition;
        }
        
        .dpad-btn {
          @apply p-3 bg-slate-100 dark:bg-slate-700 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-full active:bg-indigo-200 dark:active:bg-indigo-900 shadow-sm transition border border-slate-200 dark:border-slate-600;
        }
        
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #CBD5E1;
          border-radius: 4px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94A3B8;
        }
        
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #475569;
        }
        
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #64748b;
        }
        
        .custom-scrollbar-thin::-webkit-scrollbar {
          width: 4px;
          height: 4px;
        }
        
        .pb-safe {
          padding-bottom: env(safe-area-inset-bottom);
        }
      `}</style>
    </div>
  );
}
