import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Text as KonvaText, Transformer, Line, Rect, Circle, Arrow, Star } from 'react-konva';
import useImage from 'use-image';
import { v4 as uuidv4 } from 'uuid';
import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import * as pdfjsLib from 'pdfjs-dist';
import { 
  Save, Trash2, MoveUp, MoveDown, Layout, FolderOpen, 
  Download, FileText, Image as ImageIcon, Type, Search, 
  Copy, Check, Share2, Monitor, Grid, Upload, Users, X, 
  Plus, Layers, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, 
  MousePointer2, CheckSquare, Link, List, AlertTriangle,
  AlignStartVertical, AlignCenterHorizontal, RotateCw, Music,
  Undo, Redo, ZoomIn, ZoomOut, Lock, Unlock, Minus,
  ChevronRight, ChevronLeft, Home, Wand2, FileType, Sparkles,
  Palette, RefreshCw
} from 'lucide-react';

// --- PDF Worker設定 (CDN経由で安定動作) ---
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/**
 * ============================================================================
 * 1. 定数・設定
 * ============================================================================
 */
const A4_WIDTH = 1189;  // px @ 96dpi (approx)
const A4_HEIGHT = 841;
const GRID_SIZE = 50;

/**
 * ============================================================================
 * 2. ユーティリティ関数 (画像処理・解析)
 * ============================================================================
 */

// 画像圧縮処理: メモリクラッシュ防止のため最大サイズを制限してJPEG変換
const processImageData = (file, maxWidth = 1500) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        // アスペクト比を維持してリサイズ
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        // 軽量化のため品質0.75のJPEGへ
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

// PDFを画像に変換する処理 (1ページ目のみ)
const processPdfData = async (file) => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1.5 }); // 画質確保のため1.5倍
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  
  await page.render({ canvasContext: context, viewport: viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.75);
};

// SVGファイルの自動読み込みと構造化
const svgModules = import.meta.glob('/src/assets/svg/**/*.svg', { eager: true, as: 'url' });

const parseSvgStructure = () => {
  const structure = {};
  const flatList = [];
  
  Object.keys(svgModules).forEach((path) => {
    const parts = path.split('/');
    const fileName = parts.pop().replace('.svg', '');
    const folderName = parts.pop();
    const src = svgModules[path];
    
    // フォルダ階層用
    if (!structure[folderName]) structure[folderName] = [];
    structure[folderName].push({ name: decodeURIComponent(fileName), src });
    
    // 検索用フラットリスト
    flatList.push({ 
      name: decodeURIComponent(fileName), 
      folder: decodeURIComponent(folderName), 
      src 
    });
  });
  return { structure, flatList };
};

/**
 * ============================================================================
 * 3. コンポーネント群 (パフォーマンス最適化済み)
 * ============================================================================
 */

// 背景レイヤー (メモ化により再レンダリング防止)
const BackgroundLayer = React.memo(({ src, opacity }) => {
  const [image] = useImage(src);
  if (!src || !image) return null;
  return (
    <KonvaImage 
      image={image} 
      width={A4_WIDTH} 
      height={A4_HEIGHT} 
      opacity={opacity} 
      listening={false} 
    />
  );
});

// ステージ上のアイテム (画像/テキスト/図形)
const StageElement = React.memo(({ data, isSelected, onSelect, onChange }) => {
  const [img] = useImage(data.type === 'image' ? data.src : null);
  const shapeRef = useRef();

  // 画像サイズの計算 (アスペクト比維持)
  let width = 50, height = 50;
  if (data.type === 'image' && img) {
    const maxSize = 80;
    const ratio = img.width / img.height;
    if (ratio >= 1) { 
      width = maxSize; 
      height = maxSize / ratio; 
    } else { 
      height = maxSize; 
      width = maxSize * ratio; 
    }
  }

  // ダブルクリック編集
  const handleDblClick = () => {
    if (data.locked) return;
    if (data.type === 'text') {
      const text = prompt("テキストを編集:", data.text);
      if (text !== null) onChange({ ...data, text });
    } else {
      const label = prompt("ラベルを入力 (空欄で削除):", data.label || "");
      if (label !== null) onChange({ ...data, label });
    }
  };

  // 図形描画ロジック
  const renderShape = () => {
    const props = { 
      fill: data.color || '#6366f1', 
      opacity: data.opacity || 0.8,
      width: 60, height: 60, 
      radius: 30,
      shadowBlur: isSelected ? 5 : 0 
    };
    switch(data.shapeType) {
      case 'rect': return <Rect {...props} width={80} height={60} cornerRadius={4} offsetX={40} offsetY={30} />;
      case 'circle': return <Circle {...props} />;
      case 'star': return <Star numPoints={5} innerRadius={15} outerRadius={30} {...props} />;
      case 'arrow': return <Arrow points={[-30,0, 30,0]} pointerLength={10} pointerWidth={10} stroke={props.fill} strokeWidth={5} />;
      case 'line': return <Line points={[-40,0, 40,0]} stroke={props.fill} strokeWidth={5} lineCap="round" />;
      default: return null;
    }
  };

  return (
    <Group
      id={data.id}
      x={data.x} y={data.y}
      rotation={data.rotation || 0}
      scaleX={data.scaleX || 1} scaleY={data.scaleY || 1}
      opacity={data.opacity || 1}
      ref={shapeRef}
      draggable={!data.locked}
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
      {data.type === 'image' ? (
        <>
          {img ? (
            <KonvaImage image={img} width={width} height={height} offsetX={width/2} offsetY={height/2} />
          ) : (
            <Rect width={40} height={40} fill="#f1f5f9" stroke="#94a3b8" offsetX={20} offsetY={20} cornerRadius={4}/>
          )}
          {data.label && (
            <KonvaText 
              text={data.label} fontSize={14} fill="#2563eb" fontStyle="bold"
              offsetX={(data.label.length * 7) / 2} offsetY={-height/2 - 18}
              stroke="white" strokeWidth={2} listening={false}
            />
          )}
        </>
      ) : data.type === 'shape' ? (
        renderShape()
      ) : (
        <KonvaText 
          text={data.text} fontSize={data.fontSize || 24} 
          fill={data.color || '#333'}
          fontFamily="sans-serif" offsetX={(data.text.length * 12) / 2} offsetY={12}
        />
      )}
      {data.locked && <Lock size={16} className="text-red-500" x={20} y={-20} />}
    </Group>
  );
}, (prev, next) => JSON.stringify(prev.data) === JSON.stringify(next.data) && prev.isSelected === next.isSelected);

