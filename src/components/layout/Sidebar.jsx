import React from 'react';
import { Music, Users, X } from 'lucide-react';
import { AssetBrowser } from '../shared/AssetBrowser';
import { PresetGallery } from '../shared/PresetGallery';

export function Sidebar({
  open = true,
  isDrawer = false,
  onClose,
  sidebarTab = 'assets',
  onTabChange,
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
}) {
  if (!open) return null;

  return (
    <>
      {isDrawer && (
        <button
          type="button"
          className="sb-backdrop"
          onClick={onClose}
          aria-label="左パネルを閉じる"
        />
      )}

      <aside
        className={isDrawer ? 'sb drawer' : 'sb'}
        aria-label="機材および編成パレット"
      >
        {isDrawer && (
          <div className="sb-drawer-hd">
            <span>機材・編成パレット</span>
            <button
              type="button"
              className="sb-drawer-close"
              onClick={onClose}
              aria-label="パネルを閉じる"
            >
              <X size={15} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="sb-tabs" role="tablist" aria-label="パレット切替">
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'assets'}
            className={sidebarTab === 'assets' ? 'active' : ''}
            onClick={() => onTabChange?.('assets')}
          >
            <Music size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>機材</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'presets'}
            className={sidebarTab === 'presets' ? 'active' : ''}
            onClick={() => onTabChange?.('presets')}
          >
            <Users size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>編成</span>
          </button>
        </div>

        {sidebarTab === 'assets' ? (
          <AssetBrowser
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
        ) : (
          <div className="sb-presets-tab">
            <PresetGallery
              category={presetCategory}
              onCategoryChange={onPresetCategoryChange}
              onSelectPreset={onLoadPreset}
            />
          </div>
        )}
      </aside>
    </>
  );
}
