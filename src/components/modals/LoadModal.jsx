import React, { useState } from 'react';
import { ModalShell } from './ModalShell';
import { ProjectListSection } from '../shared/ProjectListSection';

export function LoadModal({
  onClose,
  cloudLoading = false,
  cloudAvailable = null,
  cloudProjects = [],
  localProjects = [],
  onLoadProject,
  onDeleteProject,
  onNotify,
}) {
  const [inputId, setInputId] = useState('');

  const handleLoadById = () => {
    const trimmed = inputId.trim();
    if (!trimmed) {
      onNotify?.('図面IDを入力してください', 'err');
      return;
    }
    onLoadProject?.(trimmed, { closeModal: onClose });
  };

  return (
    <ModalShell
      title="図面を開く"
      titleId="load-modal-title"
      onClose={onClose}
      size="lg"
    >
      {cloudAvailable !== false && (
        <ProjectListSection
          title="クラウド保存"
          source="cloud"
          projects={cloudProjects}
          loading={cloudLoading}
          emptyText="クラウドに保存された図面はありません"
          onLoad={(id) => onLoadProject?.(id, { closeModal: onClose })}
          onDelete={(id, name) => onDeleteProject?.(id, 'cloud', name)}
        />
      )}

      <ProjectListSection
        title="この端末に保存"
        source="local"
        projects={localProjects}
        emptyText="この端末に保存された図面はありません"
        onLoad={(id) => onLoadProject?.(id, { closeModal: onClose })}
        onDelete={(id, name) => onDeleteProject?.(id, 'local', name)}
      />

      <div className="load-divider">
        <span>図面IDを指定して開く</span>
      </div>

      <div className="load-id-form">
        <input
          type="text"
          className="modal-input"
          value={inputId}
          onChange={(e) => setInputId(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleLoadById();
          }}
          placeholder="UUID を入力…"
          aria-label="図面ID（UUID）"
        />
        <div className="modal-actions">
          <button
            type="button"
            className="modal-ok"
            onClick={handleLoadById}
          >
            読み込む
          </button>
          <button
            type="button"
            className="modal-cancel"
            onClick={onClose}
          >
            キャンセル
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
