# 🎼 Orchestra Layout Master

**舞台・ライブ配置図を作成するWebアプリケーション**

[![React](https://img.shields.io/badge/React-18.2-blue.svg)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.1-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-cyan.svg)](https://tailwindcss.com/)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-orange.svg)](https://pages.cloudflare.com/)

## ✨ 特徴

- 🎨 **534種類のSVGアセット**: 楽器、照明、音響、舞台機材など
- 🖱️ **ドラッグ&ドロップ配置**: 直感的な操作で自由にレイアウト
- 📄 **PDF/画像の下絵読込**: 舞台図面を背景として活用
- 🎭 **プリセット配置**: 弦楽四重奏、オーケストラ、ビッグバンドの自動配置
- 📤 **多彩な出力形式**: PowerPoint, PDF, JPEG, Excel (備品リスト)
- ☁️ **クラウド保存・共有**: プロジェクトをオンラインで管理
- 📱 **レスポンシブ対応**: PC、タブレット、スマートフォンで動作

## 🚀 セットアップ

### 必要なもの

- Node.js 18以上
- npm または yarn
- GitHub Personal Access Token（保存機能を使う場合）

### インストール

```bash
# リポジトリをクローン
git clone https://github.com/your-username/Orchestra-Layout-Master.git
cd Orchestra-Layout-Master

# 依存関係をインストール
npm install
```

### 環境変数の設定

1. `.dev.vars.example` を `.dev.vars` にコピー:

```bash
cp .dev.vars.example .dev.vars
```

2. `.dev.vars` を編集して実際の値を設定:

```bash
# GitHub Personal Access Token (repo権限が必要)
GH_TOKEN=ghp_your_actual_token_here

# GitHubユーザー名
GH_OWNER=your-github-username

# データ保存用リポジトリ名
GH_REPO=orchestra-layout-storage
```

### 開発サーバーの起動

```bash
npm run dev
```

ブラウザで `http://localhost:5173` を開きます。

### ビルド

```bash
npm run build
```

ビルド結果は `dist/` ディレクトリに生成されます。

## 📦 デプロイ (Cloudflare Pages)

### 1. Cloudflare Pagesプロジェクトを作成

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) にログイン
2. "Pages" → "Create a project" をクリック
3. GitHubリポジトリを接続

### 2. ビルド設定

Cloudflare Pagesダッシュボードで以下を設定:

- **Framework preset**: None (または Vite)
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Root directory**: `/` (デフォルト)
- **Environment variables**: 以下で設定（Production & Previewの両方）

### 3. 環境変数を設定

Cloudflare Pagesダッシュボードで以下の環境変数を設定:

| 変数名 | 値 | 説明 |
|--------|-----|------|
| `GH_TOKEN` | `ghp_xxxxx` | GitHub Personal Access Token |
| `GH_OWNER` | `your-username` | GitHubユーザー名 |
| `GH_REPO` | `orchestra-layout-storage` | データ保存用リポジトリ名 |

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

### プリセット配置

- **弦楽四重奏**: 4人の奏者を扇形に自動配置
- **オーケストラ (2管編成)**: 弦楽器、木管、金管、打楽器、指揮者を標準配置
- **ビッグバンド**: サックス、トロンボーン、トランペット、リズム隊を配置

### エクスポート

- **PowerPoint (.pptx)**: 各要素を個別のシェイプとして出力
- **PDF**: 高画質レンダリング（2倍解像度）
- **JPEG**: 画像ファイルとして出力
- **Excel (.xlsx)**: 備品リスト（品目と数量）を出力

## 🛠️ 技術スタック

### フロントエンド

- **React 18**: UIライブラリ
- **Vite 5**: 高速ビルドツール
- **Konva.js**: Canvas描画フレームワーク
- **Tailwind CSS**: ユーティリティファーストCSS
- **Lucide React**: アイコンライブラリ

### バックエンド

- **Cloudflare Pages Functions**: サーバーレスAPI
- **GitHub API**: データストレージ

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
│   └── svg/                    # SVGアセット (534ファイル)
│       ├── 照明/
│       ├── 楽器/
│       ├── 音響/
│       └── ...
├── src/
│   ├── App.jsx                 # メインアプリケーション
│   ├── main.jsx                # エントリーポイント
│   └── index.css               # グローバルスタイル
├── functions/
│   └── api/
│       ├── save.js             # 保存API
│       ├── load.js             # 読込API
│       └── list.js             # プロジェクト一覧API
├── scripts/
│   └── generate-svg-manifest.js # SVG manifest生成
├── layouts/                    # 保存されたプロジェクト (JSON)
├── package.json
├── vite.config.js
├── tailwind.config.js
└── wrangler.toml               # Cloudflare設定
```

## 🎨 パフォーマンス最適化

- **SVG遅延読込**: manifest.jsonベースで初期読込を高速化
- **グリッド最適化**: Canvas APIで一度だけ描画
- **メモ化**: React.memoで不要な再レンダリングを防止
- **履歴管理**: structuredCloneで軽量化、上限30ステップ

## 🔒 セキュリティ

- **環境変数**: GitHub Tokenなどの機密情報は環境変数で管理
- **gitignore**: `.dev.vars`, `.env` は自動的に除外
- **CORS**: Cloudflare Pagesで自動設定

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

### プレビュー (ビルド後)

```bash
npm run preview
```

## 📞 サポート

問題が発生した場合は、[GitHubのIssues](https://github.com/your-username/Orchestra-Layout-Master/issues)で報告してください。

---

Made with ❤️ using React, Vite, and Cloudflare Pages
