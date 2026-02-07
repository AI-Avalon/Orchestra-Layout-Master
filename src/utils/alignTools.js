// おわん型（扇形）計算
export const calculateArcPositions = (count, radius, startAngle, endAngle, centerX, centerY) => {
  const positions = [];
  const step = count > 1 ? (endAngle - startAngle) / (count - 1) : 0;

  for (let i = 0; i < count; i++) {
    const angleDeg = startAngle + step * i;
    const angleRad = (angleDeg * Math.PI) / 180;
    
    positions.push({
      x: centerX + radius * Math.cos(angleRad),
      y: centerY + radius * Math.sin(angleRad),
      rotation: angleDeg + 90 // 中心を向くように回転
    });
  }
  return positions;
};

// 直線（等間隔）計算
export const calculateLinePositions = (count, gap, startX, startY) => {
  return Array.from({ length: count }).map((_, i) => ({
    x: startX + i * gap,
    y: startY,
    rotation: 0
  }));
};