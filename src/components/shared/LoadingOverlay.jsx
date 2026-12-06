import React from 'react';

export function LoadingOverlay({ busy = false, label = '処理中…' }) {
  if (!busy) return null;

  return (
    <div
      className="loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="loading-box">
        <div className="spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}
