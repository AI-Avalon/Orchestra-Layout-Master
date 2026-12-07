# Orchestra-Layout-Master 総合監査レポート（Phase 1）

## 1. 監査メタ情報・実施条件

- **対象リポジトリ**: `d:\Documents\GitHub\Orchestra-Layout-Master`（branch: `main`, HEAD: `550a887`）
- **監査日時**: 2026-12-07
- **実行環境**: Windows / Node.js `v26.13.1` / `vite@5.4.21`（`package-lock.json` ベース、`npm ci` で検証）
- **並列監査体制**:
  - **Worker 1（軽量化・パフォーマンス監査）**: バンドル構成、Konva.js 描画、534種 SVG アセット、履歴管理、React 再レンダリング
  - **Worker 2（脱AIデザイン・UX / アクセシビリティ / コピー監査）**: Impeccable 決定論的 AI スロップ検出、CAD/製図デザイン刷新案、WCAG 2.1 AA 監査、Humanizer 日本語コピー刷新
  - **Worker 3（コード品質・セキュリティ・リポジトリ衛生監査）**: `functions/api/*` と GitHub PAT、クライアント入出力、`src/App.jsx` モジュール分割案、設定・CI/CD 整合性
- **外部 GitHub Skills の扱い**: 指定された外部スキル（`@performance-engineer`, `@application-performance-performance-optimization`, `@react-best-practices`, `/impeccable`, `@redesign-existing-projects`, `@web-design-guidelines`, `@accessibility-compliance-accessibility-audit`, `/humanizer`, `@code-review-excellence`, `@codebase-cleanup-refactor-clean`, `@production-audit`, `@security-auditor`）はローカル環境に未インストールのため、各スキルの決定論的チェックリストおよび原則を直接ソースコード・実測結果へ適用した。
- **Phase 1 厳守事項**: 既存ソース・設定・アセットは一切変更せず（`AUDIT_REPORT.md` のみ新規作成）。

---

## 2. エグゼクティブサマリー & ベースライン実測 KPI

> **ブラウザ計測上の注記**: 内蔵ブラウザ（`webview_browser`）は隔離 Web Worker 上で動作し、`page.evaluate` / `window` / `document` への直接評価が非対応のため、ページ内部の `performance.getEntriesByType('paint' | 'navigation')` (FCP 等)・`performance.memory.usedJSHeapSize`・ページ内 `requestAnimationFrame` FPS は実測対象外（Phase 2 で標準 Playwright/DevTools または計測用ラッパーで取得可）。一方、**ビルド実測値・ネットワークリクエスト数・DOM/画像ノード数・要素座標/占有率・Worker 側実測レイテンシ（ドラッグ/範囲選択/Undo・Redo）・`npm audit`・`eslint`** はすべて実測値を記録している。

### ベースライン実測 KPI テーブル（Phase 2 Before/After 比較基準）

| 指標カテゴリ | 計測項目 | ベースライン実測値（HEAD `550a887`） | 根拠 / 計測条件 |
|---|---|---|---|
| **コード規模** | `src/App.jsx` / `src/App.css` / `useState` | **1,189 行** / **774 行** / **32 個** | 実ファイル行数・正規表現 `\buseState\(` |
| **ビルド時間** | `npm.cmd run build` | **8,472 ms**（Vite built in 6.80s） | `npm.cmd run build` 実測（`node scripts/generate-svg-manifest.js && vite build`） |
| **初期 JS バンドル** | `dist/assets/index-BDPioB1Z.js` | **1,976,997 B (1,973.17 kB) / gzip 625,007 B (625.01 kB)** | `vite build` + Node `zlib.gzipSync` 実測（500 kB 超過警告発生） |
| **PDF Worker** | `dist/assets/pdf.worker.min-wgc6bjNh.mjs` | **1,078,612 B (1,078.61 kB) / gzip 298,875 B** | `vite build` + `zlib.gzipSync`（`?url` により遅延読込） |
| **未使用 jsPDF 推移チャンク** | `html2canvas` + `canvg (index.es)` + `dompurify (purify.es)` 計 | **374,787 B / gzip 108,219 B** | `html2canvas` 202,301 B (gz 48,033) + `index.es` 150,511 B (gz 51,442) + `purify.es` 21,975 B (gz 8,744) |
| **CSS バンドル** | `dist/assets/index-B_L_RrR_.css` | **36,242 B (36.24 kB) / gzip 7,311 B (7.31 kB)** | `vite build` 実測 |
| **`dist/assets/` 合計** | 6 ファイル計 | **3,466,638 B / gzip 1,039,412 B** | `zlib.gzipSync` 合計 |
| **`dist/` 全体** | SVG 等全アセット含む | **543 ファイル / 8,611,861 B (8.21 MB)** | `dist/` 全走査 |
| **SVG アセット総量** | `public/svg/**`（9フォルダ・534 SVG） | **5,130,112 B (4.89 MB)** / `viewBox` 欠落 **50 件** | 実ファイル計測・XML/メタデータ除去のみで **-44.7% (2.84 MB)** |
| **初期ロード** | リクエスト数・ヘルプモーダル | **5 リクエスト** / ヘルプモーダル **600ms 後自動強制表示** | `vite preview` (`127.0.0.1:4173`)、初期 DOM 301（閉じ後 219） |
| **描画・操作レイテンシ** | 166要素 単一ドラッグ / 範囲選択 (`onStageMove`) | Worker 側 30 step 計測: 単一 **417 ms** (`avg 9.77 ms/step, max 13 ms`), 選択枠 **468 ms** (`avg 10.97 ms/step, max 16 ms`) | `webview_browser` `Date.now()` 実測（`オーケストラ(2管)` 83要素 × 2 = 166要素） |
| **履歴 Undo/Redo 遅延** | 166要素での `Ctrl+Z` / `Ctrl+Y` | Undo **平均 191.8 ms** / Redo **平均 155.8 ms** | `webview_browser` 5往復平均（`structuredClone` による全要素参照置換＋全 `El` 再描画） |
| **SVG パレット負荷** | 展開時 DOM / `<img>` 増分 & モバイル二重マウント | `照明`(174)展開: `img` **174**, DOM **263→786 (+523)**, 325ms / +`楽器`(86): `img` **260**, DOM **1045** / **モバイル `390×844` で `照明` 展開時 `img = 348`（PC `.sb` と二重生成）, DOM 1,382** | `webview_browser` 実測 |
| **画面占有率 (Tablet)** | `1024×768` / `768×1024` キャンバスサイズ | `1024×768`: **664×469.66 px (39.65%)** / `768×1024`: **408×288.59 px (14.97%)** | `webview_browser` 実測（300px 固定サイドバーが常駐） |
| **モバイル UI 重なり** | `390×844` 視認性・重なり | `.canvas-frame` 374×264.54 px (**12.56%**)、**選択ツールバーがキャンバス上端に重なり、D-pad がステータスバー ID・カウンタを遮蔽** | `webview_browser` 実測 |
| **Impeccable AI スロップ** | 決定論的ルール検出総数 | **238 件** | 紫/インディゴ色 20・glassmorphism 8 (入れ子含め12)・シャドウ 20・角丸 27・構造 6・絵文字 41 (+記号14/ピル2/AI文言3=60)・アニメ/transition 53・CSS/残骸 40 |
| **アクセシビリティ** | WCAG 2.1 AA 指標 | コントラスト FAIL **11 ペア** / `aria-*` **0** / `role=` **0** / `:focus-visible` **0** / `<12px` 文字 **39 件（最小 7px）** | `src/App.css`・`src/App.jsx` 全数監査 |
| **セキュリティ / 品質** | `npm audit` / `npm run lint` | 脆弱性 **28 件（Critical 2, High 14, Moderate 11, Low 1）** / `npm run lint` **即終了 (Exit 2)** | `eslint@8.57.1` と `eslint.config.js`（ESLint 9+ 形式）が完全非互換 |

