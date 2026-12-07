import React from 'react';
import {
  PanelLeft,
  Music,
  CheckCircle2,
  AlertTriangle,
  Undo2,
  Redo2,
  FilePlus,
  FolderOpen,
  Download,
  Share2,
  Settings,
  HelpCircle,
  RotateCcw,
  Save,
} from 'lucide-react';
import { fmtDate } from '../../utils/format';

export function Header({
  isMobile = false,
  sidebarOpen = true,
  onToggleSidebar,
  onClosePanels,
  pname = '',
  onPnameChange,
  dirty = false,
  saveLocation = 'none',
  lastSaved = null,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onNewProject,
  onOpenLoad,
  onOpenExport,
  onShare,
  onOpenSettings,
  onOpenHelp,
  onReset,
  onSave,
}) {
  const savedTimeText = lastSaved ? fmtDate(lastSaved) : '';
  const statusLabel = dirty
    ? '未保存'
    : saveLocation === 'cloud'
      ? 'クラウド保存済'
      : saveLocation === 'local'
        ? '端末保存済'
        : '保存済';
  const statusTitle = dirty
    ? (savedTimeText ? `未保存の変更あり（前回保存: ${savedTimeText}）` : '未保存の変更あり')
    : (savedTimeText ? `${statusLabel} (${savedTimeText})` : statusLabel);

  return (
    <header className="olm-hdr">
      <div className="hdr-l">
        {!isMobile && (
          <button
            type="button"
            className={`hbtn${sidebarOpen ? ' active' : ''}`}
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? '左パネルを閉じる' : '左パネルを開く'}
            aria-expanded={Boolean(sidebarOpen)}
            title="左パネル切替 ([)"
          >
            <PanelLeft size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className="logo"
          onClick={onClosePanels}
          aria-label="Orchestra Layout ワークスペース"
          title="パネルを閉じる"
        >
          <span className="logo-mark" aria-hidden="true">
            <Music size={14} strokeWidth={1.8} />
          </span>
          <span className="logo-text">Orchestra Layout</span>
        </button>

        <span
          className={`status-chip ${dirty ? 'unsaved' : 'saved'}`}
          role="status"
          title={statusTitle}
        >
          {dirty ? (
            <AlertTriangle size={12} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={12} strokeWidth={1.8} aria-hidden="true" />
          )}
          <span className="status-chip-text">{statusLabel}</span>
        </span>

        <input
          type="text"
          className="pname"
          value={pname}
          onChange={(e) => onPnameChange?.(e.target.value)}
          aria-label="図面名"
          placeholder="公演名・図面名"
        />
      </div>

      <div className="hdr-r">
        <button
          type="button"
          className="hbtn"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="元に戻す"
          title="元に戻す (Ctrl+Z)"
        >
          <Undo2 size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="hbtn"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="やり直す"
          title="やり直す (Ctrl+Y)"
        >
          <Redo2 size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>

        {!isMobile && (
          <>
            <div className="hdr-sep" aria-hidden="true" />
            <button
              type="button"
              className="hbtn"
              onClick={onNewProject}
              aria-label="新規図面"
              title="新規図面"
            >
              <FilePlus size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hbtn"
              onClick={onOpenLoad}
              aria-label="図面を開く"
              title="図面を開く"
            >
              <FolderOpen size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hbtn"
              onClick={onOpenExport}
              aria-label="書き出し"
              title="書き出し"
            >
              <Download size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hbtn"
              onClick={onShare}
              aria-label="共有"
              title="共有（URL・ファイル）"
            >
              <Share2 size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <div className="hdr-sep" aria-hidden="true" />
            <button
              type="button"
              className="hbtn"
              onClick={onOpenSettings}
              aria-label="設定"
              title="設定"
            >
              <Settings size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hbtn"
              onClick={onOpenHelp}
              aria-label="操作ガイド"
              title="操作ガイド (?)"
            >
              <HelpCircle size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hbtn hbtn-danger"
              onClick={onReset}
              aria-label="キャンバスをリセット"
              title="キャンバスをリセット"
            >
              <RotateCcw size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <div className="hdr-sep" aria-hidden="true" />
          </>
        )}

        <button
          type="button"
          className="hbtn hbtn-save"
          onClick={() => onSave?.(false)}
          aria-label="保存"
          title="保存 (Ctrl+S)"
        >
          <Save size={15} strokeWidth={1.6} aria-hidden="true" />
          <span className="save-label">保存</span>
        </button>
      </div>
    </header>
  );
}
