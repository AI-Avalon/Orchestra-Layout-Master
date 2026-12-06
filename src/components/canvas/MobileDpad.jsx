import React from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';

export function MobileDpad({ visible, onNudge, onRotate }) {
  if (!visible) return null;

  return (
    <div className="dpad" role="group" aria-label="選択要素の微調整コントロール">
      <button
        type="button"
        onClick={() => onNudge?.(0, -10)}
        aria-label="上へ移動"
      >
        <ArrowUp size={16} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <div className="dpad-mid">
        <button
          type="button"
          onClick={() => onNudge?.(-10, 0)}
          aria-label="左へ移動"
        >
          <ArrowLeft size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dpad-c"
          onClick={() => onRotate?.(45)}
          aria-label="45度回転"
        >
          <RotateCw size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onNudge?.(10, 0)}
          aria-label="右へ移動"
        >
          <ArrowRight size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onNudge?.(0, 10)}
        aria-label="下へ移動"
      >
        <ArrowDown size={16} strokeWidth={1.6} aria-hidden="true" />
      </button>
    </div>
  );
}
