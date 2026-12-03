### kizu-cha0

## 手順

# 必要なモジュールのインストール
npm install

# VAPID鍵の生成
npx web-push generate-vapid-keys

出力された Public Key / Private Key を使って、`.env.example` を `.env` にコピーして編集する。

    cp .env.example .env

- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` : 生成した鍵
- `VAPID_SUBJECT` : `mailto:` または `https://` の連絡先
- `VITE_VAPID_PUBLIC_KEY` : クライアント用。`VAPID_PUBLIC_KEY` と同じ値を直接記入する

# クライアントのビルド（src/ → public/）
npm run build-client

# サーバの起動
npm start

`public/`(ビルド結果)は Git に含まれない。zip で取得した場合や clone した直後は、`.env` を用意してビルドしてから起動する。
ビルドしていないとサーバは起動せず、ソースがビルド結果より新しい場合は起動時に警告が出る。
`.env` の `VITE_VAPID_PUBLIC_KEY` を変えた場合は、警告が出なくてもビルドし直す。

# 開発・品質確認
npm run dev     # Vite の開発サーバ
npm test        # テスト
npm run lint    # ESLint
npm run format  # Prettier

`PROTOCOL`(`http`/`https`)と `PORT` は `.env` で上書きできる。

プロキシ経由で外部に接続する環境では、小文字の `http_proxy` を設定する(`HTTP_PROXY` や `https_proxy` は使わない)。
起動時のログの `WebPush proxy:` の行で、使用の有無を確認できる。

起動後、`http://localhost:50091/` を開き、ルームのリンク（`/kc/<room>/`）から参加する。
スマートフォンなどの実機で Web Push を使うには HTTPS が必要。

# HTTPS で動かす

ドメインのルート(`https://ホスト名/`)で公開する(サブパスには対応していない)。
サーバ上でも `.env` を用意して `npm run build-client` を実行する(公開鍵はビルド時に埋め込まれる)。

## A. Node.js が直接 HTTPS で待ち受ける

`.env` に追加する。

    PROTOCOL=https
    TLS_KEY_FILE=/path/to/privkey.pem
    TLS_CERT_FILE=/path/to/fullchain.pem
    PUBLIC_URL=https://www.example.com:50091/

`PUBLIC_URL` を指定した場合は、`TLS_KEY_FILE` と `TLS_CERT_FILE` の両方がないと起動しない。
起動ログの `TLS certificate:` 以降で、使っている証明書のファイル、発行先、有効期限を確認できる。

`SSL_CERT_FILE` は使わないこと。Node.js が通知の送信先を検証する認証局の指定になり、通知が `unable to get local issuer certificate` で失敗する。

通信を検査するプロキシがある環境で同じエラーが出る場合は、プロキシの認証局の証明書を、起動するシェルの `NODE_EXTRA_CA_CERTS` で指定する(`.env` に書いても効かない)。

## B. リバースプロキシの後ろで動かす

アプリは HTTP のまま動かし、`.env` に `PUBLIC_URL=https://www.example.com/` を追加する。
プロキシでは WebSocket の中継が必要。nginx の例:

    location / {
        proxy_pass http://127.0.0.1:50091;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

50091 番ポートは、外部から直接接続できないように制限する。

iPhone / iPad で通知を使うには、共有メニューの「ホーム画面に追加」をして、そのアイコンから開く。
