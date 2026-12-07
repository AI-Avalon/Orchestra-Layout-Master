import React, { useCallback, useEffect, useRef, useState } from 'react';
import Konva from 'konva';
import { Stage, Layer, Rect, Transformer } from 'react-konva';
import { A4_W, A4_H, DEFAULT_BG_COLOR, DEFAULT_STAGE_SCALE } from '../../constants/layout';
import { BgLayer } from './BgLayer';
import { GridLayer } from './GridLayer';
import { ElementShape, ElementLabel } from './ElementShape';

if (typeof window !== 'undefined') {
  Konva.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
}

function clampCoord(val, max) {
  return Math.max(0, Math.min(max, val));
}

export function StageCanvas({
  containerRef,
  stageRef,
  bgRectRef,
  gridNodeRef,
  els,
  selIds,
  selIdSet,
  bg,
  bgOp,
  bgColor = DEFAULT_BG_COLOR,
  showLabelBg = true,
  showGuides = true,
  stageScale = DEFAULT_STAGE_SCALE,
  zoom = 1,
  zoomIn,
  zoomOut,
  resetZoom,
  onSelect,
  onUpdateElement,
  onEditElement,
  onGroupDragEnd,
  onSetSelIds,
  onClearSelection,
  onOpenHelp,
  onDropAsset,
  onDropProjectFile,
}) {
  const [isSelecting, setIsSelecting] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const itemsLayerRef = useRef(null);
  const labelsLayerRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const trRef = useRef(null);
  const selRectRef = useRef(null);
  const selBoxRef = useRef(null);
  const nodeMapRef = useRef(new Map());
  const labelMapRef = useRef(new Map());
  const cleanupWindowListenersRef = useRef(null);
  const cleanupPanListenersRef = useRef(null);

  const elsRef = useRef(els);
  elsRef.current = els;
  const selIdSetRef = useRef(selIdSet);
  selIdSetRef.current = selIdSet;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const spacePressedRef = useRef(spacePressed);
  spacePressedRef.current = spacePressed;

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onChangeRef = useRef(onUpdateElement);
  onChangeRef.current = onUpdateElement;
  const onEditRef = useRef(onEditElement);
  onEditRef.current = onEditElement;

  const handleGroupDragMove = useCallback((draggedId, dx, dy) => {
    const selected = selIdSetRef.current;
    if (!selected?.has(draggedId)) return;

    for (const el of elsRef.current) {
      if (el.id !== draggedId && selected.has(el.id) && !el.locked) {
        const node = nodeMapRef.current.get(el.id);
        if (node) {
          node.position({ x: el.x + dx, y: el.y + dy });
        }
        const labelNode = labelMapRef.current.get(el.id);
        if (labelNode) {
          labelNode.position({ x: el.x + dx, y: el.y + dy });
        }
      }
    }
    itemsLayerRef.current?.batchDraw();
    labelsLayerRef.current?.batchDraw();
  }, []);

  const handleGroupDragEndInternal = useCallback((draggedId, dx, dy) => {
    const nextEls = onGroupDragEnd?.(draggedId, dx, dy);
    if (Array.isArray(nextEls)) {
      for (const el of nextEls) {
        const node = nodeMapRef.current.get(el.id);
        if (node) {
          node.position({ x: el.x, y: el.y });
        }
        const labelNode = labelMapRef.current.get(el.id);
        if (labelNode) {
          labelNode.position({ x: el.x, y: el.y });
        }
      }
      itemsLayerRef.current?.batchDraw();
      labelsLayerRef.current?.batchDraw();
    }
  }, [onGroupDragEnd]);

  const onGroupDragMoveRef = useRef(handleGroupDragMove);
  onGroupDragMoveRef.current = handleGroupDragMove;
  const onGroupDragEndRef = useRef(handleGroupDragEndInternal);
  onGroupDragEndRef.current = handleGroupDragEndInternal;

  const onSetSelIdsRef = useRef(onSetSelIds);
  onSetSelIdsRef.current = onSetSelIds;
  const onClearSelectionRef = useRef(onClearSelection);
  onClearSelectionRef.current = onClearSelection;

  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;

    const elById = new Map(els.map((item) => [item.id, item]));
    const unlockedNodes = [];
    for (const id of selIds) {
      const el = elById.get(id);
      if (el && !el.locked) {
        const node = nodeMapRef.current.get(id);
        if (node) unlockedNodes.push(node);
      }
    }

    tr.nodes(unlockedNodes);
    overlayLayerRef.current?.batchDraw();
  }, [selIds, els]);

  useEffect(() => {
    const isTyping = () => {
      const active = document.activeElement;
      return Boolean(
        active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable)
      );
    };
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && !isTyping()) {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    const onBlur = () => setSpacePressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => () => {
    cleanupWindowListenersRef.current?.();
    cleanupWindowListenersRef.current = null;
    cleanupPanListenersRef.current?.();
    cleanupPanListenersRef.current = null;
  }, []);

  const getStageCoords = useCallback((clientX, clientY) => {
    const stage = stageRef?.current;
    if (!stage) return null;
    const rect = stage.container().getBoundingClientRect();
    const scale = zoomRef.current || 1;
    return {
      x: clampCoord((clientX - rect.left) / scale, A4_W),
      y: clampCoord((clientY - rect.top) / scale, A4_H),
    };
  }, [stageRef]);

  const startPan = useCallback((startX, startY) => {
    const container = containerRef?.current;
    if (!container) return;
    cleanupPanListenersRef.current?.();

    const originScrollLeft = container.scrollLeft;
    const originScrollTop = container.scrollTop;
    setIsPanning(true);

    const onMove = (ev) => {
      container.scrollLeft = originScrollLeft - (ev.clientX - startX);
      container.scrollTop = originScrollTop - (ev.clientY - startY);
    };
    const onUp = () => {
      cleanupPanListenersRef.current?.();
      cleanupPanListenersRef.current = null;
      setIsPanning(false);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cleanupPanListenersRef.current = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [containerRef]);

  const updateMarqueeRect = useCallback((box) => {
    const rectNode = selRectRef.current;
    if (!rectNode || !box) return;
    const x = Math.min(box.x1, box.x2);
    const y = Math.min(box.y1, box.y2);
    const width = Math.abs(box.x2 - box.x1);
    const height = Math.abs(box.y2 - box.y1);
    rectNode.setAttrs({ x, y, width, height, visible: true });
    overlayLayerRef.current?.batchDraw();
  }, []);

  const finalizeSelection = useCallback(() => {
    cleanupWindowListenersRef.current?.();
    cleanupWindowListenersRef.current = null;

    const box = selBoxRef.current;
    selBoxRef.current = null;
    setIsSelecting(false);

    if (selRectRef.current) {
      selRectRef.current.visible(false);
      overlayLayerRef.current?.batchDraw();
    }

    if (!box) return;

    const minX = Math.min(box.x1, box.x2);
    const maxX = Math.max(box.x1, box.x2);
    const minY = Math.min(box.y1, box.y2);
    const maxY = Math.max(box.y1, box.y2);

    if (maxX - minX < 5 && maxY - minY < 5) {
      onClearSelectionRef.current?.();
      return;
    }

    const matched = elsRef.current
      .filter((el) => el.x >= minX && el.x <= maxX && el.y >= minY && el.y <= maxY)
      .map((el) => el.id);
    onSetSelIdsRef.current?.(matched);
  }, []);

  const startMarquee = useCallback((e) => {
    if (e.evt?.button === 1 || (e.evt?.button === 0 && spacePressedRef.current)) {
      e.evt.preventDefault?.();
      startPan(e.evt.clientX, e.evt.clientY);
      return;
    }

    const stage = e.target?.getStage?.();
    if (!stage || e.target !== stage) return;

    if (e.evt?.button !== undefined && e.evt.button !== 0) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const scale = zoomRef.current || 1;
    const startX = clampCoord(pointer.x / scale, A4_W);
    const startY = clampCoord(pointer.y / scale, A4_H);

    cleanupWindowListenersRef.current?.();

    const box = { x1: startX, y1: startY, x2: startX, y2: startY };
    selBoxRef.current = box;
    setIsSelecting(true);
    updateMarqueeRect(box);

    const onMove = (ev) => {
      const pt = ev.touches?.[0] || ev;
      if (!pt || typeof pt.clientX !== 'number') return;
      const coords = getStageCoords(pt.clientX, pt.clientY);
      if (!coords || !selBoxRef.current) return;
      selBoxRef.current.x2 = coords.x;
      selBoxRef.current.y2 = coords.y;
      updateMarqueeRect(selBoxRef.current);
    };

    const onUp = () => {
      finalizeSelection();
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('touchcancel', onUp);

    cleanupWindowListenersRef.current = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      window.removeEventListener('touchcancel', onUp);
    };
  }, [finalizeSelection, getStageCoords, startPan, updateMarqueeRect]);

  const handleWheel = useCallback((e) => {
    if (e.evt?.ctrlKey || e.evt?.metaKey) {
      e.evt.preventDefault();
      if (e.evt.deltaY < 0) {
        zoomIn?.();
      } else {
        zoomOut?.();
      }
    }
  }, [zoomIn, zoomOut]);

  const handleDoubleClickEmpty = useCallback((e) => {
    const stage = e.target?.getStage?.();
    if (stage && e.target === stage) {
      resetZoom?.();
    }
  }, [resetZoom]);

  const handleContainerDragOver = useCallback((e) => {
    const types = e.dataTransfer?.types || [];
    if (types.includes('application/x-olm-asset') || types.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const handleContainerDrop = useCallback((e) => {
    const assetJson = e.dataTransfer?.getData('application/x-olm-asset');
    if (assetJson) {
      e.preventDefault();
      try {
        const asset = JSON.parse(assetJson);
        const coords = getStageCoords(e.clientX, e.clientY);
        if (asset?.src && coords) {
          onDropAsset?.(asset, coords.x, coords.y);
        }
      } catch {
        // Ignore malformed drag payload
      }
      return;
    }

    const file = e.dataTransfer?.files?.[0];
    if (file && /\.json$/i.test(file.name)) {
      e.preventDefault();
      onDropProjectFile?.(file);
    }
  }, [getStageCoords, onDropAsset, onDropProjectFile]);

  const panClass = isPanning ? ' panning' : spacePressed ? ' pan-ready' : '';

  return (
    <div
      ref={containerRef}
      className={`canvas-wrap${isSelecting ? ' selecting' : ''}${panClass}`}
      onDragOver={handleContainerDragOver}
      onDrop={handleContainerDrop}
      onMouseDown={(e) => {
        if (e.button === 1 || (e.button === 0 && spacePressedRef.current && e.target === containerRef?.current)) {
          e.preventDefault();
          startPan(e.clientX, e.clientY);
        }
      }}
    >
      <div
        className="canvas-frame"
        style={{ width: A4_W * zoom, height: A4_H * zoom }}
      >
        <Stage
          ref={stageRef}
          width={A4_W * zoom}
          height={A4_H * zoom}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={startMarquee}
          onTouchStart={startMarquee}
          onDblClick={handleDoubleClickEmpty}
          onWheel={handleWheel}
        >
          <Layer listening={false}>
            <Rect
              ref={bgRectRef}
              x={0}
              y={0}
              width={A4_W}
              height={A4_H}
              fill={bgColor}
              listening={false}
              perfectDrawEnabled={false}
            />
            {bg && <BgLayer src={bg} opacity={bgOp} />}
            <GridLayer ref={gridNodeRef} visible showGuides={showGuides} stageScale={stageScale} />
          </Layer>

          <Layer ref={itemsLayerRef}>
            {els.map((el) => (
              <ElementShape
                key={el.id}
                d={el}
                sel={selIdSet.has(el.id)}
                nodeMapRef={nodeMapRef}
                labelMapRef={labelMapRef}
                onSelectRef={onSelectRef}
                onChangeRef={onChangeRef}
                onEditRef={onEditRef}
                onGroupDragMoveRef={onGroupDragMoveRef}
                onGroupDragEndRef={onGroupDragEndRef}
              />
            ))}
          </Layer>

          <Layer ref={labelsLayerRef} listening={false}>
            {els.map((el) => (
              <ElementLabel
                key={el.id}
                d={el}
                showLabelBg={showLabelBg}
                labelMapRef={labelMapRef}
              />
            ))}
          </Layer>

          <Layer ref={overlayLayerRef}>
            <Rect
              ref={selRectRef}
              visible={false}
              fill="rgba(15, 94, 89, 0.1)"
              stroke="#0f5e59"
              strokeWidth={1.5}
              dash={[4, 3]}
              listening={false}
              perfectDrawEnabled={false}
            />
            <Transformer
              ref={trRef}
              borderStroke="#0f5e59"
              anchorStroke="#0f5e59"
              anchorFill="#ffffff"
              anchorSize={8}
              boundBoxFunc={(oldBox, newBox) => (
                newBox.width < 12 || newBox.height < 12 ? oldBox : newBox
              )}
            />
          </Layer>
        </Stage>

        {els.length === 0 && !bg && (
          <div className="canvas-empty-hint">
            <span>左パネルから機材または編成を選択して配置（操作一覧は ? キー）</span>
            <button type="button" onClick={onOpenHelp}>
              操作ガイド
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