---

## 3. 重要度別 統合課題リスト & Coordinator 方針調整

### Coordinator 方針調整（ワーカー間の競合解消）
1. **`lucide-react` の採否**: Worker 1/3 は現在未使用のため削除候補としたが、Worker 2 が検出した **41 個の Unicode 絵文字 + 14 個の生記号 + バラバラな手書き SVG** を一掃するため、**`lucide-react` は削除せず、名前付き tree-shakeable import として全面採用**する。
2. **`tailwindcss` 3.4 の扱い**: 現在ユーティリティクラス使用 0 件だが、ユーザー指示の前提（React 18 + Tailwind 3.4 + Konva 構造維持）に従い **維持**し、`src/App.css:42` の unlayered `* { margin:0; padding:0 }` と Preflight の二重適用・競合を整理する。
3. **削除対象パッケージ**: `date-fns`（完全未使用）は削除、`uuid` は標準 `crypto.randomUUID()` へ置換して削除する。
4. **シークレット & SVG XSS スキャン結果（確認済・安全）**: Git 全ブランチ・全履歴で実 PAT 漏洩 **0 件**（プレースホルダのみ）、`public/svg/` 全 534 ファイルの `<script`/`javascript:`/`on*=`/`<foreignObject`/外部 `href` は **0 件**、`src/` の `dangerouslySetInnerHTML`/`eval` 等も **0 件**。

### P0（致命的・体感差大 — 即時改修必須）

| ID | 領域 | 概要 | 根拠箇所 |
|---|---|---|---|
| **P0-1** | Security | `functions/api/*` 全 4 本（未文書化の `delete.js` 含む）が**完全無認証**（誰でも全一覧取得・改ざん・削除が可能） | `functions/api/{save,load,list,delete}.js` |
| **P0-2** | Security | `save.js` / `load.js` / `delete.js` に **パストラバーサル＋`?` 拡張子切捨て SSRF**（`id = "../package"` や `../../../OTHER_REPO/...?` で任意ファイル読取・上書き・削除が可能） | `save.js:12,18-19`, `load.js:8,16`, `delete.js:19,35` |
| **P0-3** | Security | 本番保存先が**ソースリポジトリ `main` 直書き**（163 コミット中 105 件が `Save:`）＋ `.env.example` / `GITHUB_SETUP.md` が **`VITE_GITHUB_TOKEN`（バンドル露出）＋無期限 `repo` 全権限 PAT** を誘導 | `git log`, `.env.example:2`, `GITHUB_SETUP.md:25-50` |
| **P0-4** | Perf | `pdfjs-dist`・`pptxgenjs`・`xlsx`・`jspdf` の静的 `import` により初期 JS が **1,976.99 kB (gzip 625.01 kB)** に肥大 | `src/App.jsx:5-7`, `src/utils/exporters.js:1-3` |
| **P0-5** | Perf | Konva.js が背景・下絵・グリッド・全アイテム・選択枠・Transformer を**単一 `<Layer>`** で描画し、`listening={false}` も最小限 | `src/App.jsx:774-787` |
| **P0-6** | Perf | 範囲選択 `onStageMove` がポインター移動毎に `setSelBox` を呼び、`App` 全体を再レンダリング（60–120Hz） | `src/App.jsx:556-560` |
| **P0-7** | Perf | `src/App.jsx`（1,189 行）に **`useState` 32 個**が集中し、`q` / `pname` / `bgOp` / `toast` 等あらゆる入力で全体再評価 | `src/App.jsx:154-190` |
| **P0-8** | A11y | `index.html:5` で **`user-scalable=no, maximum-scale=1.0`**（ピンチズーム禁止 / WCAG 1.4.4 違反） | `index.html:5` |
| **P0-9** | A11y | **`aria-*` = 0 / `role=` = 0 / `:focus-visible` = 0 / `outline: none` 4 箇所**、アイコン/記号ボタン **33 件**に `aria-label` なし（うち **16 件は `title` すらなし**）、D-pad 5 ボタンが **`onTouchStart` 専用**でクリック/キーボード不可 | `src/App.jsx` 全体, `src/App.css:75,165,521,606` |
| **P0-10** | UX | タブレット縦 `768×1024` で折りたたみ不可の 300px サイドバーが常駐し、ステージが **408×289px（画面占有率 14.97%）** に圧迫。モバイル `390×844` で選択バーと D-pad がキャンバス/ステータスバーに重なる | `src/App.css:135,139,294`, ブラウザ実測 |
| **P0-11** | Design | アセット名 `.svg-btn span` が **`font-size: 7px`**（`<12px` 計 39 件）、WCAG 2.1 AA コントラスト比 **11 ペア FAIL** | `src/App.css:10-24,280,749` 他 |
| **P0-12** | Copy | PNG 出力が実際は不透明 `bgColor`＋Grid を出すのに**「透明背景対応」**と虚偽表示。プリセット配置通知で **`quartetを配置しました` 等英語内部 ID を露出** | `src/App.jsx:342,979,1099` |

### P1（重要 — Phase 2 で確実に解消）

- **セキュリティ・API (`functions/api/*`, `src/utils/exporters.js`, `src/App.jsx`)**:
  - 全 API の CORS `*`、リクエストサイズ上限・`Content-Type`・JSON スキーマ・レート制限欠如、Git コンミットメッセージインジェクション (`save.js:52`, `delete.js:49`)。
  - 非推奨 `unescape`/`escape` による Base64 変換、`load.js:29-30` の **1MB 超ファイル破損バグ**（GitHub Contents API は 1MB 超で `content` 空）。
  - `list.js:33-52` の N+1 取得・Workers Free 50 サブリクエスト上限・Private Repo 時 `download_url` 認証欠落・v2.0 仕様矛盾。
  - GitHub API 生エラー返却、401/403 の 404 誤変換、409 Conflict 未処理、旧 `Authorization: token` 形式、fetch タイムアウト欠如。
  - `exporters.js:36-47` の **Excel 数式インジェクション**（`=`, `+`, `-`, `@` 始まりセル未サニタイズ）・`{}` 集計による **`toString`/`constructor` 衝突**、**`exportToPPTX` の 16:9 スライドサイズ不一致（A4 座標はみ出し）＆ `writeFile` 未 `await`**。
  - `loadProj` JSON/URL スキーマ未検証・ErrorBoundary 不在、`deleteProject` / URL 更新の `encodeURIComponent` 漏れ、`localStorage` 例外処理漏れ 4 箇所（`QuotaExceededError` 無視）、危険なレガシー `src/utils/githubStorage.js` 残存。
- **パフォーマンス (`src/App.jsx`, `public/svg/`, `vite.config.js`)**:
  - `jspdf` 未使用推移チャンク `html2canvas`/`canvg`/`dompurify`（計 **374.79 kB**）の混入、`vite.config.js` に `manualChunks` なし。
  - `perfectDrawEnabled={false}` / `shadowForStrokeEnabled={false}` 未設定、`use-image` による同一 SVG `<img>` の大量重複生成、`handleGroupDrag` / `Transformer` の `findOne` O(K×N) 探索。
  - 534 SVG の冗長メタデータ/重複パス（44.7% 削減可）・**50 件の `viewBox` 欠落**・全件 `mm` 極小定義。
  - パレット展開時の一括 DOM 挿入（仮想化/`content-visibility` なし）＋ **モバイル幅での `.sb` と `.mpanel` 二重マウント（`348` 枚の `<img>` 実測）**。
  - `structuredClone` による 30 ステップ履歴で **Undo/Redo 時に全 `El` の `React.memo` が無効化**（実測 Undo 191.8ms / Redo 155.8ms）。
  - `App.jsx` 内の stale closure（`El` memo の `onChange`/`onEdit` 比較漏れ、`autosave` 依存漏れ、設定「接続テスト」の古い `cloudAvailable` 参照、`dirty` フラグが初期化/読込直後に常時 `true` 上書き、単一操作/矢印/D-pad/ロックの Undo 履歴漏れ、`locked: true` ガード漏れ）。
