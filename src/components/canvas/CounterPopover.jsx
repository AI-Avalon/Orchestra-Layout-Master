import React from 'react';
import { X } from 'lucide-react';

export function CounterPopover({ open, counts = [], totalCount = 0, onClose }) {
  if (!open) return null;

  return (
    <aside className="counter" aria-label="機材リスト集計">
      <div className="counter-h">
        <span className="tabular">機材リスト（計 {totalCount}点）</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="機材リストを閉じる"
          title="閉じる"
        >
          <X size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      {counts.length === 0 ? (
        <div className="counter-empty">配置された機材はありません</div>
      ) : (
        <div className="counter-list">
          {counts.map(([label, qty]) => (
            <div className="counter-r" key={label}>
              <span title={label}>{label}</span>
              <b>{qty}</b>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
