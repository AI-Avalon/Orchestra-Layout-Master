import React, { useDeferredValue, useMemo } from 'react';
import {
  Search,
  X,
  Type,
  Square,
  Circle,
  ArrowUpRight,
  Minus,
  ChevronRight,
  Upload,
} from 'lucide-react';

export function AssetBrowser({
  mobile = false,
  searchQuery = '',
  onSearchChange,
  folders = {},
  openFolders = {},
  onToggleFolder,
  onAddAsset,
  onAddText,
  onAddShape,
  onImportUnderlay,
}) {
  const deferredQ = useDeferredValue(searchQuery);
  const trimmedQ = deferredQ.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    const entries = Object.entries(folders || {});
    if (!trimmedQ) return entries;

    const filtered = [];
    for (const [folderName, items] of entries) {
      const folderMatch = folderName.toLowerCase().includes(trimmedQ);
      const matchedItems = folderMatch
        ? items
        : items.filter((item) => item.name.toLowerCase().includes(trimmedQ));
      if (matchedItems.length > 0) {
        filtered.push([folderName, matchedItems]);
      }
    }
    return filtered;
  }, [folders, trimmedQ]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportUnderlay?.(file);
    }
    e.target.value = '';
  };

  return (
    <>
      <div className={mobile ? 'm-search' : 'sb-search'}>
        <Search size={14} strokeWidth={1.6} aria-hidden="true" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="機材を検索…"
          aria-label="機材を検索"
        />
        {searchQuery && (
          <button
            type="button"
            className="sb-clear"
            onClick={() => onSearchChange?.('')}
            aria-label="検索をクリア"
            title="検索をクリア"
          >
            <X size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={mobile ? 'm-tools-row' : 'sb-tools'}>
        <button type="button" onClick={onAddText} aria-label="文字を追加" title="文字を追加">
          <Type size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>文字</span>
        </button>
        <button type="button" onClick={() => onAddShape?.('rect')} aria-label="矩形を追加" title="矩形を追加">
          <Square size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>矩形</span>
        </button>
        <button type="button" onClick={() => onAddShape?.('circle')} aria-label="円を追加" title="円を追加">
          <Circle size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>円</span>
        </button>
        <button type="button" onClick={() => onAddShape?.('arrow')} aria-label="矢印を追加" title="動線・向きの矢印">
          <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>矢印</span>
        </button>
        <button type="button" onClick={() => onAddShape?.('line')} aria-label="直線を追加" title="仕切り・幕の直線">
          <Minus size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>直線</span>
        </button>
      </div>

      <div className={mobile ? undefined : 'sb-assets'}>
        {visibleFolders.length === 0 ? (
          <div className="sb-empty-search">一致する機材がありません</div>
        ) : (
          visibleFolders.map(([folderName, items]) => {
            const isOpen = trimmedQ ? true : Boolean(openFolders[folderName]);
            return (
              <div className="folder" key={folderName}>
                <button
                  type="button"
                  className="folder-hd"
                  aria-expanded={isOpen}
                  onClick={() => onToggleFolder?.(folderName)}
                >
                  <ChevronRight
                    size={14}
                    strokeWidth={1.6}
                    className={`folder-chevron${isOpen ? ' open' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{folderName}</span>
                  <small>{items.length}</small>
                </button>
                {isOpen && (
                  <div className={mobile ? 'folder-grid m' : 'folder-grid'}>
                    {items.map((item) => (
                      <button
                        type="button"
                        key={item.src}
                        className="svg-btn"
                        draggable={!mobile}
                        onDragStart={(e) => {
                          e.dataTransfer?.setData(
                            'application/x-olm-asset',
                            JSON.stringify({
                              src: item.src,
                              name: item.name,
                              wMm: item.wMm,
                              hMm: item.hMm,
                            })
                          );
                          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => onAddAsset?.(item)}
                        title={item.name}
                      >
                        <img
                          src={item.src}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          width={40}
                          height={40}
                        />
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <label className={mobile ? 'm-import' : 'sb-import'}>
        <Upload size={14} strokeWidth={1.6} aria-hidden="true" />
        <span>平面図を下絵として読込 (PDF/画像)</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,.pdf,application/pdf"
          className="sr-only"
          onChange={handleFileChange}
        />
      </label>
    </>
  );
}
