# GitHub連携セットアップガイド

Orchestra Layout MasterのプロジェクトをGitHubリポジトリに保存し、誰でも共有リンクから開けるようにする設定方法です。

## 📋 必要なもの

1. GitHubアカウント
2. プロジェクトを保存するためのGitHubリポジトリ
3. Personal Access Token（`repo`スコープ付き）

## 🔧 セットアップ手順

### 1. GitHubリポジトリの作成

1. GitHubで新しいリポジトリを作成（例: `orchestra-layouts`）
2. **Public**または**Private**（チームメンバーと共有する場合）に設定
3. リポジトリのオーナー名（ユーザー名または組織名）をメモ

### 2. Personal Access Tokenの作成

1. [GitHub Settings > Developer settings > Personal access tokens > Tokens (classic)](https://github.com/settings/tokens)にアクセス
2. **Generate new token (classic)** をクリック
3. 以下の設定を行う：
   - **Note**: Orchestra Layout Master（任意の名前）
   - **Expiration**: 無期限または長期間
   - **Scopes**: `repo`にチェック（すべてのrepoスコープが選択されます）
4. **Generate token** をクリック
5. 生成されたトークンを**安全に保管**（このページを離れると二度と表示されません）

### 3. 環境変数の設定

#### ローカル開発の場合

プロジェクトルートの `.env` ファイルに以下を設定：

```env
VITE_GITHUB_TOKEN=ghp_your_token_here
VITE_GITHUB_OWNER=your_username_or_org
VITE_GITHUB_REPO=orchestra-layouts
```

#### Cloudflare Pagesの場合

1. Cloudflare Pagesのプロジェクト設定を開く
2. **Settings > Environment variables** に移動
3. 以下の環境変数を追加（**Production**と**Preview**両方）：

| 変数名 | 値 |
|--------|-----|
| `VITE_GITHUB_TOKEN` | あなたのPersonal Access Token |
| `VITE_GITHUB_OWNER` | GitHubユーザー名または組織名 |
| `VITE_GITHUB_REPO` | リポジトリ名 |

4. 変更を保存し、再デプロイ

## ✅ 動作確認

1. アプリケーションを開く
2. 設定パネル（⚙️アイコン）を開く
3. **GitHub連携ステータス**セクションに「✅ GitHub連携が有効です」と表示されることを確認

## 🎯 使用方法

GitHub連携が有効になると：

- **自動保存**: プロジェクトは自動的にGitHubリポジトリに`.json`ファイルとして保存されます
- **共有**: 共有リンクを誰とでも共有でき、受信者は設定不要でプロジェクトを開けます
- **バックアップ**: localStorageにも同時保存され、二重のバックアップが実現します
- **履歴**: GitHubのコミット履歴でプロジェクトの変更を追跡できます

## 🔒 セキュリティ

- Personal Access Tokenは**絶対に公開リポジトリにコミットしない**でください
- `.env`ファイルは`.gitignore`に含まれているため、誤ってコミットされることはありません
- Cloudflare Pagesの環境変数は暗号化されて安全に保存されます

## 🐛 トラブルシューティング

### GitHub連携が無効と表示される

- 環境変数が正しく設定されているか確認
- Cloudflare Pagesの場合、再デプロイ後に確認

### 保存エラーが発生する

- Personal Access Tokenに`repo`スコープが付与されているか確認
- トークンが有効期限切れでないか確認
- リポジトリが存在し、アクセス権限があるか確認

### 共有リンクが開けない

- リポジトリがPrivateの場合、受信者もアクセス権限が必要
- Publicリポジトリを使用することを推奨（プロジェクトデータのみで個人情報は含まれません）
