import React from 'react';
import {
  Pencil,
  CopyPlus,
  RotateCw,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalSpaceBetween,
  Lock,
  Unlock,
  Trash2,
} from 'lucide-react';

export function SelectionBar({
  selectedElements = [],
  onEditSelected,
  onDuplicate,
  onRotate,
  onAlign,
  onToggleLock,
  onDelete,
}) {
  if (!selectedElements || selectedElements.length === 0) {
    return null;
  }

  const count = selectedElements.length;
  const single = count === 1 ? selectedElements[0] : null;
  const allLocked = selectedElements.every((el) => el.locked);

  return (
    <div className="sel-bar" role="toolbar" aria-label="選択要素の操作">
      <span className="sel-n">{count}件選択</span>
      {single && (
        <span className="sel-coords">
          X:{Math.round(single.x)} Y:{Math.round(single.y)} {Math.round(single.rotation || 0)}°
        </span>
      )}

      <div className="sel-sep" aria-hidden="true" />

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
        aria-label="選択アイテムを複製"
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

      {count >= 2 && (
        <>
          <div className="sel-sep" aria-hidden="true" />
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('ch')}
            aria-label="左右中央揃え"
            title="左右中央揃え"
          >
            <AlignCenterHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('cv')}
            aria-label="上下中央揃え"
            title="上下中央揃え"
          >
            <AlignCenterVertical size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sel-btn"
            onClick={() => onAlign?.('dx')}
            aria-label="水平に等間隔配置"
            title="等間隔配置"
          >
            <AlignHorizontalSpaceBetween size={15} strokeWidth={1.6} aria-hidden="true" />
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
        aria-label="選択アイテムを削除"
        title="削除 (Delete)"
      >
        <Trash2 size={15} strokeWidth={1.6} aria-hidden="true" />
      </button>
    </div>
  );
}
