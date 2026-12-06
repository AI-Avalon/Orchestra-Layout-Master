import React from 'react';
import { Music, Users, Menu, Download, Trash2 } from 'lucide-react';

export function MobileNav({
  panel = null,
  selectedCount = 0,
  onTogglePanel,
  onDelete,
}) {
  return (
    <nav className="mnav" aria-label="モバイルツールナビゲーション">
      <button
        type="button"
        className={panel === 'assets' ? 'on' : ''}
        onClick={() => onTogglePanel?.('assets')}
        aria-pressed={panel === 'assets'}
        aria-label="機材"
      >
        <Music size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>機材</span>
      </button>

      <button
        type="button"
        className={panel === 'presets' ? 'on' : ''}
        onClick={() => onTogglePanel?.('presets')}
        aria-pressed={panel === 'presets'}
        aria-label="編成"
      >
        <Users size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>編成</span>
      </button>

      <button
        type="button"
        className={panel === 'tools' ? 'on' : ''}
        onClick={() => onTogglePanel?.('tools')}
        aria-pressed={panel === 'tools'}
        aria-label="メニュー"
      >
        <Menu size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>メニュー</span>
      </button>

      <button
        type="button"
        className={panel === 'export' ? 'on' : ''}
        onClick={() => onTogglePanel?.('export')}
        aria-pressed={panel === 'export'}
        aria-label="書き出し"
      >
        <Download size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>書き出し</span>
      </button>

      <button
        type="button"
        className={selectedCount > 0 ? 'danger' : ''}
        onClick={onDelete}
        disabled={selectedCount === 0}
        aria-label="選択アイテムを削除"
      >
        <Trash2 size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>削除</span>
      </button>
    </nav>
  );
}
