import React, { useCallback, useRef } from 'react';
import {
  Group,
  Image as KonvaImage,
  Text as KonvaText,
  Rect,
  Circle,
  Arrow,
  Star,
  Line,
} from 'react-konva';
import { DEFAULT_SHAPE_COLOR } from '../../constants/layout';
import { useCachedImage } from '../../utils/imageCache';

let measureContext = null;

function measureTextWidth(text, font) {
  if (!text) return 0;
  if (typeof document === 'undefined') {
    return text.length * 8;
  }
  if (!measureContext) {
    const canvas = document.createElement('canvas');
    measureContext = canvas.getContext('2d');
  }
  if (!measureContext) {
    return text.length * 8;
  }
  measureContext.font = font;
  return Math.ceil(measureContext.measureText(text).width);
}

function computeImageDisplaySize(img, entry, d) {
  if (Number.isFinite(d?.w) && d.w > 0 && Number.isFinite(d?.h) && d.h > 0) {
    return { w: d.w, h: d.h };
  }
  if (!img) return { w: 50, h: 50 };
  const nw = entry?.naturalWidth || img.width || 100;
  const nh = entry?.naturalHeight || img.height || 100;
  const ratio = nh > 0 ? nw / nh : 1;
  if (ratio >= 1) {
    return { w: 80, h: 80 / ratio };
  }
  return { w: 80 * ratio, h: 80 };
}

function renderShapeNode(d) {
  const color = d.color || DEFAULT_SHAPE_COLOR;
  const label = d.label || '';
  const lw = label ? Math.max(24, measureTextWidth(label, 'bold 11px sans-serif') + 8) : 0;
  const invRotation = -(d.rotation || 0);

  let geometry = null;
  let isLinear = false;

  switch (d.shapeType) {
    case 'rect':
      geometry = (
        <Rect
          width={80}
          height={60}
          fill={color}
          opacity={0.85}
          cornerRadius={4}
          offsetX={40}
          offsetY={30}
          perfectDrawEnabled={false}
          shadowForStrokeEnabled={false}
        />
      );
      break;
    case 'circle':
      geometry = (
        <Circle
          radius={30}
          fill={color}
          opacity={0.85}
          perfectDrawEnabled={false}
          shadowForStrokeEnabled={false}
        />
      );
      break;
    case 'star':
      geometry = (
        <Star
          numPoints={5}
          innerRadius={15}
          outerRadius={30}
          fill={color}
          opacity={0.85}
          perfectDrawEnabled={false}
          shadowForStrokeEnabled={false}
        />
      );
      break;
    case 'arrow':
      isLinear = true;
      geometry = (
        <Arrow
          points={[-30, 0, 30, 0]}
          pointerLength={10}
          pointerWidth={10}
          stroke={color}
          fill={color}
          strokeWidth={5}
          hitStrokeWidth={14}
          perfectDrawEnabled={false}
          shadowForStrokeEnabled={false}
        />
      );
      break;
    case 'line':
      isLinear = true;
      geometry = (
        <Line
          points={[-40, 0, 40, 0]}
          stroke={color}
          strokeWidth={5}
          lineCap="round"
          hitStrokeWidth={14}
          perfectDrawEnabled={false}
          shadowForStrokeEnabled={false}
        />
      );
      break;
    default:
      geometry = null;
  }

  return (
    <>
      {geometry}
      {label && (
        <Group
          x={0}
          y={isLinear ? -20 : 0}
          rotation={invRotation}
          listening={false}
        >
          {isLinear && (
            <Rect
              x={-lw / 2 - 4}
              y={-9}
              width={lw + 8}
              height={18}
              cornerRadius={3}
              fill="#18181b"
              opacity={0.88}
              perfectDrawEnabled={false}
            />
          )}
          <KonvaText
            text={label}
            x={-lw / 2}
            y={-6}
            width={lw}
            align="center"
            wrap="none"
            fontFamily="sans-serif"
            fontSize={11}
            fontStyle="bold"
            fill="#ffffff"
            perfectDrawEnabled={false}
          />
        </Group>
      )}
    </>
  );
}

