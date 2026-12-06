import React, { useEffect, useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import { ModalShell } from './ModalShell';

export function DialogModal({ dialog, onClose }) {
  const initialPromptValue = dialog?.defaultValue ?? dialog?.initialValue ?? dialog?.value ?? '';
  const [promptValue, setPromptValue] = useState(initialPromptValue);
  const copyInputRef = useRef(null);

  useEffect(() => {
    setPromptValue(dialog?.defaultValue ?? dialog?.initialValue ?? dialog?.value ?? '');
  }, [dialog]);

  if (!dialog) return null;

  const title = dialog.title || '確認';
  const kind = dialog.kind || 'confirm';
  const copyValue = dialog.value ?? dialog.text ?? dialog.url ?? '';

  const handleConfirmPrompt = () => {
    dialog.onConfirm?.(promptValue);
    onClose?.();
  };

  const handleConfirmAction = () => {
    dialog.onConfirm?.();
    onClose?.();
  };

  const handleSecondaryAction = () => {
    dialog.onSecondary?.();
    onClose?.();
  };

  const handleCopyInput = async () => {
    const input = copyInputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyValue);
        dialog.onCopied?.();
      }
    } catch {
      // Input remains selected for manual copy
    }
  };

  return (
    <ModalShell
      title={title}
      titleId="dialog-modal-title"
      onClose={onClose}
      size="sm"
    >
      {dialog.message && <p className="modal-desc">{dialog.message}</p>}

      {kind === 'prompt' && (
        <>
          <input
            type="text"
            className="modal-input"
            value={promptValue}
            onChange={(e) => setPromptValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleConfirmPrompt();
            }}
            placeholder={dialog.placeholder || ''}
            aria-label={dialog.inputLabel || title}
          />
          <div className="modal-actions">
            <button
              type="button"
              className="modal-ok"
              onClick={handleConfirmPrompt}
            >
              {dialog.confirmLabel || '適用'}
            </button>
            <button
              type="button"
              className="modal-cancel"
              onClick={onClose}
            >
              {dialog.cancelLabel || 'キャンセル'}
            </button>
          </div>
        </>
      )}

      {kind === 'copy' && (
        <>
          <input
            ref={copyInputRef}
            type="text"
            className="modal-input tabular"
            readOnly
            value={copyValue}
            onFocus={(e) => e.target.select()}
            aria-label={dialog.inputLabel || 'コピー対象テキスト'}
          />
          <div className="modal-actions">
            <button
              type="button"
              className="modal-ok"
              onClick={handleCopyInput}
            >
              <Copy size={14} strokeWidth={1.6} aria-hidden="true" />{' '}
              全選択してコピー
            </button>
            <button
              type="button"
              className="modal-cancel"
              onClick={onClose}
            >
              閉じる
            </button>
          </div>
        </>
      )}

      {kind === 'confirm' && (
        <div className="modal-actions">
          <button
            type="button"
            className={dialog.danger ? 'modal-danger' : 'modal-ok'}
            onClick={handleConfirmAction}
          >
            {dialog.confirmLabel || '実行'}
          </button>
          {dialog.secondaryLabel && (
            <button
              type="button"
              className="modal-secondary"
              onClick={handleSecondaryAction}
            >
              {dialog.secondaryLabel}
            </button>
          )}
          <button
            type="button"
            className="modal-cancel"
            onClick={onClose}
          >
            {dialog.cancelLabel || 'キャンセル'}
          </button>
        </div>
      )}
    </ModalShell>
  );
}