- **脱AIデザイン・UX・コピー**:
  - 汎用 AI インディゴ/パープル配色（**20 件**、`#5b5fc7` と `#6366f1` 混在）、Unicode 絵文字乱用（**41 件**＋生記号 **14 件**）、Glassmorphism `backdrop-filter`（**8 ブロック**）、過剰シャドウ/グロー（**20 件**）、過剰角丸 ≥10px（**27 件**）。
  - ブロッキング `confirm()`/`prompt()`（**7 件**）、6 モーダルの `role="dialog"`/`Escape`/フォーカストラップ欠如、未ラベル `<input>`（**7/11 件**）、色のみによる保存状態伝達、初回 600ms 強制ヘルプモーダル、44×44px 未満のタッチターゲット（12 系統）、`.counter` の `fadeSlideDown` 水平ジャンプバグ、ズーム計算式ハードコード（1440px で 4px 超過）、用語・略号不統一。
- **リポジトリ衛生・CI・ビルド・依存関係**:
  - **`eslint.config.js`（ESLint 9+ 形式）と `eslint@8.57.1` の完全非互換（`npm run lint` が即クラッシュ）**。
  - `.github/workflows/` 不在（CI/CD ゼロ）。
  - `npm audit` 実測 **28 件の脆弱性**（`jspdf` Critical 等、`xlsx@0.18.5` 更新停止・高リスク）。
  - 誤追跡/残骸ファイル（`.bak*` 6 ファイル計 267KB、`build-output.txt` [ローカルパス露出]、追跡中 `public/svg/manifest.json`、`src/assets/react.svg`、`.claude/settings.local.json`）。

### P2（磨き上げ）

- `GridLayer` の不要 PNG 往復（`<canvas>` 直接渡しで解消）、検索 `useDeferredValue`＋ヒットフォルダ自動展開、`manifest.json` minify（-22.8%）＆ `public/_headers` キャッシュ・セキュリティヘッダ導入。
- `pdf2img` の `isEvalSupported: false`・解像度上限・`pdf.destroy()` リーク修正、`compressImg` の透過 PNG→JPEG 黒塗り修正＆`createObjectURL` 化。
- **`El` ラベル `offsetY` 符号バグ（背景枠と文字が上下に乖離）**、`shape` のラベル未描画、日本語ラベル幅ズレ。
- モバイル D-pad の passive `preventDefault` 警告。
- `prefers-reduced-motion` 対応、`transition: all`（26 件）・`!important`（7 件）・未使用 CSS（4 件）・過剰 `:active scale`（16 件）・`pulse`/ホバージャンプ除去。
- CAD 必須ショートカット拡充（大文字非依存、`Ctrl+Shift+Z`, `Escape`, `?`, `G`, `R`, `L`, `[`, `+/-`/`0`）、数値への `tabular-nums` 適用、ドキュメント乖離修正（`README.md`, `GITHUB_SETUP.md`, `CHANGELOG.md`, `IMPLEMENTATION_REPORT.md`, `.github/copilot-instructions.md`）、ダークテーマ（Stage Console）。

---

## 4. Section 1: 軽量化・パフォーマンス監査詳細（Worker 1）

### 4.1 初期バンドルと重い依存ライブラリ
- **現状実測**: `dist/assets/index-BDPioB1Z.js` が **1,976,997 B（gzip 625,007 B）**。`src/App.jsx:5-7` と `src/utils/exporters.js:1-3` で `pdfjs-dist`（5.4.624）、`pptxgenjs`（3.12.0 + `jszip`）、`xlsx`（0.18.5）、`jspdf`（2.5.2）を静的 `import` している。
- **未使用推移チャンク**: `exportToPDF` (`exporters.js:50-55`) は `pdf.addImage` のみ使用し `pdf.html()` を呼ばないが、`html2canvas.esm` (202,301 B / gz 48,033 B)、`index.es` [canvg] (150,511 B / gz 51,442 B)、`purify.es` [dompurify] (21,975 B / gz 8,744 B) の計 **374,787 B（gz 108,219 B）** が毎回出力される。
- **対策**:
  1. `pdf2img` 内で `pdfjs-dist` および `pdf.worker.min.mjs?url` を動的 `import()`。
  2. `exporters.js` 内で `pptxgenjs` / `xlsx` / `jspdf` を各エクスポート関数呼び出し時に動的 `import()`（`exportToPPTX` / `pptx.writeFile` の `await` 修正含む）。
  3. `vite.config.js` で未使用 3 パッケージを空スタブへ alias 化し、`manualChunks` で `react-vendor` / `konva-vendor` を分離。
  4. `index.html` に `<link rel="preload" href="/svg/manifest.json" as="fetch" crossorigin />` を追加。

### 4.2 Konva.js 描画・イベント最適化
- **単一 `<Layer>` (`src/App.jsx:774-787`)**: 背景 `Rect`・`BgLayer`・`GridLayer`・全 `<El>`（83〜166 個）・`selBox`・`<Transformer>` が同一 `<Layer>` に混在し、1 要素移動や選択枠移動のたびに全背景・下絵・全要素が再描画される。
  - **対策**: `staticLayer` (`listening={false}`: 背景 + 下絵 + グリッド)、`itemsLayer` (`<El>` 群)、`overlayLayer` (`selBox` + `<Transformer>`) の **3 Layer** に分離。
- **`onStageMove` 毎フレーム `setState` (`App.jsx:556-560`)**: ポインター移動ごとに `setSelBox` が `App` 全体を再レンダー（実測 30 step で 468 ms）。
  - **対策**: `selBoxRef` + Konva `Rect` 直接ミューテーション (`setAttrs` + `batchDraw`) へ変更し、選択中の React commit を **0 回**にする。
- **`perfectDrawEnabled={false}` / `shadowForStrokeEnabled={false}` 欠如**: 全シェイプに未設定（0 件）。`El` のラベル `Group` (`:141`) にも `listening={false}` を付与し、線系シェイプに `hitStrokeWidth={14}` を設定。
- **`use-image` の重複ラスタライズ (`App.jsx:104`)**: 83 要素中、同じ椅子・譜面台 SVG に対し要素数分の `HTMLImageElement` を生成している。しかも全 SVG が `mm` 極小サイズ（例: `4.97mm ≒ 18.8px`）。
  - **対策**: 共有キャッシュ `Map<src, HTMLCanvasElement>` で **1 SVG URL につき 1 回だけ** オフスクリーン `<canvas>` へプリラスタライズ（長辺 192px 程度）し全 `El` で共有。
- **`O(K×N)` 探索 (`App.jsx:235, 638-643`)**: `stage.findOne('#' + id)` を廃止し `nodeMapRef` (`Map<id, Konva.Group>`) で O(1) 参照へ。`shapes` 5 種を非シェイプ要素でも毎回生成する無駄（`:111-117`）を分岐化。

