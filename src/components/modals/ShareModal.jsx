import React, { useEffect, useRef, useState } from 'react';
import { Link2, Copy, FileDown, Cloud, CheckCircle2 } from 'lucide-react';
import { ModalShell } from './ModalShell';

export function ShareModal({
  onClose,
  cloudAvailable = false,
  cloudBackend = null,
  hasBg = false,
  onBuildShareHashUrl,
  onExportBackupFile,
  onShareCloud,
  onNotify,
}) {
  const [hashUrl, setHashUrl] = useState('');
  const [hashCopied, setHashCopied] = useState(false);
  const [cloudUrl, setCloudUrl] = useState('');
  const [buildingHash, setBuildingHash] = useState(true);
  const [sharingCloud, setSharingCloud] = useState(false);
  const hashInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setBuildingHash(true);
    onBuildShareHashUrl?.()
      .then((res) => {
        if (!cancelled && res?.url) {
          setHashUrl(res.url);
        }
      })
      .finally(() => {
        if (!cancelled) setBuildingHash(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onBuildShareHashUrl]);

  const handleCopyHash = async () => {
    if (!hashUrl) return;
    if (hashInputRef.current) {
      hashInputRef.current.focus();
      hashInputRef.current.select();
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(hashUrl);
        setHashCopied(true);
        onNotify?.('URLをコピーしました（サーバー保存不要）');
      }
    } catch {
      onNotify?.('URL欄を選択しました。Ctrl+Cでコピーしてください');
    }
  };

  const handleCloudShare = async () => {
    setSharingCloud(true);
    try {
      const res = await onShareCloud?.();
      if (res?.url && res.ok) {
        setCloudUrl(res.url);
      }
    } finally {
      setSharingCloud(false);
    }
  };

  const backendLabel = cloudBackend === 'kv' ? 'Cloudflare KV' : 'GitHub';

  return (
    <ModalShell
      title="図面を共有"
      titleId="share-modal-title"
      onClose={onClose}
      size="md"
    >
      <section className="share-section">
        <h4>
          <Link2 size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>URLで共有（サーバー不要・即時）</span>
        </h4>
        <p className="share-desc">
          図面データをURL自体に圧縮して埋め込みます。クラウド設定なしでもそのままメールやチャットで渡せます。
        </p>

        <div className="share-url-row">
          <input
            ref={hashInputRef}
            type="text"
            className="modal-input tabular"
            readOnly
            value={buildingHash ? 'URLを生成中…' : hashUrl}
            onFocus={(e) => e.target.select()}
            aria-label="共有URL"
          />
          <button
            type="button"
            className="settings-inline-btn"
            onClick={handleCopyHash}
            disabled={!hashUrl || buildingHash}
          >
            {hashCopied ? (
              <CheckCircle2 size={14} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>{hashCopied ? 'コピー済' : 'コピー'}</span>
          </button>
        </div>

        {hashUrl && (
          <div className="share-meta tabular">
            URL長: {hashUrl.length.toLocaleString()} 文字
          </div>
        )}

        {hasBg && (
          <p className="share-note">
            ※ 下絵画像（PDF/写真）はサイズが大きいためURLには含まれません。下絵込みで共有する場合は下のファイル保存をご利用ください。
          </p>
        )}
      </section>

      <section className="share-section">
        <h4>
          <FileDown size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>ファイルで共有（下絵込み完全データ）</span>
        </h4>
        <p className="share-desc">
          下絵画像や縮尺を含めた `.olm.json` ファイルを保存します。Google Drive やチャットで渡し、開く／画面へドロップして復元できます。
        </p>
        <button
          type="button"
          className="modal-secondary"
          onClick={() => {
            onExportBackupFile?.();
          }}
        >
          <FileDown size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>図面ファイルを保存 (.olm.json)</span>
        </button>
      </section>

      <section className="share-section">
        <h4>
          <Cloud size={15} strokeWidth={1.6} aria-hidden="true" />
          <span>クラウド短縮リンク</span>
        </h4>
        {cloudAvailable ? (
          <>
            <p className="share-desc">
              {backendLabel} に保存して短い `?id=...` リンクを発行します（下絵込み）。
            </p>
            <button
              type="button"
              className="modal-secondary"
              onClick={handleCloudShare}
              disabled={sharingCloud}
            >
              <Cloud size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>{sharingCloud ? '発行中…' : 'クラウドへ保存してリンクをコピー'}</span>
            </button>
            {cloudUrl && (
              <input
                type="text"
                className="modal-input tabular"
                style={{ marginTop: 8 }}
                readOnly
                value={cloudUrl}
                onFocus={(e) => e.target.select()}
                aria-label="クラウド共有URL"
              />
            )}
          </>
        ) : (
          <p className="share-desc">
            現在クラウド保存は未接続です。上の「URLで共有」または「図面ファイル保存」をお使いください。
          </p>
        )}
      </section>

      <button type="button" className="modal-cancel" onClick={onClose}>
        閉じる
      </button>
    </ModalShell>
  );
}