/**
 * ============================================================================
 * 4. メインアプリケーション
 * ============================================================================
 */
export default function App() {
  // --- State Hooks ---
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  
  const [bgImage, setBgImage] = useState(null);
  const [bgOpacity, setBgOpacity] = useState(0.4);
  
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectionBox, setSelectionBox] = useState(null);
  const [clipboard, setClipboard] = useState([]);
  
  const [currentId, setCurrentId] = useState(uuidv4().slice(0, 8));
  const [projectName, setProjectName] = useState("無題のプロジェクト");
  
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [isLoading, setIsLoading] = useState(false);
  
  // UI表示制御
  const [showExportModal, setShowExportModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCounter, setShowCounter] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  
  const [projectsList, setProjectsList] = useState([]);

  // アセットデータ
  const { structure: assets, flatList: allAssets } = useMemo(() => parseSvgStructure(), []);
  
  const stageRef = useRef(null);
  const transformerRef = useRef(null);

  // --- 履歴管理システム ---
  const pushHistory = useCallback((newEls) => {
    const newHist = history.slice(0, historyIndex + 1);
    newHist.push(JSON.parse(JSON.stringify(newEls)));
    if (newHist.length > 50) newHist.shift(); // 履歴制限
    setHistory(newHist);
    setHistoryIndex(newHist.length - 1);
  }, [history, historyIndex]);

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(prev => prev - 1);
      setElements(history[historyIndex - 1]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(prev => prev + 1);
      setElements(history[historyIndex + 1]);
    }
  };

  // --- スマートアセット検索 (ファイル名からアイテムを特定) ---
  const findBestAsset = (keywords) => {
    // 1. キーワードを含むファイルをフィルタ
    let candidates = allAssets.filter(asset => 
      keywords.some(k => asset.name.includes(k) || asset.folder.includes(k))
    );
    // 2. 「上」「Top」が含まれるもの（平面図用）を優先
    const topView = candidates.find(c => c.name.includes('上') || c.name.includes('top'));
    if (topView) return topView.src;
    
    // 3. なければ「A」タイプ
    const typeA = candidates.find(c => c.name.includes('A'));
    if (typeA) return typeA.src;

    // 4. なければ最初の候補
    return candidates.length > 0 ? candidates[0].src : null;
  };

  /**
   * ==========================================================================
   * 5. 高精度プリセット配置ロジック (スペース・間隔を考慮)
   * ==========================================================================
   */
  const applyPreset = (type) => {
    const cx = A4_WIDTH / 2;
    const cy = A4_HEIGHT * 0.72; // 少し下寄りを基準
    const newEls = [];

    // アセット画像の取得
    const chairSrc = findBestAsset(['椅子A上', '椅子丸', '椅子', 'chair']);
    const standSrc = findBestAsset(['譜面台A', '譜面台', 'stand']);
    const pianoSrc = findBestAsset(['グランドピアノ', 'piano']);
    const timpSrc  = findBestAsset(['ティンパニ', 'timpani']);
    const bassSrc  = findBestAsset(['コントラバス', 'bass']);

    // 配置ヘルパー
    const add = (name, x, y, rot, src, label='') => {
      newEls.push({
        id: uuidv4(),
        type: src ? 'image' : 'shape',
        shapeType: 'rect', // 画像がない場合は四角形
        src: src,
        color: '#cbd5e1',
        text: src ? null : name,
        label: label || name,
        x, y, rotation: rot, scaleX: 1, scaleY: 1
      });
    };

    if (type === 'quartet') {
      // --- 弦楽四重奏 (美しい扇形配置) ---
      // 奏者同士がアイコンタクトを取れるよう、深めのカーブで配置
      const config = [
        {label: '1st Vn', angle: 200}, 
        {label: '2nd Vn', angle: 230},
        {label: 'Va',     angle: 310}, 
        {label: 'Vc',     angle: 340}
      ];
      config.forEach(c => {
        const rad = c.angle * Math.PI / 180;
        const radius = 200;
        const x = cx + radius * Math.cos(rad);
        const y = cy + radius * Math.sin(rad) * 0.7; // 楕円補正
        add(c.label, x, y, c.angle+90, chairSrc, c.label);
        // 譜面台は少し前へ
        if(standSrc) add('譜面台', x - 40*Math.cos(rad), y - 40*Math.sin(rad), c.angle+90, standSrc);
      });
    } 
    else if (type === 'orchestra') {
      // --- フルオーケストラ (2管編成) ---
      // 弦楽器 (5部)
      const strings = [
        {name:'1st Vn', r:280, s:165, e:225, c:8}, // 外側
        {name:'2nd Vn', r:380, s:165, e:225, c:6},
        {name:'Va',     r:380, s:315, e:375, c:6},
        {name:'Vc',     r:280, s:315, e:375, c:6},
        {name:'Cb',     r:480, s:300, e:360, c:4, src:bassSrc} // コントラバスは後ろ
      ];
      strings.forEach(sec => {
        const step = (sec.e - sec.s) / (sec.c - 1);
        for(let i=0; i<sec.c; i++){
          const deg = sec.s + step * i;
          const rad = deg * Math.PI / 180;
          const x = cx + sec.r * Math.cos(rad);
          const y = cy + sec.r * Math.sin(rad) * 0.7;
          add(sec.name, x, y, deg+90, sec.src || chairSrc, sec.name);
          // プルトごとの譜面台 (2人で1つ)
          if(standSrc && i % 2 === 0 && !sec.src) {
            add('譜面台', x - 35*Math.cos(rad), y - 35*Math.sin(rad), deg+90, standSrc);
          }
        }
      });

      // 木管 (ひな壇)
      const woodwinds = [
        {names:['Fl','Fl','Ob','Ob'], y:cy-160},
        {names:['Cl','Cl','Fg','Fg'], y:cy-230}
      ];
      woodwinds.forEach(row => {
        row.names.forEach((inst, i) => {
          const x = cx - 120 + i * 80; // 間隔を広めに
          add(inst, x, row.y, 0, chairSrc, inst);
          if(standSrc) add('譜面台', x, row.y+40, 0, standSrc);
        });
      });

      // 金管
      for(let i=0; i<4; i++) add('Hr', cx - 180 - i*60, cy-300, 15, chairSrc, 'Hr');
      for(let i=0; i<3; i++) add('Trp', cx + 100 + i*70, cy-300, -15, chairSrc, 'Trp');
      for(let i=0; i<3; i++) add('Trb', cx + 100 + i*70, cy-370, -15, chairSrc, 'Trb');
      add('Tuba', cx + 320, cy-370, -20, chairSrc, 'Tuba');

      // 打楽器
      if(timpSrc) add('Timp', cx - 250, cy-380, 20, timpSrc, 'Timp');
      
      // 指揮者
      add('Cond', cx, cy+100, 0, null, 'Conductor');
    }
    else if (type === 'bigband') {
      // --- ビッグバンド (典型的なひな壇配置) ---
      const rows = [
        {y: cy-50, count:5, name:'Sax'},
        {y: cy-130, count:4, name:'Trb'},
        {y: cy-210, count:4, name:'Trp'}
      ];
      rows.forEach(r => {
        const startX = cx - ((r.count-1) * 50); // 中央揃え計算
        for(let i=0; i<r.count; i++){
          add(r.name, startX + i*100, r.y, 0, chairSrc, r.name);
          if(standSrc) add('譜面台', startX + i*100, r.y+40, 0, standSrc);
        }
      });
      // リズム隊
      if(pianoSrc) add('Pf', cx - 450, cy, -15, pianoSrc, 'Pf');
      add('Dr', cx + 350, cy - 80, 0, null, 'Drums'); // ドラム
      add('Bass', cx + 450, cy, -20, chairSrc, 'Bass');
      add('Gt', cx - 350, cy + 50, 20, chairSrc, 'Gt');
    }

    const updatedElements = [...elements, ...newEls];
    setElements(updatedElements);
    pushHistory(updatedElements);
    setShowPresetMenu(false);
    setShowMobileMenu(false);
    setMsg({type:'success', text:`${type} を配置しました`});
  };

  // --- 要素更新ラッパー (スナップ機能付き) ---
  const updateElement = (newAttr) => {
    if (snapToGrid) {
      newAttr.x = Math.round(newAttr.x / 50) * 50;
      newAttr.y = Math.round(newAttr.y / 50) * 50;
    }
    setElements(prev => prev.map(el => el.id === newAttr.id ? newAttr : el));
  };

  /**
   * ==========================================================================
   * 6. API通信 & 保存・共有処理 (自然な連動)
   * ==========================================================================
   */
  
  // 保存処理 (自動実行対応)
  const saveToServer = async (silent = false) => {
    if (!currentId) return false;
    if (!silent) setIsLoading(true);
    
    try {
      const data = { 
        id: currentId, 
        name: projectName, 
        elements, 
        bgImage, 
        bgOpacity, 
        timestamp: new Date().toISOString() 
      };
      
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
      });

      if (res.ok) {
        if (!silent) setMsg({type:'success', text:`保存しました (ID: ${currentId})`});
        // URLを更新
        const newUrl = `${window.location.pathname}?id=${currentId}`;
        window.history.pushState({}, '', newUrl);
        fetchProjectList(); // リスト更新
        return true;
      } else {
        const err = await res.json();
        if (!silent) setMsg({type:'error', text:`保存失敗: ${err.error}`});
      }
    } catch(e) {
      if (!silent) setMsg({type:'error', text:"通信エラー: サーバーを確認してください"});
    } finally {
      if (!silent) setIsLoading(false);
    }
    return false;
  };

  // 共有ボタン (保存 → URLコピー)
  const handleShare = async () => {
    // まず保存を実行
    const saved = await saveToServer(true);
    if (saved) {
      const url = `${window.location.origin}${window.location.pathname}?id=${currentId}`;
      navigator.clipboard.writeText(url);
      setMsg({type:'success', text:"保存して共有リンクをコピーしました！"});
    } else {
      setMsg({type:'error', text:"保存できなかったため共有できませんでした"});
    }
  };

  // 読み込み処理
  const loadFromServer = async (targetId) => {
    if (!targetId) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/load?id=${targetId}`);
      if (res.ok) {
        const data = await res.json();
        setElements(data.elements || []);
        setBgImage(data.bgImage || null);
        setProjectName(data.name || "無題");
        setCurrentId(targetId);
        setShowLoadModal(false);
        setMsg({type:'success', text:"プロジェクトを開きました"});
      } else {
        setMsg({type:'error', text:"プロジェクトが見つかりません"});
      }
    } catch (e) {
      setMsg({type:'error', text:"読み込みエラー"});
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjectList = async () => {
    try {
      const res = await fetch('/api/list');
      if (res.ok) setProjectsList(await res.json());
    } catch (e) {}
  };

  // ファイル読込 (画像/PDFの分岐)
  const handleFileImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsLoading(true);
    
    try {
      let dataURL = "";
      if (file.type === 'application/pdf') {
        dataURL = await processPdfData(file);
      } else {
        dataURL = await processImageData(file);
      }
      setBgImage(dataURL);
      setMsg({type:'success', text:"下絵を読み込みました"});
    } catch (err) {
      console.error(err);
      setMsg({type:'error', text:"ファイルの読み込みに失敗しました"});
    } finally {
      setIsLoading(false);
    }
  };

  // エクスポート処理
  const handleExport = async (type) => {
    // エクスポート前に自動保存
    await saveToServer(true);
    setShowExportModal(false);
    setSelectedIds([]); // 選択解除

    setTimeout(() => {
      const stage = stageRef.current;
      // 高画質用倍率
      const pixelRatio = 2;
      const dataURL = stage.toDataURL({ pixelRatio, mimeType: type==='JPG'?'image/jpeg':'image/png', quality: 1 });
      
      const pxToInch = 0.010416; // 96dpi -> inch

      if (type === 'PPTX') {
        const pptx = new PptxGenJS();
        const slide = pptx.addSlide();
        
        // 白背景を追加 (透過防止)
        slide.addShape(pptx.ShapeType.rect, { x:0, y:0, w:11.69, h:8.27, fill:'FFFFFF' });
        slide.addText(projectName, { x:0.5, y:0.2, fontSize:18 });

        // 要素を個別にPPTXシェイプ/画像として配置
        elements.forEach(el => {
          const w = (el.type==='image' ? 50 : 100) * (el.scaleX||1) * pxToInch;
          const h = (el.type==='image' ? 50 : 30) * (el.scaleY||1) * pxToInch;
          const x = (el.x * pxToInch) - (w/2);
          const y = (el.y * pxToInch) - (h/2);
          const rot = el.rotation || 0;

          if (el.type === 'image') {
            slide.addImage({ path: el.src, x, y, w, h, rotate: rot });
            // ラベルがある場合
            if (el.label) {
              slide.addText(el.label, { x: x, y: y+h, w: w, fontSize: 10, align:'center', color:'0000FF' });
            }
          } else {
            slide.addText(el.text, { x, y, w, h, fontSize: 12, rotate: rot });
          }
        });
        pptx.writeFile({ fileName: `${projectName}.pptx` });
      } 
      else if (type === 'PDF') {
        const doc = new jsPDF('l', 'px', [A4_WIDTH, A4_HEIGHT]);
        doc.addImage(dataURL, 'PNG', 0, 0, A4_WIDTH, A4_HEIGHT);
        doc.save(`${projectName}.pdf`);
      } 
      else if (type === 'JPG') {
        const link = document.createElement('a');
        link.download = `${projectName}.jpg`;
        link.href = dataURL;
        link.click();
      } 
      else if (type === 'EXCEL') {
        // 備品リスト出力
        const counts = elements.reduce((acc, el) => {
          const key = el.label || el.name || (el.type === 'text' ? 'テキスト' : 'アイテム');
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
        const ws = XLSX.utils.json_to_sheet(Object.entries(counts).map(([k,v])=>({ "品目":k, "数量":v })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "List");
        XLSX.writeFile(wb, `${projectName}_list.xlsx`);
      }
    }, 100);
  };

  /**
   * ==========================================================================
   * 7. キーボード操作・マウス操作イベント
   * ==========================================================================
   */
  const handleSelect = (id) => {
    if (multiSelectMode) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  const handleStageMouseDown = (e) => {
    if (e.target === e.target.getStage()) {
      if (!multiSelectMode) setSelectedIds([]);
      const pos = e.target.getStage().getPointerPosition();
      setSelectionBox({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
    }
  };

  const handleStageMouseMove = (e) => {
    if (selectionBox) {
      const pos = e.target.getStage().getPointerPosition();
      setSelectionBox({ ...selectionBox, x2: pos.x, y2: pos.y });
    }
  };

  const handleStageMouseUp = () => {
    if (selectionBox) {
      const x1 = Math.min(selectionBox.x1, selectionBox.x2);
      const x2 = Math.max(selectionBox.x1, selectionBox.x2);
      const y1 = Math.min(selectionBox.y1, selectionBox.y2);
      const y2 = Math.max(selectionBox.y1, selectionBox.y2);
      
      if (Math.abs(x2-x1) > 5 && Math.abs(y2-y1) > 5) {
        const found = elements.filter(el => 
          el.x >= x1 && el.x <= x2 && el.y >= y1 && el.y <= y2
        ).map(e => e.id);
        
        setSelectedIds(multiSelectMode ? [...new Set([...selectedIds, ...found])] : found);
      }
      setSelectionBox(null);
    }
  };

  // ショートカット
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      
      // Delete
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          setElements(p => p.filter(el => !selectedIds.includes(el.id)));
          setSelectedIds([]);
        }
      }
      // Ctrl+C / V / Z / Y / S
      if ((e.ctrlKey || e.metaKey)) {
        if (e.key === 'c') setClipboard(elements.filter(el => selectedIds.includes(el.id)));
        if (e.key === 'v' && clipboard.length > 0) {
          const newEls = clipboard.map(el => ({ ...el, id: uuidv4(), x: el.x + 20, y: el.y + 20 }));
          setElements(p => [...p, ...newEls]);
          setSelectedIds(newEls.map(e => e.id));
        }
        if (e.key === 'z') undo();
        if (e.key === 'y') redo();
        if (e.key === 's') { e.preventDefault(); saveToServer(); }
      }
      // 矢印キー移動
      if (selectedIds.length > 0 && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        setElements(prev => prev.map(el => {
          if (!selectedIds.includes(el.id)) return el;
          if (e.key === 'ArrowUp') return { ...el, y: el.y - step };
          if (e.key === 'ArrowDown') return { ...el, y: el.y + step };
          if (e.key === 'ArrowLeft') return { ...el, x: el.x - step };
          if (e.key === 'ArrowRight') return { ...el, x: el.x + step };
          return el;
        }));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, clipboard, elements, historyIndex]);

  // 整列・回転ツール
  const alignElements = (type) => {
    if (selectedIds.length < 2) return;
    const targets = elements.filter(el => selectedIds.includes(el.id));
    let newEls = [...elements];
    
    if (type === 'top') {
      const val = Math.min(...targets.map(e => e.y));
      newEls = newEls.map(e => selectedIds.includes(e.id) ? { ...e, y: val } : e);
    } else if (type === 'distributeX') {
      const sorted = [...targets].sort((a,b) => a.x - b.x);
      const span = sorted[sorted.length-1].x - sorted[0].x;
      const step = span / (sorted.length - 1);
      sorted.forEach((el, i) => {
        newEls = newEls.map(e => e.id === el.id ? { ...e, x: sorted[0].x + step * i } : e);
      });
    }
    setElements(newEls);
    pushHistory(newEls);
  };

  const rotateSelected = (deg) => {
    const newEls = elements.map(e => selectedIds.includes(e.id) ? { ...e, rotation: (e.rotation||0) + deg } : e);
    setElements(newEls);
    pushHistory(newEls);
  };

  /**
   * ==========================================================================
   * 8. UIレンダリング (レスポンシブ対応)
   * ==========================================================================
   */
  const AssetListContent = () => (
    <div className="space-y-4 pb-24">
      {/* ツールボタン */}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={()=>{const t=prompt("テキスト:"); if(t) setElements(p=>[...p,{id:uuidv4(),type:'text',text:t,x:A4_WIDTH/2,y:A4_HEIGHT/2}])}} className="py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow hover:bg-indigo-700 transition"><Type size={16}/> 文字</button>
        <button onClick={()=>setShowPresetMenu(!showPresetMenu)} className="py-3 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border hover:bg-slate-200 transition"><Music size={16}/> プリセット</button>
      </div>
      
      {/* プリセットメニュー */}
      {showPresetMenu && (
        <div className="bg-slate-50 border rounded-xl p-2 space-y-1 animate-in zoom-in-95">
          <button onClick={()=>applyPreset('quartet')} className="w-full text-left p-2 hover:bg-white rounded text-xs font-bold text-indigo-700">🎻 弦楽四重奏</button>
          <button onClick={()=>applyPreset('orchestra')} className="w-full text-left p-2 hover:bg-white rounded text-xs font-bold text-indigo-700">🎻 オーケストラ(2管)</button>
          <button onClick={()=>applyPreset('bigband')} className="w-full text-left p-2 hover:bg-white rounded text-xs font-bold text-indigo-700">🎷 ビッグバンド</button>
        </div>
      )}

      {/* 図形追加 */}
      <button onClick={()=>{setElements(p=>[...p, {id:uuidv4(), type:'shape', shapeType:'rect', x:A4_WIDTH/2, y:A4_HEIGHT/2, color:'#64748b'}])}} className="w-full py-2 bg-slate-100 rounded text-xs font-bold text-slate-600 hover:bg-slate-200 flex justify-center items-center gap-2">⬜ 四角形を追加</button>

      {/* アセットリスト (SVG) */}
      {Object.entries(assets).map(([folder, items]) => (
        <details key={folder} className="group">
          <summary className="flex items-center justify-between cursor-pointer p-2 hover:bg-slate-50 rounded-lg font-bold text-xs text-slate-500 uppercase select-none transition">
            <span className="flex items-center gap-2"><FolderOpen size={14}/> {folder}</span>
          </summary>
          <div className="grid grid-cols-4 md:grid-cols-3 gap-2 pl-2 mt-1">
            {items.map(item => (
              <button key={item.name} onClick={()=>{
                setElements(p=>[...p, {id:uuidv4(),type:'image',src:item.src,label:item.name,x:A4_WIDTH/2,y:A4_HEIGHT/2,rotation:0}]); 
                setShowMobileMenu(false);
              }} className="aspect-square bg-white border rounded flex flex-col items-center justify-center p-1 hover:border-indigo-500 shadow-sm transition active:scale-95 group/item">
                <img src={item.src} className="w-full h-8 object-contain mb-1" />
                <span className="text-[8px] truncate w-full text-center text-slate-400 group-hover/item:text-indigo-600">{item.name}</span>
              </button>
            ))}
          </div>
        </details>
      ))}

      {/* ファイル読み込みボタン */}
      <label className="flex items-center justify-center gap-2 w-full py-3 bg-white border border-dashed border-slate-300 rounded-xl text-xs font-bold text-slate-500 cursor-pointer hover:bg-indigo-50 transition">
        {isLoading ? <RefreshCw className="animate-spin" size={16}/> : <Upload size={16}/>} 下絵読込(PDF/画像)
        <input type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileImport} disabled={isLoading}/>
      </label>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden flex-col md:flex-row">
      
      {/* PCサイドバー */}
      <aside className="hidden md:flex w-80 bg-white border-r flex-col z-20 shadow-xl">
        <div className="p-5 border-b flex justify-between items-center"><h1 className="font-extrabold text-xl text-indigo-600 flex items-center gap-2"><Layout size={24}/> StagePro</h1></div>
        <div className="flex-1 overflow-y-auto p-3 custom-scrollbar"><AssetListContent /></div>
      </aside>

      {/* メインエリア */}
      <main className="flex-1 flex flex-col relative h-full">
        {/* ヘッダー */}
        <header className="h-16 bg-white border-b px-4 flex items-center justify-between z-10 shrink-0 shadow-sm">
          <div className="flex items-center gap-2 overflow-hidden flex-1">
             <input value={projectName} onChange={e=>setProjectName(e.target.value)} className="text-lg font-bold bg-transparent outline-none w-24 md:w-64 placeholder-slate-300 truncate" placeholder="プロジェクト名"/>
             <div className="flex items-center gap-1 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 text-xs shrink-0 min-w-[140px]">
               <span className="font-mono text-slate-500">ID:</span>
               <input value={currentId} readOnly className="bg-transparent font-mono font-bold text-slate-800 w-full outline-none truncate" />
             </div>
             <button onClick={handleShare} className="p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 transition active:scale-95" title="保存して共有"><Link size={16}/></button>
          </div>
          <div className="flex items-center gap-1 md:gap-3 shrink-0">
             {selectedIds.length > 0 && (
               <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-lg mr-2 animate-in fade-in">
                 <button onClick={()=>alignElements('top')} className="p-1.5 hover:bg-white rounded" title="上揃え"><AlignStartVertical size={18}/></button>
                 <button onClick={()=>alignElements('distributeX')} className="p-1.5 hover:bg-white rounded" title="等間隔"><AlignHorizontalDistributeCenter size={18}/></button>
                 <button onClick={()=>rotateSelected(45)} className="p-1.5 hover:bg-white rounded" title="回転"><RotateCw size={18}/></button>
                 <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,locked:!e.locked}:e))} className="p-1.5 hover:bg-white rounded text-red-500" title="ロック"><Lock size={18}/></button>
               </div>
             )}
             <button onClick={()=>setShowCounter(!showCounter)} className={`btn-secondary ${showCounter?'bg-slate-200':''}`} title="備品リスト"><List size={18}/></button>
             <button onClick={() => {fetchProjectList(); setShowLoadModal(true)}} className="btn-secondary"><Search size={18}/></button>
             <button onClick={() => setShowExportModal(true)} className="btn-secondary"><Share2 size={18}/></button>
             <button onClick={()=>saveToServer()} className="btn-primary"><Save size={18}/> 保存</button>
          </div>
        </header>

        {/* 備品カウンター (オーバーレイ) */}
        {showCounter && (
          <div className="absolute top-20 right-4 z-40 bg-white/90 backdrop-blur shadow-xl border border-slate-200 rounded-xl p-4 w-64 max-h-[50vh] overflow-y-auto animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-2 border-b pb-1"><h3 className="font-bold text-sm text-slate-600">備品集計</h3><button onClick={()=>setShowCounter(false)}><X size={14}/></button></div>
            {Object.entries(elements.reduce((acc, el) => {
              const key = el.label || el.name || (el.type === 'text' ? 'テキスト' : 'アイテム');
              acc[key] = (acc[key] || 0) + 1; return acc;
            }, {})).map(([name, count]) => (
              <div key={name} className="flex justify-between text-xs py-1 border-b border-slate-100 last:border-0"><span className="truncate w-40">{name}</span><span className="font-bold bg-slate-100 px-2 rounded-full">{count}</span></div>
            ))}
          </div>
        )}

        {/* トースト通知 */}
        {msg.text && (
          <div className={`fixed top-20 left-1/2 -translate-x-1/2 px-6 py-2 rounded-full shadow-xl z-50 font-bold text-sm flex items-center gap-2 animate-in slide-in-from-top-4 ${msg.type==='error'?'bg-red-500 text-white':'bg-slate-800 text-white'}`}>
            {msg.type==='error'?<AlertTriangle size={16}/>:<Check size={16}/>} {msg.text}
            <button onClick={()=>setMsg({type:'',text:''})}><X size={14} className="opacity-50 hover:opacity-100"/></button>
          </div>
        )}

        {/* キャンバスエリア */}
        <div className="flex-1 bg-slate-200 overflow-auto flex justify-center items-center p-8 custom-scrollbar relative">
          <div className="bg-white shadow-2xl relative shrink-0" style={{ width: A4_WIDTH, height: A4_HEIGHT }}>
             <Stage width={A4_WIDTH} height={A4_HEIGHT} ref={stageRef} 
               onMouseDown={handleStageMouseDown} onMouseMove={handleStageMouseMove} onMouseUp={handleStageMouseUp}
               onTouchStart={handleStageMouseDown} onTouchMove={handleStageMouseMove} onTouchEnd={handleStageMouseUp}
             >
               <Layer>
                 {/* 白背景 (JPEG透過対策) */}
                 <Rect x={0} y={0} width={A4_WIDTH} height={A4_HEIGHT} fill="white" listening={false} shadowColor="black" shadowBlur={20} shadowOpacity={0.1}/>
                 {bgImage && <BackgroundLayer src={bgImage} opacity={bgOpacity}/>}
                 {/* グリッド */}
                 {[...Array(24)].map((_, i) => <Line key={'v'+i} points={[i*50,0,i*50,A4_HEIGHT]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                 {[...Array(17)].map((_, i) => <Line key={'h'+i} points={[0,i*50,A4_WIDTH,i*50]} stroke="#f1f5f9" strokeWidth={1} listening={false}/>)}
                 {/* アイテム */}
                 {elements.map((el) => <StageElement key={el.id} data={el} isSelected={selectedIds.includes(el.id)} onSelect={()=>handleSelect(el.id)} onChange={updateElement} />)}
                 {/* 範囲選択ボックス */}
                 {selectionBox && <Rect x={Math.min(selectionBox.x1, selectionBox.x2)} y={Math.min(selectionBox.y1, selectionBox.y2)} width={Math.abs(selectionBox.x2-selectionBox.x1)} height={Math.abs(selectionBox.y2-selectionBox.y1)} fill="rgba(79, 70, 229, 0.1)" stroke="#4f46e5" listening={false}/>}
                 <Transformer ref={transformerRef} boundBoxFunc={(old, newBox) => newBox.width < 5 ? old : newBox} />
               </Layer>
             </Stage>
          </div>
          
          {/* モバイルD-pad (スマホ時のみ表示) */}
          {selectedIds.length > 0 && (
            <div className="fixed bottom-24 right-4 md:bottom-8 md:right-8 flex flex-col items-center gap-1 bg-white/90 backdrop-blur p-2 rounded-2xl shadow-xl border border-slate-200 z-50 animate-in zoom-in md:hidden">
               <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,y:e.y-10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowUp size={20}/></button>
               <div className="flex gap-2"><button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,x:e.x-10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowLeft size={20}/></button><button onClick={()=>rotateSelected(45)} className="p-3 bg-indigo-50 text-indigo-600 rounded-full"><RotateCw size={20}/></button><button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,x:e.x+10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowRight size={20}/></button></div>
               <button onClick={()=>setElements(p=>p.map(e=>selectedIds.includes(e.id)?{...e,y:e.y+10}:e))} className="p-3 bg-slate-100 rounded-full"><ArrowDown size={20}/></button>
            </div>
          )}
        </div>
      </main>

      {/* スマホボトムナビ */}
      <div className="md:hidden h-16 bg-white border-t flex items-center justify-around px-2 z-50 pb-safe shadow-lg">
        <button onClick={() => setShowMobileMenu(true)} className="nav-btn text-indigo-600"><Plus size={24}/><span className="text-[10px] font-bold">追加</span></button>
        <button onClick={() => {setMultiSelectMode(!multiSelectMode); if(multiSelectMode) {setSelectedIds([]);}}} className={`nav-btn ${multiSelectMode ? 'text-indigo-600 bg-indigo-50 rounded-xl' : 'text-slate-500'}`}>{multiSelectMode ? <CheckSquare size={24}/> : <MousePointer2 size={24}/>}<span className="text-[10px] font-bold">選択</span></button>
        <button onClick={() => {if(selectedIds.length) {const t=elements.filter(e=>selectedIds.includes(e.id)); const o=elements.filter(e=>!selectedIds.includes(e.id)); setElements([...o, ...t]);}}} className={`nav-btn ${selectedIds.length ? 'text-slate-600':'text-slate-300'}`}><Layers size={24}/><span className="text-[10px] font-bold">前面</span></button>
        <button onClick={() => {if(selectedIds.length) {setElements(prev=>prev.filter(e=>!selectedIds.includes(e.id))); setSelectedIds([]);}}} className={`nav-btn ${selectedIds.length ? 'text-red-500':'text-slate-300'}`}><Trash2 size={24}/><span className="text-[10px] font-bold">削除</span></button>
      </div>

      {/* モバイルメニュー */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end" onClick={e=>e.target===e.currentTarget&&setShowMobileMenu(false)}>
          <div className="bg-white rounded-t-3xl h-[70vh] flex flex-col animate-in slide-in-from-bottom shadow-2xl">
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
             <div className="max-h-48 overflow-y-auto mb-4 border rounded-xl bg-slate-50 shadow-inner">
               {projectsList.map(p => <button key={p.id} onClick={()=>loadFromServer(p.id)} className="w-full text-left p-3 text-sm border-b bg-white truncate hover:bg-indigo-50 flex justify-between"><span>{p.name.replace('.json','')}</span><span className="text-slate-400 text-[10px]">{p.id}</span></button>)}
               {projectsList.length===0 && <p className="p-4 text-center text-xs text-slate-400">履歴なし</p>}
             </div>
             <div className="flex gap-2">
               <input id="manualId" placeholder="IDを入力" className="flex-1 border p-2 rounded-lg text-sm"/><button onClick={()=>loadFromServer(document.getElementById('manualId').value)} className="bg-slate-800 text-white px-4 rounded-lg text-sm font-bold">読込</button>
             </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-primary { @apply bg-slate-900 text-white px-3 py-2 rounded-full font-bold shadow hover:bg-slate-800 transition flex items-center gap-1 text-xs md:text-sm active:scale-95 disabled:opacity-50; }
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