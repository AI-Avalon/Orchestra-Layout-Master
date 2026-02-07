import React from 'react';
import { Stage, Layer, Rect, Text, Group, Line, Image as KonvaImage, Transformer } from 'react-konva';
import useImage from 'use-image';

// SVG画像の代替用コンポーネント (ファイルがあればそれを、なければ図形を描画)
const SvgItem = ({ type, width = 30, height = 30 }) => {
  // public/svg/chair.svg があれば読み込む
  const [image] = useImage(`/svg/${type}.svg`);
  
  if (image) {
    return <KonvaImage image={image} width={width} height={height} offsetX={width/2} offsetY={height/2} />;
  }

  // ファイルがない場合のフォールバック描画
  if (type === 'chair') return <Rect width={24} height={24} offsetX={12} offsetY={12} fill="white" stroke="#333" cornerRadius={4} />;
  if (type === 'stand') return <Group><Line points={[-10,0,10,0]} stroke="#333" strokeWidth={2}/><Line points={[0,-5,0,5]} stroke="#333" strokeWidth={1}/></Group>;
  if (type === 'podium') return <Rect width={60} height={40} offsetX={30} offsetY={20} fill="white" stroke="#333" />;
  
  return <Circle radius={10} fill="gray" />;
};

const URLImage = ({ src, ...props }) => {
  const [img] = useImage(src);
  return <KonvaImage image={img} {...props} />;
};

export default function CanvasArea({ stageRef, elements, setElements, bgImage, selectedId, selectElement }) {
  const transformerRef = React.useRef();

  React.useEffect(() => {
    if (selectedId && transformerRef.current) {
      const node = stageRef.current.findOne('#' + selectedId);
      if (node) {
        transformerRef.current.nodes([node]);
        transformerRef.current.getLayer().batchDraw();
      }
    } else {
      transformerRef.current?.nodes([]);
    }
  }, [selectedId, elements]);

  const handleDragEnd = (e, id) => {
    const newEls = elements.map(el => 
      el.id === id ? { ...el, x: e.target.x(), y: e.target.y(), rotation: e.target.rotation() } : el
    );
    setElements(newEls);
  };

  return (
    <div className="flex-1 bg-slate-200 overflow-auto flex justify-center items-center p-8">
      <div className="bg-white shadow-2xl">
        <Stage width={1189} height={841} ref={stageRef} onMouseDown={e => {
          if (e.target === e.target.getStage()) selectElement(null);
        }}>
          <Layer>
            {/* 1間(1818mm)グリッドの目安 (約90px換算とする) */}
            {[...Array(20)].map((_, i) => (
              <Line key={'v'+i} points={[i*90, 0, i*90, 841]} stroke="#f0f0f0" strokeWidth={1} />
            ))}
             {[...Array(15)].map((_, i) => (
              <Line key={'h'+i} points={[0, i*90, 1189, i*90]} stroke="#f0f0f0" strokeWidth={1} />
            ))}

            {/* 背景画像 */}
            {bgImage && <URLImage src={bgImage} x={0} y={0} width={1189} height={841} opacity={0.5} />}

            {/* 配置エレメント */}
            {elements.map((el) => (
              <Group
                key={el.id}
                id={el.id}
                x={el.x}
                y={el.y}
                rotation={el.rotation}
                draggable
                onClick={() => selectElement(el.id)}
                onDragEnd={(e) => handleDragEnd(e, el.id)}
              >
                {el.type === 'text' ? (
                   <Text text={el.text || "Text"} fontSize={14} fill="black" />
                ) : el.type === 'dotted-line' ? (
                   <Line points={[0, 0, 100, 0]} stroke="black" dash={[5, 5]} strokeWidth={2} />
                ) : (
                   <SvgItem type={el.type} />
                )}
              </Group>
            ))}

            {/* 選択枠 */}
            <Transformer ref={transformerRef} />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}