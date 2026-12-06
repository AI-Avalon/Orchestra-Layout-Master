# 🎼 Orchestra Layout Master

**舞台・ライブ配置図を作成するWebアプリケーション**

[![React](https://img.shields.io/badge/React-18.2-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.1-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-cyan.svg)](https://tailwindcss.com/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-orange.svg)](https://pages.cloudflare.com/)

## ✨ 特徴

- 🎨 **534種類のSVGアセット**: 楽器、照明、音響、舞台機材など（全ファイル `viewBox` 対応・最適化済み）
- 🖱️ **ドラッグ&ドロップ配置**: 直感的な操作で自由にレイアウト
- 📄 **PDF/画像の下絵読込**: 舞台図面を背景として活用
- 🎭 **7種類のプリセット配置**: 小編成（弦楽四重奏、木管五重奏、金管五重奏、ジャズコンボ）〜大編成（オーケストラ(2管)、ビッグバンド、合唱(4部混声)）の自動配置
- 📤 **多彩な出力形式**: PowerPoint (.pptx), PDF, JPEG, PNG（背景透過）, Excel (.xlsx 備品リスト)
- ☁️ **クラウド保存・共有・削除**: Cloudflare Pages Functions + GitHub API でプロジェクトをオンライン管理
- 📱 **レスポンシブ対応**: PC、タブレット、スマートフォンで動作

## 🚀 セットアップ

### 必要なもの

- Node.js 18以上（CI推奨: Node.js 22）
- npm または yarn
- GitHub Fine-grained Personal Access Token（保存・共有機能を使う場合）

### インストール

```bash
# リポジトリをクローン
git clone https://github.com/AI-Avalon/Orchestra-Layout-Master.git
cd Orchestra-Layout-Master

# 依存関係をインストール
npm install
```

### 環境変数の設定

保存・読込・一覧・削除APIは Cloudflare Pages Functions (`functions/api/*`) 経由で動作するため、トークンがクライアントバンドルに埋め込まれることはありません。

1. `.dev.vars.example` を `.dev.vars` にコピー:

```bash
cp .dev.vars.example .dev.vars
```

2. `.dev.vars` を編集して実際の値を設定:

```ini
# GitHub Fine-grained Personal Access Token
# (保存用専用リポジトリのみ選択 / Contents: Read and write)
GH_TOKEN=github_pat_your_actual_token_here

# GitHubユーザー名または組織名
GH_OWNER=your-github-username

# データ保存用リポジトリ名（専用のPrivateリポジトリ推奨）
GH_REPO=orchestra-layout-storage

# 任意: API保護用の共有トークン
# API_AUTH_TOKEN=your_random_secret_token_here

# 任意: CORSで許可するオリジン（カンマ区切り）
# ALLOWED_ORIGINS=http://localhost:5173,https://your-site.pages.dev
```

### 開発サーバーの起動

```bash
npm run dev
```

ブラウザで `http://localhost:5173` を開きます。Cloudflare Pages Functions を含めてローカルで検証する場合は `wrangler pages dev` を利用してください。

### ビルド

```bash
npm run build
```

ビルド結果は `dist/` ディレクトリに生成されます（ビルド時に `scripts/generate-svg-manifest.js` が自動実行されます）。

## 📦 デプロイ (Cloudflare Pages)

### 1. Cloudflare Pagesプロジェクトを作成

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) にログイン
2. "Pages" → "Create a project" をクリック
3. GitHubリポジトリ (`AI-Avalon/Orchestra-Layout-Master`) を接続

### 2. ビルド設定

Cloudflare Pagesダッシュボードで以下を設定:

- **Framework preset**: None (または Vite)
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Root directory**: `/` (デフォルト)
- **Environment variables**: 以下で設定（Production & Previewの両方）

### 3. 環境変数を設定

Cloudflare Pagesダッシュボード（**Settings > Environment variables**）で以下の環境変数を設定（`GH_TOKEN` / `API_AUTH_TOKEN` は Secret として登録推奨）:

| 変数名 | 必須 | 値・説明 |
|--------|------|----------|
| `GH_TOKEN` | 必須 | Fine-grained PAT（対象: 専用保存リポジトリのみ、権限: `Contents: Read and write`） |
| `GH_OWNER` | 必須 | GitHubユーザー名または組織名 |
| `GH_REPO` | 必須 | データ保存用リポジトリ名（専用Privateリポジトリ推奨） |
| `API_AUTH_TOKEN` | 任意 | APIアクセス保護用の共有トークン |
| `ALLOWED_ORIGINS` | 任意 | CORS許可オリジンのカンマ区切りリスト（例: `https://example.pages.dev`） |

### 4. デプロイ

設定が完了したら、自動的にビルド＆デプロイが開始されます。

## 🎯 使い方

### 基本操作

1. **アイテム追加**: 左サイドバーから楽器や機材のSVGをクリック
2. **移動**: アイテムをドラッグして配置
3. **編集**: アイテムをダブルクリックしてラベルやテキストを編集
4. **選択**: クリックで単一選択、ドラッグで範囲選択
5. **削除**: 選択後、`Delete`キーまたは削除ボタン

### キーボードショートカット

- `Ctrl + C`: コピー
- `Ctrl + V`: ペースト
- `Ctrl + Z`: 元に戻す
- `Ctrl + Y`: やり直し
- `Ctrl + S`: 保存
- `Delete` / `Backspace`: 削除
- `矢印キー`: 選択中のアイテムを移動 (Shiftで10px単位)

### プリセット配置（全7種）

**小編成**
- **弦楽四重奏**: Vn1, Vn2, Va, Vc（4名）
- **木管五重奏**: Fl, Ob, Cl, Hr, Fg（5名）
- **金管五重奏**: Tp×2, Hr, Tb, Tuba（5名）
- **ジャズコンボ**: Tp, Sax, Pf, Ba, Dr（5名）

**大編成**
- **オーケストラ(2管)**: 弦・木管・金管・打楽器（約50名）
- **ビッグバンド**: Sax, Tp, Tb, リズム（約15名）
- **合唱(4部混声)**: S, A, T, B + Pf（約30名）

### エクスポート

- **PowerPoint (.pptx)**: 各要素を個別のシェイプとして出力
- **PDF**: 高画質レンダリング（2倍解像度）
- **JPEG**: 画像ファイルとして出力
- **PNG（透過）**: 背景透過PNGとして出力
- **Excel (.xlsx)**: 備品リスト（品目と数量）を出力

## 🛠️ 技術スタック

### フロントエンド

- **React 18**: UIライブラリ
- **Vite 5**: 高速ビルドツール
- **Konva.js / react-konva**: Canvas描画フレームワーク
- **Tailwind CSS**: ユーティリティファーストCSS
- **Lucide React**: アイコンライブラリ

### バックエンド

- **Cloudflare Pages Functions**: サーバーレスAPI (`save.js`, `load.js`, `list.js`, `delete.js`)
- **GitHub Contents API**: プロジェクトJSONの永続化ストレージ

### 主要ライブラリ

- **jsPDF**: PDF生成
- **PptxGenJS**: PowerPoint生成
- **XLSX**: Excel操作
- **pdfjs-dist**: PDF読込・レンダリング
- **uuid**: ユニークID生成

## 📂 プロジェクト構造

```
Orchestra-Layout-Master/
├── public/
│   ├── _headers                # Cloudflare Pages セキュリティヘッダー
│   └── svg/                    # 最適化済みSVGアセット (534ファイル)
│       ├── 照明/
│       ├── 楽器/
│       ├── 音響/
│       └── ...                 # manifest.json はビルド時に自動生成
├── src/
│   ├── App.jsx                 # メインアプリケーション
│   ├── App.css                 # アプリケーションスタイル
│   ├── main.jsx                # エントリーポイント
│   ├── index.css               # グローバルスタイル
│   └── utils/
│       └── exporters.js        # PPTX / Excel / PDF / JPEG / PNG 出力
├── functions/
│   └── api/
│       ├── save.js             # 保存API (POST)
│       ├── load.js             # 読込API (GET)
│       ├── list.js             # プロジェクト一覧API (GET)
│       └── delete.js           # 削除API (DELETE)
├── scripts/
│   ├── generate-svg-manifest.js # SVG manifest生成
│   └── optimize-svgs.js         # SVG最適化・ジオメトリ検証
├── layouts/                    # サンプル保存プロジェクト (JSON)
├── package.json
├── eslint.config.js
├── vite.config.js
├── tailwind.config.js
└── wrangler.toml               # Cloudflare Pages 設定
```

## 🎨 パフォーマンス最適化

- **SVG最適化**: `npm run optimize:svg` によるエディタメタデータ除去＆`viewBox`自動補完
- **SVG遅延読込**: ビルド時生成の minified `manifest.json` ベースで初期読込を高速化
- **グリッド最適化**: Canvas APIで一度だけ描画
- **メモ化**: React.memoで不要な再レンダリングを防止
- **履歴管理**: structuredCloneで軽量化、上限30ステップ

## 🔒 セキュリティ

- **サーバーサイド認証**: GitHub Token (`GH_TOKEN`) は Cloudflare Pages Functions 側でのみ使用し、フロントエンドへ露出しません
- **最小権限**: Fine-grained PAT をデータ保存専用の Private リポジトリのみに限定（`Contents: Read and write`）
- **API保護 & CORS**: 任意の `API_AUTH_TOKEN` および `ALLOWED_ORIGINS` によるアクセス制御に対応
- **gitignore**: `.dev.vars`, `.env`, `.env.*` は自動的に除外

## 🤝 コントリビューション

プルリクエストを歓迎します！大きな変更の場合は、まずissueで議論してください。

## 📄 ライセンス

MIT License

## 👨‍💻 開発

### 開発モードで起動

```bash
npm run dev
```

### リントチェック

```bash
npm run lint
```

### SVGアセットの最適化

```bash
npm run optimize:svg
```

### プレビュー (ビルド後)

```bash
npm run preview
```

## 📞 サポート

問題が発生した場合は、[GitHubのIssues](https://github.com/AI-Avalon/Orchestra-Layout-Master/issues)で報告してください。

---

Made with ❤️ using React, Vite, and Cloudflare Pages
