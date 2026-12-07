import React from 'react';
import { Music, SlidersHorizontal, Download, HelpCircle } from 'lucide-react';
import { modKeyLabel } from '../../utils/format';
import { ModalShell } from './ModalShell';

export function HelpModal({ onClose }) {
  const mod = modKeyLabel();

  return (
    <ModalShell
      title="操作ガイド"
      titleId="help-modal-title"
      onClose={onClose}
      size="lg"
    >
      <div className="help">
        <section>
          <h4>
            <Music size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>基本操作</span>
          </h4>
          <ul>
            <li><b>配置</b>: 左パネルの機材・文字・図形・プリセットをクリック、またはパレットからキャンバスへドラッグ＆ドロップで追加します。</li>
            <li><b>選択・複数選択</b>: クリックで選択、ドラッグで範囲選択、Shift/Ctrlクリックで追加選択できます。</li>
            <li><b>編集</b>: 配置済みアイテムをダブルクリックすると、ラベル名やテキストを編集できます。上部バーで色・文字サイズ・前後順・整列も変更できます。</li>
            <li><b>下絵・図面読込</b>: 左パネル下部からPDF/画像を読込、または `.olm.json` ファイルをキャンバスへドラッグ＆ドロップして開けます。</li>
          </ul>
        </section>

        <section>
          <h4>
            <SlidersHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>キーボードショートカット</span>
          </h4>
          <div className="sc-grid">
            <div className="sc-row"><kbd>{mod}S</kbd><span>保存</span></div>
            <div className="sc-row"><kbd>{mod}Z</kbd><span>元に戻す</span></div>
            <div className="sc-row"><kbd>{mod}Y</kbd><span>やり直す</span></div>
            <div className="sc-row"><kbd>{mod}D</kbd><span>選択アイテムを複製</span></div>
            <div className="sc-row"><kbd>{mod}C / V</kbd><span>コピー / 貼り付け</span></div>
            <div className="sc-row"><kbd>{mod}A</kbd><span>すべて選択</span></div>
            <div className="sc-row"><kbd>Delete</kbd><span>選択アイテムを削除</span></div>
            <div className="sc-row"><kbd>R / Shift+R</kbd><span>45度回転 / -15度回転</span></div>
            <div className="sc-row"><kbd>L</kbd><span>位置ロック切替</span></div>
            <div className="sc-row"><kbd>G</kbd><span>50pxスナップ切替</span></div>
            <div className="sc-row"><kbd>矢印キー</kbd><span>1px移動（Shiftで10px）</span></div>
            <div className="sc-row"><kbd>Space+ドラッグ</kbd><span>キャンバス移動（パン / 中ボタン可）</span></div>
            <div className="sc-row"><kbd>+ / - / 0</kbd><span>拡大 / 縮小 / 全体表示</span></div>
            <div className="sc-row"><kbd>[</kbd><span>左パネル開閉</span></div>
            <div className="sc-row"><kbd>?</kbd><span>操作ガイドを開く</span></div>
          </div>
        </section>

        <section>
          <h4>
            <Download size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>書き出し・保存</span>
          </h4>
          <ul>
            <li><b>書き出し形式</b>: PowerPoint (.pptx)、PDF (.pdf)、PNG (.png)、JPEG (.jpg)、Excel (.xlsx)、図面データ (.olm.json) に対応しています。</li>
            <li><b>共有と保存</b>: 共有モーダルからサーバー不要のURLハッシュ共有、`.olm.json` ファイル保存、クラウド短縮リンクを発行できます。</li>
            <li><b>端末保存（IndexedDB）</b>: 編集内容は自動で端末内に保存され、ヘッダーに保存先と状態が表示されます。</li>
          </ul>
        </section>

        <section>
          <h4>
            <HelpCircle size={15} strokeWidth={1.6} aria-hidden="true" />
            <span>表示ズーム</span>
          </h4>
          <p>
            空白エリアのダブルクリックまたは 0 キーでA4横全体表示に戻ります。Ctrl（Macは⌘）＋マウスホイールでも拡大・縮小できます。
          </p>
        </section>
      </div>

      <button type="button" className="modal-ok" onClick={onClose}>
        閉じる
      </button>
    </ModalShell>
  );
}
