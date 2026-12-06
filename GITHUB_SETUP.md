# GitHub連携セットアップガイド

Orchestra Layout MasterのプロジェクトデータをGitHubリポジトリに保存・一覧取得・削除し、共有リンクから開けるようにするための **Cloudflare Pages Functions** 設定手順です。

> [!IMPORTANT]
> トークンはフロントエンド（`VITE_*`）には置かず、Cloudflare Pages Functions のサーバー側環境変数（`GH_TOKEN`, `GH_OWNER`, `GH_REPO`）として安全に管理します。

## 📋 必要なもの

1. GitHubアカウント
2. プロジェクトデータを保存するための**専用GitHubリポジトリ**（**Privateリポジトリ推奨**）
3. GitHub **Fine-grained Personal Access Token**（対象を上記専用リポジトリのみに限定、`Contents: Read and write`）

## 🔧 セットアップ手順

### 1. データ保存用GitHubリポジトリの作成

1. GitHubでデータ保存専用の新しいリポジトリを作成（例: `orchestra-layout-storage`）
2. セキュリティのため **Private** を推奨（Cloudflare Pages Functions がサーバー側からアクセスするため、リポジトリが Private でもアプリの共有リンクから読込可能です）
3. リポジトリのオーナー名（ユーザー名または組織名）をメモ

### 2. Fine-grained Personal Access Tokenの作成

1. [GitHub Settings > Developer settings > Personal access tokens > Fine-grained tokens](https://github.com/settings/tokens?type=beta) にアクセス
2. **Generate new token** をクリック
3. 以下の設定を行う：
   - **Token name**: `orchestra-layout-master-storage`（任意の名前）
   - **Expiration**: 運用ポリシーに合わせた有効期限を設定
   - **Resource owner**: 保存先リポジトリのオーナー
   - **Repository access**: **Only select repositories** を選択し、手順1で作成した専用リポジトリ（例: `orchestra-layout-storage`）のみを選択
   - **Permissions > Repository permissions**:
     - **Contents**: **Read and write**
4. **Generate token** をクリック
5. 生成されたトークン（`github_pat_...`）を**安全に保管**（このページを離れると二度と表示されません）

> [!NOTE]
> Classic PAT（`repo` スコープ）ではなく Fine-grained PAT を使うことで、万が一の漏洩時も影響範囲を保存専用リポジトリの `Contents` のみに限定できます。

### 3. 環境変数の設定

#### ローカル開発の場合（`.dev.vars`）

1. `.dev.vars.example` を `.dev.vars` にコピー：

```bash
cp .dev.vars.example .dev.vars
```

2. プロジェクトルートの `.dev.vars` に以下を設定：

```ini
GH_TOKEN=github_pat_your_token_here
GH_OWNER=your_username_or_org
GH_REPO=orchestra-layout-storage

# 任意: APIアクセス保護トークン
# API_AUTH_TOKEN=your_random_secret_token_here

# 任意: 読込APIにも認証を要求する場合
# API_REQUIRE_AUTH_ON_LOAD=false

# 任意: CORSで許可するオリジン（カンマ区切り）
# ALLOWED_ORIGINS=http://localhost:5173
```

#### Cloudflare Pagesの場合

1. Cloudflare Pagesのプロジェクト設定を開く
2. **Settings > Environment variables** に移動
3. 以下の環境変数を追加（**Production**と**Preview**両方、機密値は **Encrypt / Secret** を推奨）：

| 変数名 | 必須 | 値・説明 |
|--------|------|----------|
| `GH_TOKEN` | 必須 | 手順2で作成した Fine-grained Personal Access Token |
| `GH_OWNER` | 必須 | GitHubユーザー名または組織名 |
| `GH_REPO` | 必須 | データ保存用の専用リポジトリ名 |
| `API_AUTH_TOKEN` | 任意 | 保存/削除/一覧/読込APIを保護するための共有シークレット |
| `API_REQUIRE_AUTH_ON_LOAD` | 任意 | `true` にすると `load` APIにも `API_AUTH_TOKEN` を要求 |
| `ALLOWED_ORIGINS` | 任意 | 許可するオリジンのカンマ区切りリスト（例: `https://your-site.pages.dev`） |

4. 変更を保存し、再デプロイ

## 🔌 API エンドポイント概要（Cloudflare Pages Functions）

| エンドポイント | メソッド | 機能 |
|----------------|----------|------|
| `/api/save` | `POST` | プロジェクトJSONを作成・更新 (`layouts/<id>.json`) |
| `/api/load?id=<id>` | `GET` | 指定IDのプロジェクトJSONを取得 |
| `/api/list` | `GET` | 保存済みプロジェクト一覧とメタデータを取得 |
| `/api/delete?id=<id>` | `DELETE` | 指定IDのプロジェクトJSONをGitHubリポジトリから削除 |

## ✅ 動作確認

1. アプリケーションを開く（本番環境または `wrangler pages dev`）
2. プロジェクトを保存（クラウド保存）し、一覧 (`/api/list`) に表示されることを確認
3. 共有リンクを開いて読込 (`/api/load`) が動作すること、不要プロジェクトの削除 (`/api/delete`) が動作することを確認

## 🔒 セキュリティ

- `GH_TOKEN` や `API_AUTH_TOKEN` は**絶対にリポジトリへコミットしない**でください
- `.dev.vars` や `.env` / `.env.*` は `.gitignore` に含まれており、Git管理対象外です
- Fine-grained PAT は必ず **Only select repositories** でデータ保存用専用リポジトリのみに限定してください
- `ALLOWED_ORIGINS` を設定してクロスオリジンアクセスを制限することを推奨します

## 🐛 トラブルシューティング

### クラウド保存・一覧取得で設定エラー (`Config missing`) が返る

- Cloudflare Pages の **Settings > Environment variables** に `GH_TOKEN`, `GH_OWNER`, `GH_REPO` が設定されているか確認
- 環境変数を追加・更新したあと、再デプロイを行ったか確認
- ローカル開発では `.dev.vars` がプロジェクトルートに存在するか確認

### 保存・削除エラーが発生する

- Fine-grained PAT の対象リポジトリに保存先リポジトリが含まれているか確認
- Fine-grained PAT の **Repository permissions > Contents** が **Read and write** になっているか確認
- トークンが有効期限切れでないか確認

### 共有リンクが開けない

- `GH_OWNER` / `GH_REPO` のスペルミスがないか確認
- `API_REQUIRE_AUTH_ON_LOAD=true` を有効にしている場合、共有リンク側に認証ヘッダー/トークンが必要になるため、公開共有する場合は設定を確認してください