export const ElementLabel = React.memo(
  function ElementLabel({ d, showLabelBg = true, labelMapRef }) {
    const [img, entry] = useCachedImage(d.type === 'image' ? d.src : null);

    const setLabelRef = useCallback((node) => {
      const map = labelMapRef?.current;
      if (!map) return;
      if (node) {
        map.set(d.id, node);
      } else {
        map.delete(d.id);
      }
    }, [d.id, labelMapRef]);

    if (d.type !== 'image' || !d.label) {
      return null;
    }

    const { h } = computeImageDisplaySize(img, entry, d);
    const scaledHalfH = (h * Math.abs(d.scaleY || 1)) / 2;
    const lw = Math.max(20, measureTextWidth(d.label, 'bold 11px sans-serif') + 8);

    return (
      <Group
        ref={setLabelRef}
        x={d.x}
        y={d.y}
        offsetY={scaledHalfH + 12}
        opacity={d.opacity ?? 1}
        listening={false}
      >
        {showLabelBg && (
          <Rect
            x={-lw / 2 - 4}
            y={-9}
            width={lw + 8}
            height={17}
            cornerRadius={2}
            fill="#ffffff"
            stroke="#d4d4d0"
            strokeWidth={0.5}
            opacity={0.94}
            perfectDrawEnabled={false}
          />
        )}
        <KonvaText
          text={d.label}
          x={-lw / 2}
          y={-6}
          width={lw}
          align="center"
          wrap="none"
          fontFamily="sans-serif"
          fontSize={11}
          fontStyle="bold"
          fill={d.labelColor || '#18181b'}
          perfectDrawEnabled={false}
        />
      </Group>
    );
  },
  (prev, next) => prev.d === next.d && prev.showLabelBg === next.showLabelBg
);

export const ElementShape = React.memo(
  function ElementShape({
    d,
    sel,
    nodeMapRef,
    labelMapRef,
    onSelectRef,
    onChangeRef,
    onEditRef,
    onGroupDragMoveRef,
    onGroupDragEndRef,
  }) {
    const groupRef = useRef(null);
    const [img, entry] = useCachedImage(d.type === 'image' ? d.src : null);

    const setGroupRef = useCallback((node) => {
      groupRef.current = node;
      const map = nodeMapRef?.current;
      if (!map) return;
      if (node) {
        map.set(d.id, node);
      } else {
        map.delete(d.id);
      }
    }, [d.id, nodeMapRef]);

    const { w } = d.type === 'image' ? computeImageDisplaySize(img, entry, d) : { w: 50 };
    const h = d.type === 'image' ? computeImageDisplaySize(img, entry, d).h : 50;

    const textFontSize = d.fontSize || 24;
    const textWidth =
      d.type !== 'image' && d.type !== 'shape'
        ? Math.max(20, measureTextWidth(d.text || '', `${textFontSize}px sans-serif`) + 8)
        : 0;

    return (
      <Group
        ref={setGroupRef}
        id={d.id}
        x={d.x}
        y={d.y}
        rotation={d.rotation || 0}
        scaleX={d.scaleX || 1}
        scaleY={d.scaleY || 1}
        opacity={d.opacity ?? 1}
        draggable={!d.locked}
        onClick={(e) => {
          e.cancelBubble = true;
          onSelectRef?.current?.(d.id, Boolean(e.evt?.ctrlKey || e.evt?.metaKey || e.evt?.shiftKey));
        }}
        onTap={(e) => {
          e.cancelBubble = true;
          onSelectRef?.current?.(d.id, false);
        }}
        onDblClick={() => {
          if (!d.locked) onEditRef?.current?.(d);
        }}
        onDblTap={() => {
          if (!d.locked) onEditRef?.current?.(d);
        }}
        onDragMove={(e) => {
          const nx = e.target.x();
          const ny = e.target.y();
          const labelNode = labelMapRef?.current?.get(d.id);
          if (labelNode) {
            labelNode.x(nx);
            labelNode.y(ny);
            labelNode.getLayer()?.batchDraw();
          }
          if (sel && onGroupDragMoveRef?.current) {
            onGroupDragMoveRef.current(d.id, nx - d.x, ny - d.y);
          }
        }}
        onDragEnd={(e) => {
          const nx = e.target.x();
          const ny = e.target.y();
          const dx = nx - d.x;
          const dy = ny - d.y;
          if (onGroupDragEndRef?.current) {
            onGroupDragEndRef.current(d.id, dx, dy);
          } else {
            onChangeRef?.current?.({ ...d, x: nx, y: ny });
          }
        }}
        onTransformEnd={() => {
          const node = groupRef.current;
          if (!node) return;
          onChangeRef?.current?.({
            ...d,
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            scaleX: node.scaleX(),
            scaleY: node.scaleY(),
          });
        }}
      >
        {d.type === 'image' ? (
          img ? (
            <KonvaImage
              image={img}
              width={w}
              height={h}
              offsetX={w / 2}
              offsetY={h / 2}
              perfectDrawEnabled={false}
            />
          ) : (
            <Rect
              width={40}
              height={40}
              fill="#f4f4f2"
              stroke="#71717a"
              strokeWidth={1}
              offsetX={20}
              offsetY={20}
              cornerRadius={4}
              perfectDrawEnabled={false}
            />
          )
        ) : d.type === 'shape' ? (
          renderShapeNode(d)
        ) : (
          <KonvaText
            text={d.text}
            fontSize={textFontSize}
            fill={d.color || '#18181b'}
            fontFamily="sans-serif"
            wrap="none"
            offsetX={textWidth / 2}
            offsetY={textFontSize / 2}
            perfectDrawEnabled={false}
          />
        )}
      </Group>
    );
  },
  (prev, next) => prev.d === next.d && prev.sel === next.sel
);
