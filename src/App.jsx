import React, { useState, useRef, useMemo, useCallback } from 'react';
import './App.css';
import { DEFAULT_SHAPE_COLOR } from './constants/layout';
import { buildPresetElements } from './utils/presetBuilder';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useToast } from './hooks/useToast';
import { useElements } from './hooks/useElements';
import { useViewportZoom } from './hooks/useViewportZoom';
import { useProjectPersistence } from './hooks/useProjectPersistence';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { MobileSheet } from './components/layout/MobileSheet';
import { SelectionBar } from './components/canvas/SelectionBar';
import { StageCanvas } from './components/canvas/StageCanvas';
import { StatusBar } from './components/canvas/StatusBar';
import { CounterPopover } from './components/canvas/CounterPopover';
import { MobileDpad } from './components/canvas/MobileDpad';
import { Toast } from './components/shared/Toast';
import { LoadingOverlay } from './components/shared/LoadingOverlay';
import { ExportModal } from './components/modals/ExportModal';
import { LoadModal } from './components/modals/LoadModal';
import { HelpModal } from './components/modals/HelpModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { DialogModal } from './components/modals/DialogModal';

export default function App() {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTabletOrSmaller = useMediaQuery('(max-width: 1023px)');

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('assets');
  const [presetCategory, setPresetCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openFolders, setOpenFolders] = useState({});
  const [panel, setPanel] = useState(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const [dialog, setDialog] = useState(null);

  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const bgRectRef = useRef(null);
  const gridNodeRef = useRef(null);

  const { toast, notify, dismissToast } = useToast();

  const {
    els,
    elsRef,
    selIds,
    selIdSet,
    setSelIds,
    equipmentCounts,
    canUndo,
    canRedo,
    updateElement,
    addElement,
    addElements,
    deleteSelected,
    rotateSelected,
    alignSelected,
    toggleLockSelected,
    selectAll,
    clearSelection,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    nudgeSelected,
    handleSelect,
    handleGroupDragEnd,
    undo,
    redo,
    replaceAllElements,
  } = useElements(notify);

  const {
    pid,
    pname,
    setPname,
    bg,
    clearBg,
    bgOp,
    setBgOp,
    bgColor,
    setBgColor,
    snap,
    setSnap,
    toggleSnap,
    showLabelBg,
    setShowLabelBg,
    theme,
    toggleTheme,
    apiToken,
    setApiToken,
    dirty,
    markDirty,
    lastSaved,
    busy,
    busyLabel,
    assets,
    allAssets,
    localProjects,
    cloudProjects,
    cloudLoading,
    cloudAvailable,
    refreshLocalProjects,
    refreshCloudProjects,
    save,
    loadProject,
    deleteProject,
    shareProject,
    createNewProject,
    resetCanvas,
    importUnderlayFile,
    exportAs,
  } = useProjectPersistence({
    elsRef,
    replaceAllElements,
    clearSelection,
    notify,
    stageRef,
    bgRectRef,
    gridNodeRef,
  });

  const { zoom, isAutoFit, zoomIn, zoomOut, resetZoom } = useViewportZoom(containerRef);

  const selectedElements = useMemo(
    () => els.filter((el) => selIdSet.has(el.id)),
    [els, selIdSet]
  );

  const sidebarOpen = isTabletOrSmaller ? tabletDrawerOpen : desktopSidebarOpen;

  const toggleSidebar = useCallback(() => {
    if (isMobile) return;
    if (isTabletOrSmaller) {
      setTabletDrawerOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => !prev);
    }
  }, [isMobile, isTabletOrSmaller]);

  const closePanels = useCallback(() => {
    setPanel(null);
    setDialog(null);
    if (isTabletOrSmaller) {
      setTabletDrawerOpen(false);
    }
  }, [isTabletOrSmaller]);

  const handleUpdateElement = useCallback((nextEl, opts) => {
    updateElement(nextEl, { snap, ...opts });
    markDirty();
  }, [updateElement, snap, markDirty]);

  const handleGroupDragCommit = useCallback((draggedId, dx, dy) => {
    const nextEls = handleGroupDragEnd(draggedId, dx, dy, snap);
    markDirty();
    return nextEls;
  }, [handleGroupDragEnd, snap, markDirty]);

  const handleAddAsset = useCallback((asset) => {
    addElement({ type: 'image', src: asset.src, label: asset.name });
    markDirty();
    if (isTabletOrSmaller) setTabletDrawerOpen(false);
    if (isMobile) setPanel(null);
  }, [addElement, markDirty, isTabletOrSmaller, isMobile]);

  const handleAddShape = useCallback((shapeType) => {
    addElement({ type: 'shape', shapeType, color: DEFAULT_SHAPE_COLOR });
    markDirty();
    if (isTabletOrSmaller) setTabletDrawerOpen(false);
    if (isMobile) setPanel(null);
  }, [addElement, markDirty, isTabletOrSmaller, isMobile]);

  const openAddTextDialog = useCallback(() => {
    setDialog({
      kind: 'prompt',
      title: '注記テキストを追加',
      inputLabel: '追加するテキスト',
      placeholder: '例: 下手袖 / MC用ピンマイク',
      defaultValue: '',
      confirmLabel: '追加',
      onConfirm: (value) => {
        const text = (value || '').trim();
        if (!text) return;
        addElement({ type: 'text', text });
        markDirty();
        if (isTabletOrSmaller) setTabletDrawerOpen(false);
        if (isMobile) setPanel(null);
      },
    });
  }, [addElement, markDirty, isTabletOrSmaller, isMobile]);

  const openEditElementDialog = useCallback((el) => {
    if (!el || el.locked) return;
    const isText = el.type === 'text';
    setDialog({
      kind: 'prompt',
      title: isText ? '注記を編集' : 'ラベルを編集',
      inputLabel: isText ? '注記テキスト' : 'ラベル名',
      defaultValue: isText ? el.text || '' : el.label || '',
      confirmLabel: '適用',
      onConfirm: (value) => {
        const patch = isText ? { text: value } : { label: value };
        updateElement({ ...el, ...patch }, { snap: false, recordHistory: true });
        markDirty();
      },
    });
  }, [updateElement, markDirty]);

  const handleLoadPreset = useCallback((presetId) => {
    const { elements, presetName } = buildPresetElements(presetId, allAssets);
    if (elements.length === 0) return;
    addElements(elements, `${presetName} を配置（${elements.length}点）`);
    markDirty();
    if (isTabletOrSmaller) setTabletDrawerOpen(false);
    if (isMobile) setPanel(null);
  }, [allAssets, addElements, markDirty, isTabletOrSmaller, isMobile]);

  const handleToggleFolder = useCallback((folder) => {
    setOpenFolders((prev) => ({ ...prev, [folder]: !prev[folder] }));
  }, []);

  const handleOpenLoad = useCallback(() => {
    refreshLocalProjects();
    refreshCloudProjects();
    setPanel('load');
  }, [refreshLocalProjects, refreshCloudProjects]);

  const handleRequestDeleteProject = useCallback((id, source, projectName) => {
    const displayName = projectName || '無題の図面';
    setDialog({
      kind: 'confirm',
      title: '図面を削除',
      message: `「${displayName}」を削除しますか？この操作は取り消せません。`,
      confirmLabel: '削除',
      danger: true,
      onConfirm: () => {
        deleteProject(id, source);
      },
    });
  }, [deleteProject]);

  const handleRequestNewProject = useCallback(() => {
    if (!dirty && elsRef.current.length === 0) {
      createNewProject();
      return;
    }
    setDialog({
      kind: 'confirm',
      title: '新規図面を作成',
      message: '未保存の変更がある場合は先に保存できます。新しい図面を開きますか？',
      confirmLabel: '保存して新規',
      secondaryLabel: '破棄して新規',
      onConfirm: async () => {
        await save(true);
        createNewProject();
      },
      onSecondary: () => {
        createNewProject();
      },
    });
  }, [dirty, elsRef, save, createNewProject]);

  const handleRequestReset = useCallback(() => {
    setDialog({
      kind: 'confirm',
      title: '図面を全消去',
      message: '配置した機材と下絵をすべて消去しますか？（元に戻せません）',
      confirmLabel: '全消去',
      danger: true,
      onConfirm: () => {
        resetCanvas();
        setPanel(null);
      },
    });
  }, [resetCanvas]);

  const handleShare = useCallback(async () => {
    const res = await shareProject();
    if (res?.ok && !res.copied && res.url) {
      setDialog({
        kind: 'copy',
        title: '共有URLをコピー',
        message: '自動コピーできない環境のため、下のURLをコピーしてください。',
        inputLabel: '共有URL',
        value: res.url,
        onCopied: () => notify('共有URLをコピーしました'),
      });
    }
  }, [shareProject, notify]);

  const handleCopyId = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pid);
        notify('図面IDをコピーしました');
        return;
      }
    } catch {
      // Fallback dialog below
    }
    setDialog({
      kind: 'copy',
      title: '図面IDをコピー',
      inputLabel: '図面ID',
      value: pid,
      onCopied: () => notify('図面IDをコピーしました'),
    });
  }, [pid, notify]);

  const handleEscape = useCallback(() => {
    if (dialog) {
      setDialog(null);
    } else if (panel) {
      setPanel(null);
    } else if (isTabletOrSmaller && tabletDrawerOpen) {
      setTabletDrawerOpen(false);
    } else if (counterOpen) {
      setCounterOpen(false);
    } else if (selIds.length > 0) {
      clearSelection();
    }
  }, [dialog, panel, isTabletOrSmaller, tabletDrawerOpen, counterOpen, selIds.length, clearSelection]);

  useKeyboardShortcuts({
    isModalOpen: Boolean(dialog || panel || (isTabletOrSmaller && tabletDrawerOpen)),
    hasSelection: selIds.length > 0,
    onEscape: handleEscape,
    onHelp: () => setPanel('help'),
    onDelete: () => { deleteSelected(); markDirty(); },
    onSelectAll: selectAll,
    onDuplicate: () => { duplicateSelected(); markDirty(); },
    onCopy: copySelected,
    onPaste: () => { pasteClipboard(); markDirty(); },
    onUndo: () => { undo(); markDirty(); },
    onRedo: () => { redo(); markDirty(); },
    onSave: () => save(),
    onToggleSnap: toggleSnap,
    onRotate: (deg) => { rotateSelected(deg); markDirty(); },
    onToggleLock: () => { toggleLockSelected(); markDirty(); },
    onToggleSidebar: toggleSidebar,
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onZoomReset: resetZoom,
    onNudge: (dx, dy) => { nudgeSelected(dx, dy); markDirty(); },
  });

  return (
    <div className="olm">
      <Header
        isMobile={isMobile}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        onClosePanels={closePanels}
        pname={pname}
        onPnameChange={setPname}
        dirty={dirty}
        lastSaved={lastSaved}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => { undo(); markDirty(); }}
        onRedo={() => { redo(); markDirty(); }}
        onNewProject={handleRequestNewProject}
        onOpenLoad={handleOpenLoad}
        onOpenExport={() => setPanel('export')}
        onShare={handleShare}
        onOpenSettings={() => setPanel('settings')}
        onOpenHelp={() => setPanel('help')}
        onReset={handleRequestReset}
        onSave={() => save()}
      />

      <div className="olm-body">
        {!isMobile && (
          <Sidebar
            open={sidebarOpen}
            isDrawer={isTabletOrSmaller}
            onClose={() => setTabletDrawerOpen(false)}
            sidebarTab={sidebarTab}
            onTabChange={setSidebarTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            folders={assets}
            openFolders={openFolders}
            onToggleFolder={handleToggleFolder}
            onAddAsset={handleAddAsset}
            onAddText={openAddTextDialog}
            onAddShape={handleAddShape}
            onImportUnderlay={importUnderlayFile}
            presetCategory={presetCategory}
            onPresetCategoryChange={setPresetCategory}
            onLoadPreset={handleLoadPreset}
          />
        )}

        <main className="workspace-col">
          <SelectionBar
            selectedElements={selectedElements}
            onEditSelected={openEditElementDialog}
            onDuplicate={() => { duplicateSelected(); markDirty(); }}
            onRotate={(deg) => { rotateSelected(deg); markDirty(); }}
            onAlign={(mode) => { alignSelected(mode); markDirty(); }}
            onToggleLock={() => { toggleLockSelected(); markDirty(); }}
            onDelete={() => { deleteSelected(); markDirty(); }}
          />

          <StageCanvas
            containerRef={containerRef}
            stageRef={stageRef}
            bgRectRef={bgRectRef}
            gridNodeRef={gridNodeRef}
            els={els}
            selIds={selIds}
            selIdSet={selIdSet}
            bg={bg}
            bgOp={bgOp}
            bgColor={bgColor}
            showLabelBg={showLabelBg}
            zoom={zoom}
            zoomIn={zoomIn}
            zoomOut={zoomOut}
            resetZoom={resetZoom}
            onSelect={handleSelect}
            onUpdateElement={handleUpdateElement}
            onEditElement={openEditElementDialog}
            onGroupDragEnd={handleGroupDragCommit}
            onSetSelIds={setSelIds}
            onClearSelection={clearSelection}
            onOpenHelp={() => setPanel('help')}
          />

          <CounterPopover
            open={counterOpen}
            counts={equipmentCounts}
            totalCount={els.length}
            onClose={() => setCounterOpen(false)}
          />

          {isMobile && (
            <MobileDpad
              visible={selIds.length > 0}
              onNudge={(dx, dy) => { nudgeSelected(dx, dy); markDirty(); }}
              onRotate={(deg) => { rotateSelected(deg); markDirty(); }}
            />
          )}

          <StatusBar
            bg={bg}
            bgOp={bgOp}
            onBgOpChange={setBgOp}
            onClearBg={clearBg}
            bgColor={bgColor}
            onBgColorChange={setBgColor}
            snap={snap}
            onToggleSnap={toggleSnap}
            pid={pid}
            onCopyId={handleCopyId}
            zoom={zoom}
            isAutoFit={isAutoFit}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onResetZoom={resetZoom}
            elementCount={els.length}
            counterOpen={counterOpen}
            onToggleCounter={() => setCounterOpen((prev) => !prev)}
            isMobile={isMobile}
          />
        </main>
      </div>

      {isMobile && (
        <>
          <MobileNav
            panel={panel}
            selectedCount={selIds.length}
            onTogglePanel={(next) => setPanel((prev) => (prev === next ? null : next))}
            onDelete={() => { deleteSelected(); markDirty(); }}
          />
          <MobileSheet
            panel={panel}
            onClose={() => setPanel(null)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            folders={assets}
            openFolders={openFolders}
            onToggleFolder={handleToggleFolder}
            onAddAsset={handleAddAsset}
            onAddText={openAddTextDialog}
            onAddShape={handleAddShape}
            onImportUnderlay={importUnderlayFile}
            presetCategory={presetCategory}
            onPresetCategoryChange={setPresetCategory}
            onLoadPreset={handleLoadPreset}
            snap={snap}
            onToggleSnap={toggleSnap}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={() => { undo(); markDirty(); }}
            onRedo={() => { redo(); markDirty(); }}
            onNewProject={handleRequestNewProject}
            onOpenLoad={handleOpenLoad}
            onShare={handleShare}
            onOpenSettings={() => setPanel('settings')}
            onOpenHelp={() => setPanel('help')}
            onReset={handleRequestReset}
          />
        </>
      )}

      {panel === 'export' && (
        <ExportModal
          onClose={() => setPanel(null)}
          onExport={exportAs}
        />
      )}

      {panel === 'load' && (
        <LoadModal
          onClose={() => setPanel(null)}
          cloudLoading={cloudLoading}
          cloudAvailable={cloudAvailable}
          cloudProjects={cloudProjects}
          localProjects={localProjects}
          onLoadProject={loadProject}
          onDeleteProject={handleRequestDeleteProject}
          onNotify={notify}
        />
      )}

      {panel === 'help' && (
        <HelpModal onClose={() => setPanel(null)} />
      )}

      {panel === 'settings' && (
        <SettingsModal
          onClose={() => setPanel(null)}
          cloudAvailable={cloudAvailable}
          onTestConnection={refreshCloudProjects}
          apiToken={apiToken}
          onApiTokenChange={setApiToken}
          showLabelBg={showLabelBg}
          onShowLabelBgChange={setShowLabelBg}
          snap={snap}
          onSnapChange={setSnap}
          theme={theme}
          onToggleTheme={toggleTheme}
          pname={pname}
          pid={pid}
          elementCount={els.length}
          onCopyId={handleCopyId}
        />
      )}

      <DialogModal
        dialog={dialog}
        onClose={() => setDialog(null)}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
      <LoadingOverlay busy={busy} label={busyLabel} />
    </div>
  );
}