### 4.3 534 種 SVG アセットの統計と負荷
- **実測統計**: 9 フォルダ **534 ファイル / 5,130,112 B (4.89 MB)**。最大は `楽器` 86 件（2.36 MB、最大 129,388 B `シンセサイザーB.svg`）、最多は `照明` 174 件。
- **内部冗長性**: `<?xml?>` 534 件、XML コメント 484 件、Inkscape/Sodipodi 空間 437 件、`<metadata>` 424 件、空 `<pattern>` 50 件、**`viewBox` 欠落 50 件**、全件 `mm` 単位。コメント/メタデータ削除のみで **5.13 MB → 2.84 MB (-44.7%)**。SVGO + `viewBox` 補完で **-60〜75%** が見込める。
- **DOM 負荷実測**: `照明` 展開で `img` `0 → 174`・DOM `+523`、`楽器` 併用で `img` `260`・DOM `1,045`。さらに **モバイル `390×844` では CSS `display:none` の `.sb` と `.mpanel` が二重マウントされ `img = 348`（DOM 1,382）** になる現象を実測確認。
  - **対策**: `isMobile` による排他マウント、`content-visibility: auto; contain-intrinsic-size: 72px;` 適用、`<img loading="lazy" decoding="async" width="40" height="40" />` 指定、`useDeferredValue(q)` 検索＆ヒットフォルダ自動展開、`manifest.json` minify。

### 4.4 履歴管理 (Undo/Redo) & React 18 状態管理
- **履歴コスト**: 現行は `bg`（下絵）が履歴外のため即死は免れているが、166 要素での実測では **Undo 平均 191.8 ms / Redo 平均 155.8 ms** を要した。原因は `structuredClone` (`App.jsx:252, 260, 264`) による全要素参照入れ替えで **`React.memo` が 100% 無効化**されることと、`hist`/`hIdx` の `useState` 保持（UI 未使用）。
  - **対策**: `upd` の破壊的変更を直して**構造共有**（不変更新された配列参照をそのまま積む）へ移行し、`hist`/`hIdx` 本体は `useRef` 化（`canUndo`/`canRedo` boolean のみ state 化）＋同期 `histRef` 更新。
- **ライフサイクル・リーク**: `pdf2img` の `pdf.destroy()` / `pg.cleanup()` 漏れ、`compressImg` の `readAsDataURL` 肥大化、`autosave` (`209-212`) の依存配列不備（編集毎にタイマーリセット＋`save` stale closure）、`keydown` (`573-598`) の 10 依存再登録、未クリーンアップの `setTimeout`・`fetch`。

---

## 5. Section 2: 脱AIデザイン・UX・アクセシビリティ・コピー監査詳細（Worker 2）

### 5.1 Impeccable 決定論的 AI スロップ検出結果（計 **238 件**）

| ID | カテゴリ | 主な検出箇所・内容 | 件数 | 重要度 |
|---|---|---|---:|---|
| **A** | 汎用紫/インディゴ色 | Teams 風 `#5b5fc7` (`App.css:15-19`, `App.jsx:112-116,662,785`) ＋ Tailwind `#6366f1` (`index.html:10`) の不統一 | **20** | P1 |
| **B** | Glassmorphism・不要入れ子 | `backdrop-filter: blur(...)` 8 ブロック (`App.css:341..755`) + `.preset-card > .preset-emoji` 等の二重箱 4 件 | **12** | P1 |
| **C** | 過剰シャドウ・グロー | `--sh-md/lg/float` 3 件 + カラーグロー 8 件 + ぼかし ≥16px 9 件 (`App.css:30-32,92..744`) | **20** | P1 |
| **D** | 過剰角丸 (`>=10px`) | `--r: 12px` + `10px〜20px` の角丸宣言 (`App.css:26,223..741`) | **27** | P1 |
| **E** | 低情報密度・キャンバス圧迫 | 54px ヘッダー・折りたたみ不可 256/280px 左 SB・5 ボタンだけの 44px 右 SB・20px 額縁余白・ズーム誤差・カード過大余白 | **6** | P0–P1 |
| **F** | 絵文字・生記号・ピル・AI文言 | Unicode 絵文字 **41** (`App.jsx:61-1157`) + 生記号 `✕↻▲◀▶▼□○●` **14** + 装飾ピル **2** + AI 宣伝/強制モーダル **3** | **60** | P1 |
| **G** | 装飾アニメ & `transition: all` | `pulse`/hover jump/`.counter` バグ **10** + `:active scale` **16** + `transition: all` **26** + `reduced-motion` 欠如 **1** | **53** | P2 |
| **H** | CSS 重複・未使用・`!important` 等 | `!important` **7** + 未使用クラス **4** + 重複 CSS **8** + Tailwind 未使用 **1** + 未読込フォント **2** + 未使用資産/bak **10** + 静的 inline style **8** | **40** | P2 |
| | **合計** | **Before ベースライン（Phase 2 で機械再計測）** | **238** | — |

### 5.2 CAD / 製図ツールとしてのデザイン刷新方向性
- **テーマ（ライト標準）: Drafting Paper & Ink**
  - 製図マット `--bg-desk: #E6E7E4` / 紙面・パネル `--surface: #FFFFFF` / 区切り 1px ヘアライン `--line: #D4D4D0` / 入力境界 `--line-strong: #71717A` (4.83:1)
  - テキスト `--ink: #18181B` (17.72:1), `--ink-2: #3F3F46` (10.44:1), `--ink-3: #52525B` (7.73:1)
  - アクセント **Drafting Teal** `--accent: #0F5E59`（白文字 7.59:1 / Konva 選択枠・Transformer も統一）
  - ステータス `--ok: #15803D` / `--warn: #B45309` / `--danger: #B91C1C`（すべて WCAG AA 基準以上）
  - 角丸 `--r-xs: 2px / --r-sm: 4px / --r-md: 6px`、影は紙面 1px+3px のみ、全数値・座標・点数は `tabular-nums`、フォント下限 **11px**（本文 **12px+**）。
- **レイアウト再構成（キャンバス面積最大化）**:
  - 上部統合ヘッダー `40px`（右サイドバー `44px` を廃止統合）＋折りたたみ可能左パレット（`<1024px` はオーバーレイドロワー既定閉）＋キャンバス外下部固定ステータスバー `28px`（手動ズーム `- / % / + / Fit` 付）＋ `ResizeObserver` 動的フィット計算。
  - **期待効果**: `768×1024`（iPad 縦）のキャンバス占有率が **14.97% (408×289px) → 約 50.9% (752×532px)**（**約 3.4 倍**）へ拡大。モバイル `390×844` の選択バー・D-pad とキャンバス/ステータスバーの重なりを解消。

### 5.3 アクセシビリティ監査結果（WCAG 2.1 AA）
- **ズーム禁止 (`P0`)**: `index.html:5` `maximum-scale=1.0, user-scalable=no` 削除。
- **フォーカス可視 (`P0`)**: `outline: none` 4 箇所を撤去し、統一 `:focus-visible` (`2px solid var(--accent); outline-offset: 2px`) 導入。
- **コントラスト FAIL 11 ペア (`P0`)**: `--border` (1.26:1), `--border2` (1.53:1), GitHub 接続/未接続枠 (1.28:1 / 1.35:1), リセット枠 (1.45:1), トースト閉じる `✕` (1.79:1 / 2.11:1 / 3.83:1), 検索アイコン `#94a3b8` (2.56:1), 未保存ドット `#d4860a` (2.91:1), `--danger` on `--danger-l` (4.08:1) をすべて是正。
- **ARIA & セマンティクス (`P0–P1`)**: アイコンのみボタン **33 件**へ `aria-label`、全 `<input>` へ `<label>`/`aria-label`、6 モーダルへ `role="dialog" aria-modal="true"` + `Escape` + フォーカストラップ、タブ/アコーディオン/トグルへ `aria-selected`/`aria-expanded`/`aria-pressed`、トーストへ `role="status"`/`aria-live="polite"`、`<div onClick>` の `<button>` 化、D-pad の `onClick` 対応、タッチターゲット `>=44×44px` 確保、`confirm()`/`prompt()` 7 件のカスタムモーダル化。

