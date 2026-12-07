import React from 'react';
import {
  Pencil,
  CopyPlus,
  RotateCw,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalSpaceBetween,
  AlignVerticalSpaceBetween,
  ArrowUpToLine,
  ArrowDownToLine,
  Lock,
  Unlock,
  Trash2,
  Minus,
  Plus,
} from 'lucide-react';

export function SelectionBar({
  selectedElements = [],
  onEditSelected,
  onDuplicate,
  onRotate,
  onAlign,
  onBringToFront,
  onSendToBack,
  onUpdateProps,
  onToggleLock,
  onDelete,
}) {
  if (!selectedElements || selectedElements.length === 0) {
    return null;
  }

  const count = selectedElements.length;
  const single = count === 1 ? selectedElements[0] : null;
  const allLocked = selectedElements.every((el) => el.locked);
  const currentColor = single
    ? (single.type === 'image' ? single.labelColor || '#18181b' : single.color || '#475569')
    : '#475569';
  const currentFontSize = single?.type === 'text' ? single.fontSize || 24 : null;

  const handleColorChange = (nextColor) => {
    onUpdateProps?.((el) => (
      el.type === 'image' ? { labelColor: nextColor } : { color: nextColor }
    ));
  };

  return (
    <div className="sel-bar" role="toolbar" aria-label="選択要素の操作">
      <span className="sel-n">{count}件選択</span>
      {single && (
        <span className="sel-coords">
          X:{Math.round(single.x)} Y:{Math.round(single.y)} {Math.round(single.rotation || 0)}°
        </span>
      )}

      <div className="sel-sep" aria-hidden="true" />

      {!allLocked && (
        <label className="sel-color-wrap" title="色・文字色を変更">
          <input
            type="color"
            className="sel-color"
            value={currentColor}
            onChange={(e) => handleColorChange(e.target.value)}
            aria-label="選択要素の色"
          />
        </label>
      )}

      {single && single.type === 'text' && !single.locked && (
        <div className="sel-fs-group" role="group" aria-label="文字サイズ">
          <button
            type="button"
            className="sel-btn"
            onClick={() => onUpdateProps?.({ fontSize: Math.max(10, currentFontSize - 2) })}
            aria-label="文字サイズを小さくする"
            title="文字を小さく"
          >
            <Minus size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <span className="sel-fs-val tabular">{currentFontSize}px</span>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onUpdateProps?.({ fontSize: Math.min(96, currentFontSize + 2) })}
            aria-label="文字サイズを大きくする"
            title="文字を大きく"
          >
            <Plus size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      )}

      {single && !single.locked && (
        <button
          type="button"
          className="sel-btn"
          onClick={() => onEditSelected?.(single)}
          aria-label="ラベルまたはテキストを編集"
          title="編集"
        >
          <Pencil size={15} strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        className="sel-btn"
        onClick={onDuplicate}
        aria-label="選択対象を複製"
        title="複製 (Ctrl+D)"
      >
        <CopyPlus size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="sel-btn"
        onClick={() => onRotate?.(45)}
        aria-label="45度回転"
        title="45度回転 (R)"
      >
        <RotateCw size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="sel-btn"
        onClick={onBringToFront}
        aria-label="最前面へ移動"
        title="最前面へ"
      >
        <ArrowUpToLine size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="sel-btn"
        onClick={onSendToBack}
        aria-label="最背面へ移動"
        title="最背面へ"
      >
        <ArrowDownToLine size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>

      {count >= 2 && (
        <>
          <div className="sel-sep" aria-hidden="true" />
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('left')}
            aria-label="左揃え"
            title="左揃え"
          >
            <AlignStartVertical size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('ch')}
            aria-label="左右中央揃え"
            title="左右中央揃え"
          >
            <AlignCenterVertical size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('right')}
            aria-label="右揃え"
            title="右揃え"
          >
            <AlignEndVertical size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('top')}
            aria-label="上揃え"
            title="上揃え"
          >
            <AlignStartHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('cv')}
            aria-label="上下中央揃え"
            title="上下中央揃え"
          >
            <AlignCenterHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('bottom')}
            aria-label="下揃え"
            title="下揃え"
          >
            <AlignEndHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('dx')}
            aria-label="水平に等間隔配置"
            title="横等間隔"
          >
            <AlignHorizontalSpaceBetween size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('dy')}
            aria-label="垂直に等間隔配置"
            title="縦等間隔"
          >
            <AlignVerticalSpaceBetween size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </>
      )}

      <div className="sel-sep" aria-hidden="true" />

      <button
        type="button"
        className={`sel-btn${allLocked ? ' active' : ''}`}
        onClick={onToggleLock}
        aria-pressed={allLocked}
        aria-label={allLocked ? '位置ロックを解除' : '位置をロック'}
        title={allLocked ? 'ロック解除 (L)' : '位置をロック (L)'}
      >
        {allLocked ? (
          <Lock size={15} strokeWidth={1.6} aria-hidden="true" />
        ) : (
          <Unlock size={15} strokeWidth={1.6} aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        className="sel-btn sel-del"
        onClick={onDelete}
        aria-label="選択対象を削除"
        title="削除 (Delete)"
      >
        <Trash2 size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>
    </div>
  );
}
