import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Sun, Moon, Copy } from 'lucide-react';
import { APP_VERSION } from '../../constants/layout';
import { ModalShell } from './ModalShell';

export function SettingsModal({
  onClose,
  cloudAvailable = null,
  cloudBackend = null,
  onTestConnection,
  apiToken = '',
  onApiTokenChange,
  showLabelBg = true,
  onShowLabelBgChange,
  snap = false,
  onSnapChange,
  showGuides = true,
  onShowGuidesChange,
  theme = 'light',
  onToggleTheme,
  pname = '',
  pid = '',
  elementCount = 0,
  onCopyId,
}) {
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState('');

  const handleTest = async () => {
    setTesting(true);
    setTestMessage('');
    try {
      const ok = await onTestConnection?.();
      setTestMessage(ok ? 'クラウド接続を確認しました' : 'クラウドへ接続できませんでした');
    } finally {
      setTesting(false);
    }
  };

  const isConnected = cloudAvailable === true;

  return (
    <ModalShell
      title="設定"
      titleId="settings-modal-title"
      onClose={onClose}
      size="md"
    >
      <section className="settings-section">
        <h4>クラウド保存接続</h4>
        <div className={`gh-status-box ${isConnected ? 'gh-enabled' : 'gh-disabled'}`}>
          <span className="gh-status-icon" aria-hidden="true">
            {isConnected ? (
              <CheckCircle2 size={18} strokeWidth={1.6} />
            ) : (
              <AlertTriangle size={18} strokeWidth={1.6} />
            )}
          </span>
          <div>
            <div className="gh-status-title">
              {isConnected
                ? `クラウド同期が利用可能です（${cloudBackend === 'kv' ? 'Cloudflare KV' : 'GitHub'}）`
                : 'ローカル保存モード'}
            </div>
            <div className="gh-status-detail">
              {isConnected ? (
                <span>APIエンドポイントへ接続されています。</span>
              ) : (
                <span>
                  クラウド未接続のため端末内（IndexedDB）へ自動保存します。共有は「共有」からURLまたはファイルで行えます。
                </span>
              )}
              {testMessage && <div>{testMessage}</div>}
            </div>
          </div>
        </div>

        <div className="settings-token-row">
          <input
            type="password"
            className="modal-input"
            value={apiToken}
            onChange={(e) => onApiTokenChange?.(e.target.value)}
            placeholder="APIトークン（任意・セッション内のみ）"
            aria-label="API認証トークン（任意・セッション内のみ）"
          />
          <button
            type="button"
            className="settings-inline-btn"
            onClick={handleTest}
            disabled={testing}
          >
            {testing ? '確認中…' : '接続テスト'}
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h4>表示とグリッド</h4>
        <div className="settings-toggles">
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={Boolean(showLabelBg)}
              onChange={(e) => onShowLabelBgChange?.(e.target.checked)}
            />
            <span>ラベルに白背景を表示</span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={Boolean(snap)}
              onChange={(e) => onSnapChange?.(e.target.checked)}
            />
            <span>50px グリッドにスナップ</span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={Boolean(showGuides)}
              onChange={(e) => onShowGuidesChange?.(e.target.checked)}
            />
            <span>舞台方向ガイド（下手・上手・客席・縮尺バー）</span>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <h4>外観テーマ</h4>
        <div className="theme-switch" role="group" aria-label="テーマ切替">
          <button
            type="button"
            className={theme !== 'dark' ? 'active' : ''}
            aria-pressed={theme !== 'dark'}
            onClick={() => {
              if (theme === 'dark') onToggleTheme?.();
            }}
          >
            <Sun size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>ライト（製図）</span>
          </button>
          <button
            type="button"
            className={theme === 'dark' ? 'active' : ''}
            aria-pressed={theme === 'dark'}
            onClick={() => {
              if (theme !== 'dark') onToggleTheme?.();
            }}
          >
            <Moon size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>ダーク（暗転用）</span>
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h4>図面情報</h4>
        <div className="project-info">
          <div className="project-info-row">
            <span>図面名</span>
            <b>{pname || '無題の図面'}</b>
          </div>
          <div className="project-info-row">
            <span>図面ID</span>
            <button
              type="button"
              className="project-info-id-btn"
              onClick={onCopyId}
              aria-label={`図面IDをコピー: ${pid}`}
            >
              <span>{pid}</span>
              <Copy size={12} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
          <div className="project-info-row">
            <span>配置アイテム数</span>
            <b>{elementCount}点</b>
          </div>
          <div className="project-info-row">
            <span>バージョン</span>
            <b>v{APP_VERSION}</b>
          </div>
        </div>
      </section>

      <button type="button" className="modal-ok" onClick={onClose}>
        閉じる
      </button>
    </ModalShell>
  );
}
