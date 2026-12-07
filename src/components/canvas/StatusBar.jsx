import React from 'react';
import {
  RotateCcw,
  X,
  Copy,
  Magnet,
  ZoomOut,
  ZoomIn,
  Maximize2,
  ClipboardList,
} from 'lucide-react';
import { DEFAULT_BG_COLOR, DEFAULT_STAGE_SCALE, STAGE_SCALES } from '../../constants/layout';

export function StatusBar({
  bg,
  bgOp = 0.4,
  onBgOpChange,
  onClearBg,
  bgColor = DEFAULT_BG_COLOR,
  onBgColorChange,
  snap = false,
  onToggleSnap,
  stageScale = DEFAULT_STAGE_SCALE,
  onStageScaleChange,
  pid = '',
  onCopyId,
  zoom = 1,
  isAutoFit = true,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  elementCount = 0,
  counterOpen = false,
  onToggleCounter,
  isMobile = false,
}) {
  const normalizedBgColor = (bgColor || DEFAULT_BG_COLOR).toLowerCase();
  const isCustomBgColor = normalizedBgColor !== DEFAULT_BG_COLOR;

  return (
    <footer className="stat-bar" aria-label="キャンバスステータスバー">
      <div className="stat-bg-group">
        <input
          type="color"
          className="stat-color"
          value={bgColor || DEFAULT_BG_COLOR}
          onChange={(e) => onBgColorChange?.(e.target.value)}
          aria-label="紙面色"
          title="紙面色"
        />
        {isCustomBgColor && (
          <button
            type="button"
            className="stat-icon-btn"
            onClick={() => onBgColorChange?.(DEFAULT_BG_COLOR)}
            aria-label="紙面色を白に戻す"
            title="白に戻す"
          >
            <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {bg && (
        <div className="stat-bg-group">
          <input
            type="range"
            className="stat-range"
            min={0.05}
            max={1}
            step={0.05}
            value={bgOp}
            onChange={(e) => onBgOpChange?.(Number(e.target.value))}
            aria-label="下絵の濃度"
            title="下絵の濃度"
          />
          <span className="tabular">{Math.round(bgOp * 100)}%</span>
          <button
            type="button"
            className="stat-icon-btn danger"
            onClick={onClearBg}
            aria-label="下絵を削除"
            title="下絵を削除"
          >
            <X size={12} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      )}

      {!isMobile && (
        <select
          className="stat-scale-select"
          value={stageScale}
          onChange={(e) => onStageScaleChange?.(e.target.value)}
          aria-label="配置縮尺"
          title="新規配置機材の縮尺"
        >
          {Object.values(STAGE_SCALES).map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      )}

      {pid && (
        <button
          type="button"
          className="stat-id-wrap"
          onClick={onCopyId}
          aria-label={`図面IDをコピー: ${pid}`}
          title={`図面IDをコピー (${pid})`}
        >
          <span>{pid}</span>
          <Copy size={11} strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        className={`stat-seg${snap ? ' on' : ''}`}
        onClick={onToggleSnap}
        aria-pressed={Boolean(snap)}
        aria-label="グリッドスナップ"
        title="グリッドスナップ (G)"
      >
        <Magnet size={13} strokeWidth={1.6} aria-hidden="true" />
        <span>スナップ</span>
      </button>

      <div className="stat-spacer" />

      <button
        type="button"
        className="stat-seg"
        onClick={onZoomOut}
        aria-label="縮小"
        title="縮小 (-)"
      >
        <ZoomOut size={13} strokeWidth={1.6} aria-hidden="true" />
      </button>

      <span className="stat-seg stat-zoom-val" aria-label="現在の表示倍率">
        {Math.round(zoom * 100)}%
      </span>

      <button
        type="button"
        className="stat-seg"
        onClick={onZoomIn}
        aria-label="拡大"
        title="拡大 (+)"
      >
        <ZoomIn size={13} strokeWidth={1.6} aria-hidden="true" />
      </button>

      <button
        type="button"
        className={`stat-seg${isAutoFit ? ' on' : ''}`}
        onClick={onResetZoom}
        aria-pressed={Boolean(isAutoFit)}
        aria-label="全体表示に合わせる"
        title="全体表示 (0)"
      >
        <Maximize2 size={13} strokeWidth={1.6} aria-hidden="true" />
        {!isMobile && <span>全体</span>}
      </button>

      <button
        type="button"
        className={`stat-seg${counterOpen ? ' on' : ''}`}
        onClick={onToggleCounter}
        aria-expanded={Boolean(counterOpen)}
        aria-label={`機材リスト (${elementCount}点)`}
        title="機材リスト"
      >
        <ClipboardList size={13} strokeWidth={1.6} aria-hidden="true" />
        <span className="tabular">機材リスト ({elementCount}点)</span>
      </button>
    </footer>
  );
}
