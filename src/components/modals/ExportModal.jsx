import React, { useState } from 'react';
import { Presentation, FileText, Image, FileSpreadsheet, FileJson } from 'lucide-react';
import { ModalShell } from './ModalShell';

const FORMAT_ITEMS = [
  { type: 'PPTX', label: 'PowerPoint (.pptx)', desc: '編集可能なスライド', Icon: Presentation },
  { type: 'PDF', label: 'PDF (.pdf)', desc: 'A4横 印刷用データ', Icon: FileText },
  { type: 'PNG', label: 'PNG (.png)', desc: '高解像度ラスター画像', Icon: Image },
  { type: 'JPEG', label: 'JPEG (.jpg)', desc: '軽量共有画像', Icon: Image },
  { type: 'EXCEL', label: 'Excel (.xlsx)', desc: '機材リスト集計表', Icon: FileSpreadsheet },
  { type: 'OLM', label: '図面データ (.olm.json)', desc: '再編集・下絵込み共有', Icon: FileJson },
];

export function ExportModal({ onClose, onExport }) {
  const [transparentPng, setTransparentPng] = useState(false);

  const handleSelect = (formatType) => {
    if (formatType === 'PNG') {
      onExport?.('PNG', { transparent: transparentPng });
    } else {
      onExport?.(formatType);
    }
    onClose?.();
  };

  return (
    <ModalShell
      title="図面を書き出す"
      titleId="export-modal-title"
      onClose={onClose}
      size="md"
    >
      <div className="exp-grid">
        {FORMAT_ITEMS.map((item) => {
          const ItemIcon = item.Icon;
          return (
            <button
              key={item.type}
              type="button"
              className="exp-card"
              onClick={() => handleSelect(item.type)}
            >
              <ItemIcon size={22} strokeWidth={1.6} aria-hidden="true" />
              <strong>{item.label}</strong>
              <small>{item.desc}</small>
            </button>
          );
        })}
      </div>

      <label className="toggle-row exp-option">
        <input
          type="checkbox"
          checked={transparentPng}
          onChange={(e) => setTransparentPng(e.target.checked)}
        />
        <span>PNG背景・グリッドを透過する</span>
      </label>

      <button type="button" className="modal-cancel" onClick={onClose}>
        キャンセル
      </button>
    </ModalShell>
  );
}
