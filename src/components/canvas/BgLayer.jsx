import React from 'react';
import { Image as KonvaImage } from 'react-konva';
import { A4_W, A4_H } from '../../constants/layout';
import { useCachedImage } from '../../utils/imageCache';

export const BgLayer = React.memo(function BgLayer({ src, opacity = 0.4 }) {
  const [img] = useCachedImage(src);
  if (!img) return null;

  return (
    <KonvaImage
      image={img}
      width={A4_W}
      height={A4_H}
      opacity={opacity}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
});
