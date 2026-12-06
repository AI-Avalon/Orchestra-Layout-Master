import React from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const isErr = toast.type === 'err';
  const variantClass = isErr ? 'err' : 'ok';

  return (
    <div
      className={`toast ${variantClass}`}
      role="status"
      aria-live="polite"
    >
      {isErr ? (
        <AlertTriangle size={15} strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={15} strokeWidth={1.8} aria-hidden="true" />
      )}
      <span>{toast.text}</span>
      <button
        type="button"
        className="toast-close"
        onClick={onDismiss}
        aria-label="通知を閉じる"
      >
        <X size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}
