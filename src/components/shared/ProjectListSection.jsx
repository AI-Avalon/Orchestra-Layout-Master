import React from 'react';
import { Cloud, HardDrive, Trash2 } from 'lucide-react';
import { fmtDate } from '../../utils/format';

export function ProjectListSection({
  title,
  source = 'local',
  projects = [],
  loading = false,
  emptyText = '保存された図面はありません',
  onLoad,
  onDelete,
}) {
  const Icon = source === 'cloud' ? Cloud : HardDrive;

  return (
    <section className="load-section">
      <h4>
        <Icon size={14} strokeWidth={1.6} aria-hidden="true" />
        <span>{title}</span>
      </h4>

      {loading ? (
        <div className="load-empty">一覧を取得しています…</div>
      ) : projects.length === 0 ? (
        <div className="load-empty">{emptyText}</div>
      ) : (
        <div className="load-list">
          {projects.map((item) => {
            const name = item.name || '無題の図面';
            const updated = fmtDate(item.timestamp);
            const count = typeof item.elementCount === 'number'
              ? item.elementCount
              : Array.isArray(item.elements)
                ? item.elements.length
                : null;

            return (
              <div className="load-item-row" key={`${source}-${item.id}`}>
                <button
                  type="button"
                  className="load-item"
                  onClick={() => onLoad?.(item.id)}
                >
                  <span className="load-item-icon" aria-hidden="true">
                    <Icon size={15} strokeWidth={1.6} />
                  </span>
                  <span className="load-item-info">
                    <span className="load-item-name">{name}</span>
                    <span className="load-item-meta">
                      {updated && <span>{updated}</span>}
                      <span>{item.id}</span>
                    </span>
                  </span>
                  {count !== null && (
                    <span className="load-item-count">{count}点</span>
                  )}
                </button>

                {onDelete && (
                  <button
                    type="button"
                    className="load-del-btn"
                    onClick={() => onDelete(item.id, name)}
                    aria-label={`${name}を削除`}
                    title={`${name}を削除`}
                  >
                    <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
