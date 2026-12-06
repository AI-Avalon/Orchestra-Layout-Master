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
            <li><b>配置</b>: 左パネルの機材・文字・図形または編成プリセットをクリックして追加します。</li>
            <li><b>選択・複数選択</b>: クリックで選択、ドラッグで範囲選択、Shift/Ctrlクリックで追加選択できます。</li>
            <li><b>編集</b>: 配置済みアイテムをダブルクリックすると、ラベル名やテキストを編集できます。</li>
            <li><b>下絵</b>: 左パネル下部からPDFまたは画像ファイルを読み込み、下部バーで濃度を調整できます。</li>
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
            <li><b>書き出し形式</b>: PowerPoint (.pptx)、PDF (.pdf)、PNG (.png)、JPEG (.jpg)、Excel (.xlsx) に対応しています。</li>
            <li><b>PNG透過出力</b>: 書き出し画面のチェックを有効にすると、紙面背景色とグリッドを除いて透過PNGを書き出せます。</li>
            <li><b>ステータス表示</b>: ヘッダーに現在の保存状態（保存済 / 未保存）が表示されます。</li>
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