### 5.4 Humanizer 日本語コピー刷新（主な変更点・全件方針）
- **語彙統一**: `アセット`/`アイテム`/`備品` → **`機材`・`機材リスト`（`N点`）**、`プロジェクト` → **`図面`（`無題の図面`）**、`元に戻す`/`戻す` → **`元に戻す`**、`Snap`/`グリッドスナップ` → **`スナップ`**、`出力` → **`書き出し`**、`読込` → **`開く`**、`リセット` → **`全消去`**。
- **主要 Before → After 抜粋（P0/P1）**:
  - `App.jsx:342`: `` `${type}を配置しました` ``（英語ID露出）→ `` `${presetName} を配置（${n.length}点）` ``
  - `App.jsx:979,1099`: PNG `透明背景対応`（虚偽）→ `高精細画像（2×解像度）`（または透過オプション実装と一致させる）
  - `App.jsx:502`: `現在のプロジェクトは保存されていますか？\n新規作成します。` → (`dirty` 時のみ) `未保存の変更があります。破棄して新規図面を作成しますか？`
  - `App.jsx:466`: `GitHub保存に失敗しました...` → `GitHub保存に失敗（この端末には一時保存済）。接続設定を確認してください。`
  - `App.jsx:1111`: `Orchestra Layout Master v3.0 • 改善されたUI/UX、プリセット機能強化、エクスポート機能拡張` → `OLM v3.0`
  - `App.jsx:667`: 緑/黄ドットのみ → 状態アイコン + `保存済` / `未保存` テキスト併記。
  - `App.jsx:61-67,307-337`: プリセット人数実態合わせ（ビッグバンド `約15名`→`17名`、合唱 `約30名`→`24名`）、`Trp1`/`Trb1` → `Tp1`/`Tb1`、`指揮者`（矩形）→ `指揮台`。
  - `App.jsx:669,703,813,817,826,1179`: `公演名・図面名` / `機材を検索（例: マイク、譜面台）` / `右へ45°回転` / `横等間隔に整列` / `グリッド吸着 50px (G)` / `適用`（編集モーダル）。

---

## 6. Section 3: コード品質・セキュリティ・リポジトリ衛生監査詳細（Worker 3）

### 6.1 バックエンド API セキュリティ (`functions/api/*`)
1. **[P0] 認証・認可欠如 & 隠し `delete.js`**: `save.js`, `load.js`, `list.js` に加え、ドキュメント未記載の `delete.js` (`DELETE /api/delete`) が無認証公開されている。
2. **[P0] パストラバーサル / `?` 拡張子切捨て / クロスリポジトリ SSRF**: `layouts/${id}.json` を未検証結合しており、RFC 3986 正規化により `id = "../package"` や `../../../OTHER_REPO/contents/secret.json?` でリポジトリ内・他プライベートリポジトリ（Classic PAT 権限範囲内）の JSON 読取・上書き・削除が可能。
   - **修正**: 既存データ互換（8桁 hex + UUIDv4）を保つ正規表現 `/^(?:[0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i` と `encodeURIComponent(id)`、`GH_OWNER`/`GH_REPO` 検証を `functions/api/_shared.js` へ実装。
3. **[P0] データ保存先が `main` 直書き & `.env.example` の `VITE_GITHUB_TOKEN` 誘導**: 本番データリポジトリ分離と Fine-grained PAT (`Contents: Read & Write` のみ) 移行が必須。
4. **[P1] CORS `*`・入力上限・Base64・1MB 超・N+1・エラー漏洩**:
   - `ALLOWED_ORIGINS`（または同一オリジン）検証 + `Vary: Origin` + `load.js` `OPTIONS` 対応。
   - ボディ上限（例: 5MB）・`Content-Type`・スキーマ検証・コミットメッセージ改行/制御文字除去。
   - `unescape`/`escape` 廃止 → `TextEncoder`/`TextDecoder` チャンク処理。`load.js` に Git Blob API フォールバック追加（1MB 超ファイル破損修正）。
   - `list.js` の N+1 / 50 サブリクエスト制限を `_index.json` 方式へ改善（または認証/廃止方針決定）。
   - `Bearer ${env.GH_TOKEN}` + `X-GitHub-Api-Version: 2022-11-28` + `AbortSignal.timeout(10000)` + 409/401/403 適切マッピング + 汎用エラー返却。

### 6.2 クライアント側セキュリティ・ロジックバグ
- **Excel 数式インジェクション & `{}` 集計衝突 (`exporters.js:36-47`, `App.jsx:608`)**: `new Map()` 集計と `/^[=+\-@\t\r]/` 先頭 `'` 無害化。
- **PPTX 16:9 座標はみ出し & 未 `await` (`exporters.js:8-33`, `App.jsx:534`)**: `layout = 'LAYOUT_WIDE'` (または A4 横 `11.69×8.27 in` カスタムレイアウト) に合わせ、`await pptx.writeFile(...)` / `await exportToPPTX(...)` 化。
- **`loadProj` 未検証 (`App.jsx:473-491`) & `ErrorBoundary` 欠如**: スキーマ・`el.src`・`bgImage` 検証と `ErrorBoundary` 追加。
- **`localStorage` 例外漏れ (`167,203,488,505`)**: `safeStorage` ラッパー導入（`QuotaExceededError` 対応）。
- **描画/編集バグ**: `El` ラベル `offsetY` 符号バグ (`App.jsx:142-143`)、`shape` ラベル未描画 (`:146`)、`compressImg` 透過 PNG 黒塗り (`:25`)、`pdf2img` `isEvalSupported: false`・最大辺 1800px・`pdf.destroy()`、全操作 `locked` ガード & `pushH` 統一、`dirty` 初期誤発火修正、設定接続テストの戻り値化 (`:1134`)。

### 6.3 `npm audit` 実測 & ESLint / CI / リポジトリ衛生
- **`npm audit` 実測**: 計 **28 件（Critical 2, High 14, Moderate 11, Low 1）**
  - Critical/High 直接依存: `jspdf@<=4.2.0` (Critical: Local File Inclusion / HTML Injection 等 + `dompurify`), `xlsx@*` (High: Prototype Pollution / ReDoS, 修正版なし), `vite@<=6.4.3` (High), `postcss@<=8.5.22` (High), `eslint` (Moderate), `uuid` (Moderate) + 推移依存 `cross-spawn` (Critical), `rollup`, `minimatch`, `brace-expansion`, `browserslist`, `flatted`, `image-size`, `js-yaml`, `nanoid`, `picomatch`, `source-map-js`。
- **`npm run lint` 実測（失敗: Exit 2）**: `eslint@8.57.1` が `eslint.config.js` の `eslint/config` import（ESLint 9.22+ 専用）を解決できず `ERR_PACKAGE_PATH_NOT_EXPORTED` で即停止。
- **CI / 残骸ファイル**: `.github/workflows/` 不在。`.bak*` 6 ファイル（267 KB）、`build-output.txt`（ローカルパス露出）、Git 追跡中の `public/svg/manifest.json`、未使用 `src/assets/react.svg` & `src/utils/githubStorage.js`、`.gitignore` 漏れ（`*.bak*`, `build-output.txt`, `.claude/*.local.json`, `.wrangler/`）。

---

