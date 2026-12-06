import React, { useEffect } from 'react';
import {
  FilePlus,
  FolderOpen,
  Share2,
  Undo2,
  Redo2,
  Magnet,
  Settings,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import { AssetBrowser } from '../shared/AssetBrowser';
import { PresetGallery } from '../shared/PresetGallery';

const TITLES = {
  assets: '機材・図形を追加',
  presets: '編成プリセット',
  tools: 'メニュー',
};

export function MobileSheet({
  panel,
  onClose,
  searchQuery,
  onSearchChange,
  folders,
  openFolders,
  onToggleFolder,
  onAddAsset,
  onAddText,
  onAddShape,
  onImportUnderlay,
  presetCategory,
  onPresetCategoryChange,
  onLoadPreset,
  snap = false,
  onToggleSnap,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onNewProject,
  onOpenLoad,
  onShare,
  onOpenSettings,
  onOpenHelp,
  onReset,
}) {
  const isOpen = panel === 'assets' || panel === 'presets' || panel === 'tools';

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="mpanel-bg">
      <button
        type="button"
        className="backdrop-dismiss"
        onClick={onClose}
        tabIndex={-1}
        aria-label="パネルを閉じる"
      />
      <div
        className="mpanel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-sheet-title"
      >
        <div className="mpanel-hd">
          <h3 id="mobile-sheet-title">{TITLES[panel]}</h3>
          <button type="button" onClick={onClose} aria-label="パネルを閉じる">
            閉じる
          </button>
        </div>

        <div className="mpanel-bd">
          {panel === 'assets' && (
            <AssetBrowser
              mobile
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              folders={folders}
              openFolders={openFolders}
              onToggleFolder={onToggleFolder}
              onAddAsset={onAddAsset}
              onAddText={onAddText}
              onAddShape={onAddShape}
              onImportUnderlay={onImportUnderlay}
            />
          )}

          {panel === 'presets' && (
            <PresetGallery
              mobile
              category={presetCategory}
              onCategoryChange={onPresetCategoryChange}
              onSelectPreset={onLoadPreset}
            />
          )}

          {panel === 'tools' && (
            <div className="m-tools">
              <section>
                <h4>図面と操作</h4>
                <div className="m-tg">
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onNewProject?.();
                    }}
                  >
                    <FilePlus size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>新規作成</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenLoad?.();
                    }}
                  >
                    <FolderOpen size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>開く</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onShare?.();
                    }}
                  >
                    <Share2 size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>共有リンク</span>
                  </button>
                  <button
                    type="button"
                    className={snap ? 'on' : ''}
                    aria-pressed={Boolean(snap)}
                    onClick={onToggleSnap}
                  >
                    <Magnet size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>スナップ</span>
                  </button>
                  <button type="button" disabled={!canUndo} onClick={onUndo}>
                    <Undo2 size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>元に戻す</span>
                  </button>
                  <button type="button" disabled={!canRedo} onClick={onRedo}>
                    <Redo2 size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>やり直す</span>
                  </button>
                </div>
              </section>

              <section>
                <h4>環境・ヘルプ</h4>
                <div className="m-tg">
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenSettings?.();
                    }}
                  >
                    <Settings size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>設定</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenHelp?.();
                    }}
                  >
                    <HelpCircle size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>操作ガイド</span>
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      onClose?.();
                      onReset?.();
                    }}
                  >
                    <RotateCcw size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>リセット</span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
