import React, { forwardRef, useEffect, useMemo } from 'react';
import { Image as KonvaImage } from 'react-konva';
import { A4_W, A4_H, GRID, DEFAULT_STAGE_SCALE, STAGE_SCALES } from '../../constants/layout';

export const GridLayer = React.memo(
  forwardRef(function GridLayer({ visible = true, showGuides = true, stageScale = DEFAULT_STAGE_SCALE }, ref) {
    const gridCanvas = useMemo(() => {
      if (typeof document === 'undefined') return null;
      const canvas = document.createElement('canvas');
      canvas.width = A4_W;
      canvas.height = A4_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return canvas;

      ctx.strokeStyle = '#e2e5e2';
      ctx.lineWidth = 0.5;
      for (let x = 0; x <= A4_W; x += GRID) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, A4_H);
        ctx.stroke();
      }
      for (let y = 0; y <= A4_H; y += GRID) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(A4_W, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.strokeStyle = '#b8c2c0';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(A4_W / 2, 0);
      ctx.lineTo(A4_W / 2, A4_H);
      ctx.stroke();
      ctx.restore();

      if (showGuides) {
        const scaleInfo = STAGE_SCALES[stageScale] || STAGE_SCALES[DEFAULT_STAGE_SCALE];
        ctx.save();
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#64748b';
        ctx.font = 'bold 11px sans-serif';

        // Top center: Stage Back
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('舞台奥 (BACK)', A4_W / 2, 8);

        // Bottom center: Audience / Stage Front
        ctx.textBaseline = 'bottom';
        ctx.fillText('▼ 客席 / 舞台前 (FRONT)', A4_W / 2, A4_H - 8);

        // Stage Right (viewer left) & Stage Left (viewer right)
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText('下手 (L)', 10, A4_H / 2);
        ctx.textAlign = 'right';
        ctx.fillText('上手 (R)', A4_W - 10, A4_H / 2);

        // Scale bar at bottom-left
        ctx.lineWidth = 1.5;
        const barX = 16;
        const barY = A4_H - 14;
        ctx.beginPath();
        ctx.moveTo(barX, barY - 4);
        ctx.lineTo(barX, barY);
        ctx.lineTo(barX + GRID, barY);
        ctx.lineTo(barX + GRID, barY - 4);
        ctx.stroke();

        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`1マス = ${scaleInfo.gridMeters}m (${scaleInfo.id})`, barX + GRID + 8, barY + 2);
        ctx.restore();
      }

      return canvas;
    }, [showGuides, stageScale]);

    useEffect(() => () => {
      if (gridCanvas) {
        gridCanvas.width = 0;
        gridCanvas.height = 0;
      }
    }, [gridCanvas]);

    if (!gridCanvas) return null;

    return (
      <KonvaImage
        ref={ref}
        image={gridCanvas}
        visible={visible}
        listening={false}
        perfectDrawEnabled={false}
      />
    );
  })
);