## 7. Section 4: Phase 2 段階的改修計画（Worktree ファイル非重複設計）

P0/P1 を優先し、Phase 2 は変更ファイルが一切重複しないよう以下のワーカー単位で worktree 分離・順次マージする。

| 担当 | 排他所有ファイル | 主な改修内容（P0/P1） |
|---|---|---|
| **Worker A (Backend & Security)** | `functions/api/_shared.js`(新規), `save.js`, `load.js`, `list.js`, `delete.js`, `public/_headers`(新規) | ID 厳格ホワイトリスト & `encodeURIComponent`、認証導入（承認方針準拠）、CORS 制限、サイズ/スキーマ検証、TextEncoder Base64、1MB超 Blob フォールバック、409/エラーサニタイズ、キャッシュ/セキュリティヘッダ |
| **Worker B (Repo, CI, Config, Assets, Docs)** | `.github/workflows/ci.yml`(新規), `eslint.config.js`, `package.json`, `package-lock.json`, `wrangler.toml`, `.gitignore`, `.dev.vars.example`, `scripts/generate-svg-manifest.js`, `public/svg/*.svg`, docs, 不要ファイル削除 | ESLint v9 系へ更新 & `npm run lint` 復旧、`date-fns`/`uuid` 削除、`ci.yml` 新設（`paths-ignore: ['layouts/**']`）、`.bak*`/`build-output.txt`/`react.svg`/`githubStorage.js`/`.env.example` 整理、`manifest.json` 追跡解除、SVG 最適化（許可時）、ドキュメント同期 |
| **Worker C (Constants, Utils, Build)** | `vite.config.js`, `src/constants/{layout,presets,icons}.js(x)`, `src/utils/{media,manifest,format,validation,presets,storage,exporters}.js` | `pdfjs-dist`/`pptxgenjs`/`xlsx`/`jspdf` 動的 `import()`、jsPDF 未使用チャンク alias 除外、`manualChunks`、SVG プリラスタライズ共有キャッシュ、PPTX A4 座標 & `await`、Excel 数式無害化 & `Map` 集計、PNG 仕様整合、`safeStorage`、`validateProjectData`、`compressImg`/`pdf2img` 修正 |
| **Worker D (Custom Hooks)** | `src/hooks/{useHistory,useToast,useViewportZoom,useElements,useProjectPersistence,useKeyboardShortcuts}.js` | 構造共有履歴 + `useRef` 同期更新、`dirty` 正常化、`saveRef` オートセーブ、`locked` ガード統一、`handleGroupDrag` 修正、`isMobile` (`matchMedia`)、ショートカット拡張、非ブロッキング確認/入力状態 |
| **Worker E (Canvas, UI, Design, A11y)** | `src/components/**`, `src/App.css`, `src/index.css` | Konva 3 Layer 分離 & `selBox` 直接描画、`ElementShape` `memo`/ラベル `offsetY`/`shape`ラベル修正、`lucide-react` で絵文字 41・生記号 14 置換、Drafting Teal デザインシステム適用、AI スロップ 238 件一掃、コントラスト FAIL 11 件 & `:focus-visible` & ARIA 完備、40px ヘッダー・SB 折りたたみ・`768-1023px` ドロワー化、カスタムダイアログ化、`ErrorBoundary`、コピー刷新 |
| **最終統合** | `src/App.jsx` (~150行), `src/main.jsx`, `index.html` | Hook/Component 統合、`ErrorBoundary` ラップ、`user-scalable=no` 削除、`manifest.json` preload、ファビコン/タイトル刷新 |

### 各変更後の検証ゲート
1. `npm.cmd run lint` / `npm.cmd run build`（チャンクサイズ・gzip 実測比較）
2. 内蔵ブラウザによる PC (`1440×900`)・タブレット横 (`1024×768`)・タブレット縦 (`768×1024`)・モバイル (`390×844`) 撮影 ＋ 別ワーカー視点での目視検証（キャンバス欠け・ボタン重なり・コントラスト不足ゼロ確認）
3. 適度にコミットし、`git fetch` でリモート保存コミットとの競合を確認した上で `push` → GitHub Actions 経過確認。

---

## 8. Section 5: Phase 2 着手前の確認事項（承認ポイント）

P0/P1 実装計画を進める前に、以下の **4 点** についてご判断をお願いします：

1. **API 認証と `list.js` / `delete.js` の仕様方針**
   - パストラバーサル・任意ファイルアクセス等の脆弱性修正は無条件で実施します。
   - その上で、① **書き込み・一覧・削除 API に認証トークン/Cloudflare Access ガードを入れて残す** か、② **`CHANGELOG.md` の v2.0 仕様通り `list` / `delete` エンドポイントを廃止して「UUID 知る人のみ閲覧可＋ローカル保存」に絞る** か、どちらにしますか？
   - *※ 本番データの別リポジトリ（`GH_REPO`）分離および Fine-grained PAT 再発行は、Cloudflare Pages 管理画面側での環境変数変更も別途必要になります。*
2. **GitHub Actions CI (`.github/workflows/ci.yml`) の新設**
   - 現在 `.github/workflows/` が存在しないため、push 時に lint / build / audit を走らせる `ci.yml`（アプリからの `layouts/**` 保存コミットで無駄走りしないよう `paths-ignore` 付）を新規作成してよろしいですか？
   - *※ ローカル環境に `gh` CLI が未インストールのため、push 後の Actions 経過確認は GitHub Web ページ（または内蔵ブラウザ/Web確認）で行います。*
3. **`xlsx@0.18.5` の扱い & 534 SVG の一括最適化**
   - `npm audit` で High 脆弱性が報告されている `xlsx@0.18.5` は、まず **動的 `import()` による遅延読込＋数式無害化** に留めますか、それとも代替ライブラリ（`write-excel-file` 等）や軽量 CSV 出力へ置換しますか？
   - また、`public/svg/*.svg`（534件）の不要メタデータ除去と欠落 `viewBox` 50件の補完（SVGO 最適化）を実施してよろしいですか？
4. **ダークテーマ（Stage Console）の実装時期**
   - P0/P1 はまず視認性の高い **ライト製図テーマ（Drafting Paper & Ink: `#0F5E59`）** で完成させ、暗転リハーサル向けのダークテーマ切替は **P2** で追加する進め方でよろしいですか？


---

## 9. Phase 2 改修結果・Before / After 実測比較

Phase 2（Wave 0〜4）にて P0/P1 全項目および主要 P2 項目を実装し、ビルド・静的検査・単体テスト・内蔵ブラウザ実測・別ワーカー視点の独立目視検証をすべて完了した。

### 9.1 Before / After 実測 KPI 比較表

