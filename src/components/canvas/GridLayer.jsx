import React, { forwardRef, useEffect, useMemo } from 'react';
import { Image as KonvaImage } from 'react-konva';
import { A4_W, A4_H, GRID } from '../../constants/layout';

export const GridLayer = React.memo(
  forwardRef(function GridLayer({ visible = true }, ref) {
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

      return canvas;
    }, []);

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