| 指標カテゴリ | 計測項目 | Phase 1 (Before) | Phase 2 (After) | 改善効果 / 備考 |
|---|---|---:|---:|---|
| **ビルド** | `npm.cmd run build` 所要時間 | 8,472 ms (Vite 6.80s) | **7,854 ms (Vite 6.69s)** | 500 kB 超チャンク警告 **0 件**（Before: 1 件） |
| **初期 JS (合計)** | 初回ロード JS チャンク合計 | 1,976,997 B / **gz 625,007 B** | **560,591 B / gz 173,100 B** | **-71.6% raw / -72.3% gzip**（`index`+`react`+`konva`+`lucide`） |
| **エントリー JS** | `index-*.js` 単体 | 1,976,997 B / gz 625,007 B | **106,188 B / gz 33,683 B** | **-94.6% gzip**（`pdfjs`/`pptxgenjs`/`jspdf` は動的 `import()`、Excel はゼロ依存化） |
| **未使用 jsPDF 推移** | `html2canvas` + `canvg` + `dompurify` | 374,787 B / gz 108,219 B | **33 B (`emptyStub`) / gz 53 B** | **-99.95%**（Vite `resolve.alias` で除外） |
| **CSS バンドル** | `index-*.css` | 36,242 B / gz 7,311 B | **38,728 B / gz 7,020 B** | **-4.0% gzip**（ライト製図＋ダーク切替トークン込み） |
| **`dist/` 総容量** | 全アセット込み | 543 ファイル / 8,611,861 B | **548 ファイル / 6,189,374 B** | **-28.1% (-2,422,487 B)** |
| **534 種 SVG** | `public/svg/**` 総量 / `viewBox` 欠落 | 5,130,112 B / 欠落 50 件 | **3,277,241 B / 欠落 0 件** | **-36.12%**（幾何タグ数 534/534 完全一致検証済） |
| **範囲選択レイテンシ** | 166要素 30-step (`onStageMove`) | 468 ms (`max 16 ms`) | **330 ms (`max 12 ms`)** | **-29.5%**（Konva `overlayLayer` 直接更新で選択中 React commit 0 回） |
| **履歴 Undo / Redo** | 166要素 5往復平均 (`webview_browser`) | Undo 191.8 ms / Redo 155.8 ms | **Undo 170.2 ms / Redo 140.8 ms** | **-11.3% / -9.6%**（`structuredClone` 廃止・構造共有化） |
| **SVG パレット二重生成** | モバイル `390×844` `照明` 展開時 `<img>` | 348 枚 (DOM 1,382) | **174 枚 (DOM 784)** | **-50.0%**（PC `.sb` とモバイル排他マウント） |
| **検索 UX** | `"マイク"` 検索時 | フォルダ閉じたまま (0 枚表示) | **一致フォルダ (`音響`17, `音響結線図`5) 自動展開** | `useDeferredValue` 適用 |
| **画面占有率 (Tablet 縦)** | `768×1024` ステージ面積比率 | **14.97%** (`408×288.59 px`) | **45.62%** (`712.20×503.75 px`) | **3.05 倍 (+30.65 pt)**（ドロワー既定閉・ステータスバー外出し） |
| **画面占有率 (Tablet 横)** | `1024×768` ステージ面積比率 | 39.65% (`664×469.66 px`) | **47.62%** (`727.66×514.69 px`) | **+7.97 pt**（右サイドバー廃止統合） |
| **モバイル UI 重なり** | `390×844` 全要素干渉チェック | 選択バー・D-pad がキャンバス/ID に重なり | **全ペア重なり 0** | D-pad `44×44px` + `onClick` 対応 |
| **Impeccable AI スロップ** | 決定論的パターン検出合計 | **238 件** | **0 件** | 紫配色・blur・グロー影・角丸≥10px・絵文字・生記号・`transition:all`・`!important`・`.bak` 等すべて 0 |
| **WCAG 2.1 AA** | コントラスト FAIL / `aria-*` / `:focus-visible` / `<11px` | FAIL 11 / `aria` 0 / `focus-visible` 0 / `<12px` 39 | **FAIL 0 / `aria` 178 / `role` 14 / `focus-visible` 1 / `<11px` 0** | `user-scalable=no` 削除、`prefers-reduced-motion`・`tabular-nums` (14) 導入 |
| **ESLint (`npm run lint`)** | 静的解析結果 | Exit 2 (ESLint 8 非互換クラッシュ) | **Exit 0（0 errors, 0 warnings）** | ESLint v9.39.5 構成整合 + CI 新設 |
| **脆弱性 (`npm audit`)** | 既知脆弱性合計 | **28 件** (Critical 2, High 14, Mod 11, Low 1) | **15 件** (Critical 1, High 9, Mod 4, Low 1) | `xlsx`/`uuid`/`date-fns` 削除 & `jspdf@4.2.1` 更新（残存は Vite 5 / ESLint / pptxgenjs の開発・推移依存のみ） |
| **独立 UI 目視レビュー** | 別ワーカー (`Independent Visual UI Reviewer 3`) | — | **PASS**（全 3 画面幅・全 5 基準） | キャンバス欠け・ボタン重なり・ラベル折り返し/被り・コントラスト・スロップすべて合格 |

### 9.2 Phase 2 で実施した主な設計・セキュリティ改善
- **Backend API (`functions/api/{_shared,save,load,list,delete}.js`, `public/_headers`)**:
  - 厳格な ID ホワイトリスト（8桁 hex / UUIDv4）＋ `encodeURIComponent` によるパストラバーサル/`?`切捨て SSRF 修正（単体テスト 10/10 pass）。
  - `env.API_AUTH_TOKEN` 設定時の定数時間認証ガード（`Bearer` / `X-API-Key`）、CORS オリジン制限（`ALLOWED_ORIGINS` + `Vary: Origin`）、5MB 上限＆JSON スキーマ検証、Git コミットメッセージ制御文字サニタイズ、`TextEncoder` チャンク Base64、1MB 超ファイルの Git Blob API フォールバック、`?check=1` 単一プローブ、409/502 エラーサニタイズ、CSP・セキュリティヘッダ導入。
- **軽量化・不具合修正 (`src/constants/*`, `src/utils/*`, `src/hooks/*`, `src/components/**`)**:
  - `xlsx` 依存を廃止しゼロ依存の `src/utils/xlsxWriter.js`（数式インジェクション `'` 無害化・CRC32 ZIP・UTF-8 日本語シート対応）へ置換。
  - Konva 4 レイヤー分離（`staticLayer` / `itemsLayer` / `labelsLayer` / `overlayLayer`）、SVG 共有プリラスタライズキャッシュ (`imageCache.js`)、`ElementLabel` 最前面化＆`wrap="none"`、`2管編成オーケストラ` のコントラバス弧調整、`dirty` 誤発火修正、全操作への `locked` ガード・履歴記録統一、透過 PNG 出力実装、PPTX A4 横座標＆`await` 修正。

### 9.3 Cloudflare Pages 管理画面側で推奨される手動運用作業
コード側の改修とは別に、本番環境（Cloudflare Pages）では以下の運用変更を推奨します：
1. **データ保存先リポジトリの分離**: 環境変数 `GH_REPO` をアプリ本体リポジトリとは別のプライベートデータ専用リポジトリ（例: `orchestra-layout-storage`）へ切り替える（アプリ保存コミットによる本番ビルドの連続発火とソース改ざんリスクを遮断）。
2. **PAT の最小権限化**: 既存の Classic PAT（`repo` 全権限）を失効させ、上記データ専用リポジトリの `Contents: Read and write` のみに限定した期限付き **Fine-grained PAT** を `GH_TOKEN` へ再設定する。
3. **API 認証・CORS 環境変数の設定**: Cloudflare Pages の環境変数に任意の強固な `API_AUTH_TOKEN`（設定画面の「API認証トークン」欄からセッション内入力可能）および必要に応じ `ALLOWED_ORIGINS` を設定する。

---

## 10. Phase 3 改修結果（保存/共有刷新・プリセット/縮尺・製図CAD機能拡張）

Phase 3（Wave A〜C + UI修正）にて、GitHub 依存なしの保存・共有経路、全 7 プリセットの物理解像（`mm` ベース）と向き・間隔の全面再設計、ズーム非依存エクスポート解像度、舞台方向ガイド・縮尺バー・Z順・色/文字サイズ・D&D・パン・プリセット入替/追加ダイアログを実装し、全検証ゲートを完了した。

### 10.1 主な実装内容（Wave A〜C）
- **保存・共有の4経路化 (`caac554`, `48c27fd`)**:
  - **Cloudflare KV (`LAYOUTS_KV`) + GitHub フォールバック (`functions/api/*`)**: メタデータのみを使う 1 コール `list`、`SHARE_TTL_SECONDS` による有効期限設定、`?check=1` でのバックエンド種別 (`kv` / `github`) 返却、ローカルオフライン時の不要な `POST /api/save` 自動抑止。
  - **IndexedDB 端末保存 (`olm-db`)**: `src/utils/storage.js` を大容量対応の IndexedDB へ刷新（既存 `localStorage` データ自動移行付き）。
  - **URL ハッシュ共有 (`src/utils/urlShare.js`)**: `CompressionStream('deflate-raw')` + 短縮ソース辞書による `#d=...` 圧縮URL発行・読込、および 2MB 超デコード展開（zip-bomb）の中断ガード・アボート処理修正。
  - **図面ファイル入出力 (`src/utils/projectFile.js`)**: 下絵・縮尺込みの `.olm.json` 書出し、ファイル選択、`StageCanvas` へのドラッグ&ドロップ読込。
- **物理 `mm` 縮尺と全 7 プリセット再設計 (`314088c`)**:
  - `scripts/generate-svg-manifest.js` により 534 SVG の物理寸法を `[name, wMm, hMm]` で出力。`STAGE_SCALES`（`1:50` / `1:75` / `1:100`）と `computeAssetPixelSize` を導入し、統一 `80px` によるサイズ逆転（椅子＞ピアノ等）を解消、`MAX_RASTER_EDGE = 400` へ引き上げ。
  - `src/utils/presetBuilder.js` の全 7 プリセットを全面再設計（180度逆向きだった椅子/譜面台・`addPlayer` の横ズレ譜面台・中央ズレ・弦1プルト2人1譜面台・ビッグバンドの `譜面台ビッグバンド` と下手リズム隊配置を是正、各プリセット推奨縮尺 `recommendedScale` を連動）。
- **製図 CAD UI・操作拡張 (`31502cc`, `9f279de`)**:
  - `exporters.js`: PDF/PNG/JPEG 出力の `pixelRatio` をステージズーム倍率で正規化し、表示拡大率に依存しない A4 横 2x 品質へ統一。
  - `SelectionBar.jsx` / `useElements.js`: 色・ラベル色変更、文字サイズ `- / +`、最前面/最背面移動、8方向整列・等間隔配置、`addElements` の `{ replace }` 履歴保持を追加。
  - `AssetBrowser.jsx` / `StageCanvas.jsx` / `GridLayer.jsx` / `StatusBar.jsx`: クイックツール 5 種（文字/矩形/円/矢印/直線）、パレット D&D 配置、`Space + ドラッグ` / 中ボタンパン、舞台方向ガイド（`舞台奥 (BACK)` / `▼ 客席 / 舞台前 (FRONT)` / `下手 (L)` / `上手 (R)`）と左下部縮尺バー、縮尺セレクターを追加。
  - `App.css` / `useProjectPersistence.js`: `html.theme-switching` によるアトミックなテーマ切替（`設定` モーダル内の `.toggle-row` 白背景フラッシュをゼロ化）、ダーク時 `--ink-2: #E4E4E7` 改善、`.preset-desc` 折り返し、デスクトップ幅 (`>=1200px`) での UUID フル表示を実施。

### 10.2 Phase 3 検証実測サマリー

| 検証項目 | コマンド / 手段 | 結果・実測値 |
|---|---|---|
| **ESLint (`npm.cmd run lint`)** | ESLint v9.39.5 | **Exit 0（0 errors, 0 warnings）** |
| **本番ビルド (`npm.cmd run build`)** | Vite 5.4.21 | **Exit 0（6.57s / 534 SVG / >500 kB 警告 0 件）** (`index-C68l8U5N.js` `126.62 kB` / `gzip 42.11 kB`, `index-BbS6c-Jb.css` `41.69 kB` / `gzip 7.43 kB`, `react-vendor` `129.75 kB`, `konva-vendor` `296.76 kB`, `lucide-vendor` `33.06 kB`) |
| **API (KV + GitHub フォールバック)** | `verify_phase3.mjs`（モック KV / fetch） | **PASS**（KV `get()` 0回リスト、`SHARE_TTL_SECONDS=3600` TTL確認、`?check=1` `{ ok: true, backend: 'kv' }`、`API_AUTH_TOKEN` 401制御、503未設定応答、GitHub API 切替確認） |
| **全 7 プリセット幾何検証** | `verify_phase3.mjs`（対 `A4_W=1189, A4_H=841`） | **全 7 種 PASS**（`quartet`:8 / `chamber`:10 / `brass`:10 / `jazz`:7 / `orchestra`:87 / `bigband`:30 / `choir`:26、全種 **`oob=0` / `chairOverlaps=0` / `standChairOverlap=0` / `wrongDir=0`**、`choir` 中央対称 `594.5`） |
| **圧縮 URL・`.olm.json`・Excel/検証** | `verify_phase3.mjs` | **PASS**（87 要素 `2管編成オーケストラ` で **`#d=` 長 1,775 文字**、zip-bomb 拒否、`.olm.json` 25MB/JSON検証、`xlsxWriter` 数式エスケープ、保存済み `layouts/` 10 件合格） |
| **AI スロップ・A11y 静的検査** | `verify_phase3.mjs` | **AI スロップ 0 件**（紫配色/gradient/blur/強シャドウ/角丸≥10px/絵文字/生記号/`transition:all`/`!important`/`outline:none`/`<11px`/native dialog/bak すべて 0。`aria-*` 215、`role` 15、`tabular-nums` 15） |
| **ブラウザ機能・レスポンシブ監査** | `Auditor 1` (`http://127.0.0.1:4173`) | **7/7 項目 PASS**（コンソールエラー 0、未接続時 `POST /api/save` 0 回、プリセット入替/追加ダイアログ＋Undo、`矢印`/`直線`＋選択バー、縮尺切替、`#d=` 441 文字URLの別タブオフライン復元、`1024×768`/`768×1024`/`390×844` モバイル 5 ボタン折れなし。証拠: `final_step_53.png`） |
| **独立ビジュアル UI レビュー** | `Reviewer 2` (`http://127.0.0.1:4173`) | **全項目 PASS**（全プリセット向き・`mm` 比率・1プルト2人・下手リズム隊・舞台方向ガイド・縮尺バー・ダーク切替即時コントラスト・UUID 非省略表示を確認。証拠: `final_step_34.png` / 再検証 `final_step_77.png`） |

> [!NOTE]
> `2管編成オーケストラ` の弦楽 1 プルト2人配置 (`pairOffset = chair.w * 0.68`) では、内弦弧の隣接プルトとの椅子間距離 (`minInterChair = 40.9 px`、椅子幅 `30.8 px`) を保つため、縦方向に近い端プルトで下側椅子の白背景ラベルが上側椅子の縁に近接するトレードオフを残している（椅子重なり `0`・全ラベル可読であることを目視確認済）。

### 10.3 Phase 3 コミット履歴
- `caac554`: Cloudflare KV / IndexedDB / `#d=` 圧縮 URL 共有 / `.olm.json` / 自動保存抑止
- `314088c`: `manifest.json` 物理 `mm` 寸法、縮尺定数、全 7 プリセット再設計
- `31502cc`: ズーム非依存出力 DPI、Z順・色・文字サイズ、舞台方向ガイド、D&D、パン、`ShareModal` 統合
- `48c27fd`: `urlShare.js` 解凍サイズ超過アボート時の未処理 Rejection 修正
- `9f279de`: ダークモード切替のアトミック化、`--ink-2` コントラスト、プリセット説明折り返し、UUID 全文表示

