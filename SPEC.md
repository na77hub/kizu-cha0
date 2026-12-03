# kizu-cha0 仕様書

コードを読み取って整理したもの。全章が実装済みの仕様。チャット機能の詳細は11章、実装時の補足は11.12 にまとめた。キーワード通知は12章、画面構成と HTTPS 対応は13章。

## 1. 概要

kizu-cha0 は、Web Push を使って「ルーム」に参加している端末へ通知を送る Web アプリ。

- 参加者はルームの URL（`/kc/<roomId>/`）を開き、設定画面で通知をオンにして Web Push を有効にする。
- ルーム内でチャットができ、投稿すると同じルームの購読端末（投稿者自身の端末を除く）に通知が届く。通知は、すべての投稿か、登録したキーワードを含む投稿だけかを選べる（12章）。
- ブラウザを閉じていても、Service Worker が通知を表示する。
- ログイン機能はなく、ルーム名を知っていれば誰でも参加・送信できる。

## 2. 技術構成

| 区分 | 使用技術 |
|---|---|
| サーバ | Node.js (ESM) / Express 5 / Socket.IO 4 / web-push / @seald-io/nedb（Promise API） |
| クライアント | 標準 DOM API / socket.io-client / Service Worker / Push API |
| ビルド | Vite（`src/` → `public/`）、vite-plugin-static-copy |
| 品質 | ESLint / Prettier / `node:test` |
| その他 | compression, serve-favicon, qrcode, dotenv |

| コマンド | 内容 |
|---|---|
| `npm run build-client` | クライアントを `public/` へビルド |
| `npm start` | サーバを起動（`node server/index.js`） |
| `npm run dev` | Vite の開発サーバ |
| `npm test` | テスト（`node --test`） |
| `npm run lint` / `npm run format` | ESLint / Prettier |

## 3. ディレクトリ構成

| パス | 内容 |
|---|---|
| `server/index.js` | 起動処理（各モジュールの組み立て、HTTP/HTTPS サーバ、QR コード生成） |
| `server/config.js` | 設定（ポート、パス、ディレクトリ、VAPID 鍵）。環境変数で上書き可 |
| `server/routes.js` | Express のルーティング、Web App Manifest 生成 |
| `server/socket.js` | Socket.IO の接続検証とイベント処理 |
| `server/push.js` | Web Push 送信（失効した購読の削除を含む） |
| `server/recipients.js` | 通知の宛先を決める関数（`resolveRecipients`） |
| `server/subscriptions.js` | 購読ストア（nedb） |
| `server/messages.js` | チャットのメッセージストア（nedb、ルームごとに最新1000件） |
| `server/message-format.js` | メッセージの公開形式・通知ペイロードの生成 |
| `server/sender-id.js` | `clientId` から公開用 `senderId` を作る |
| `server/preferences.js` | 通知設定の検証と保存（nedb） |
| `server/rate-limiter.js` | 連投制限 |
| `server/handlers/` | Socket.IO のイベントハンドラ（`push.js`、`chat.js`、`preferences.js`） |
| `server/validators.js` | 入力検証（`isValidRoomId` など） |
| `server/proxy.js` | プロキシの使用状況の表示 |
| `server/web-server.js` | HTTP / HTTPS サーバの生成 |
| `server/client-build.js` | クライアントが未ビルド・ビルドが古い状態の検出 |
| `server/certificate-info.js` | 使っている証明書の情報の表示 |
| `server/tls-env.js` | 証明書指定の旧環境変数名の警告 |
| `shared/keyword-matcher.js` | キーワードの一致判定（サーバとクライアントで共用） |
| `server/network.js` | ローカル IP アドレスの取得 |
| `src/` | クライアントのソース（`index.html`, `main.js`, `push.js`, `socket.js`, `room.js`, `client-id.js`, `chat.js`, `preferences.js`, `settings.js`, `profile.js`, `viewport.js`, `style.css`, `service-worker.js`） |
| `test/` | テスト |
| `public/` | Vite のビルド出力（git 管理外）。`/kc/:roomId/` で配信 |
| `root/` | サイトルート `/` で配信する静的ファイル（ルーム一覧ページ、起動時生成の QR コード `2Dcode.png`） |
| `image/` | ファビコン・アイコン（`/image/` で配信） |
| `ssl_cert/` | HTTPS 用の証明書・鍵 |
| `database/` | nedb のデータ（`subscriptions.db`、`messages.db`、`preferences.db`。自動作成、git 管理外） |

ビルドで作る `public/` と、サーバの起動で作る `root/2Dcode.png` は Git で管理しない。サーバは起動時に次を確認する。

- `public/index.html` がなければ、`npm run build-client` を案内して起動を中止する。
- `src/`、`shared/`、`vite.config.js` のいずれかがビルド結果より新しければ、警告を表示して起動する（更新時刻で判定する。`.env` の変更は検出しない）。

## 4. 設定

### 4.1 `server/config.js`

| 項目 | 既定値 | 意味 |
|---|---|---|
| `protocol` | `"http"`（環境変数 `PROTOCOL`） | `"https"` で HTTPS 起動。このときだけ SSL ファイルを読む |
| `files.sslKey` / `files.sslCert` | `ssl_cert/server.key` / `server.crt`（環境変数 `TLS_KEY_FILE` / `TLS_CERT_FILE`） | 相対パスはアプリのディレクトリ基準 |
| `publicUrl` | なし（環境変数 `PUBLIC_URL`） | 利用者がアクセスする URL。起動ログと QR コードに使う |
| `port` | `50091`（環境変数 `PORT`） | サーバのポート |
| `siteBasePath` | `/` | 静的サイトのルートパス |
| `roomBasePath` | `/kc/` | ルームのルートパス |

### 4.2 環境変数（`.env`）

| 変数 | 用途 |
|---|---|
| `VAPID_SUBJECT` | VAPID の連絡先（`mailto:` または `https://`） |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | サーバ側 VAPID 鍵 |
| `VITE_VAPID_PUBLIC_KEY` | クライアントに埋め込む公開鍵（ビルド時に反映） |
| `PROTOCOL` / `PORT` | 任意。プロトコルとポートの上書き |
| `TLS_KEY_FILE` / `TLS_CERT_FILE` / `PUBLIC_URL` | 任意。13.5 を参照 |
| `http_proxy` | 設定されていれば Web Push 送信時にプロキシ経由（小文字のみ。`HTTP_PROXY` / `https_proxy` / `HTTPS_PROXY` は使わない）。起動時のログに使用の有無を表示し（認証情報は伏せる）、送信結果のログには `WebPush(proxy)` / `WebPush(direct)` を付ける |

## 5. HTTP ルーティング（`server/routes.js`）

| パス | 動作 |
|---|---|
| `GET /` ほか | `root/` の静的ファイル（ルーム一覧ページ） |
| `GET /image/*` | `image/` の静的ファイル |
| `GET /kc/:roomId` | `public/index.html` を返す（ルーム画面） |
| `GET /kc/:roomId/manifest.webmanifest` | ルーム名入りの Web App Manifest を動的生成（standalone 表示、192px アイコン） |
| `GET /kc/:roomId/*` | `public/` 配下の静的ファイル（JS、`service-worker.js` など）。無ければ 404 |

- ルーム名の検証（`/kc/:roomId` 全体）: 空文字、および `\ / : * ? " < > | .` を含む場合は 400。
- 起動時に `PUBLIC_URL`（なければ最初の IPv4 アドレスの URL）を QR コード化し、`root/2Dcode.png` に保存する。

## 6. クライアント仕様

### 6.1 画面（`src/index.html`）

3段構成のチャット画面と、設定画面（`<dialog>`）。詳細は13章。

### 6.2 動作

1. 読み込み時に `roomId` を取得し、`clientId` を決める。`clientId` は `localStorage`（キー `kizu-cha-client-id`）に保存した端末ごとの UUID。Socket.IO に `query: {roomId, clientId}` つきで接続し、通知の状態を表示する。
2. **購読**（`push.js` の `enablePush`）: Service Worker（`./service-worker.js`）を登録して `ready` を待つ → 既存購読がなければ `VITE_VAPID_PUBLIC_KEY` で `pushManager.subscribe`（`userVisibleOnly: true`）→ `push:subscribe` をサーバへ送る。
3. **購読解除**（`disablePush`）: ブラウザ側で `unsubscribe()` し、成功したら `push:unsubscribe` をサーバへ送る。Service Worker 自体の登録は残す。
4. **チャット**: `chat:post` で投稿し、`chat:message` / `chat:history` で受信する。通知の受け方は `preferences:update` で保存する（12章）。
5. 設定画面を開いたときと、通知のオン/オフを操作したときに、通知の状態表示を更新する。
6. サーバへのイベントは確認応答（ack）つきで送り、`{ok: false}` のときは警告をログに出す。

### 6.3 Service Worker（`src/service-worker.js`）

`push` イベントでペイロード（JSON `{title, body, url}`。JSON でない・空でも可）を読み、通知を表示する。アイコンとバッジは `/image/favicon-128x128.png`。通知クリックで `url` のページを開く（そのルームの画面を開いていれば前面に出す。URL の前方一致で探すため、`/kc/<roomId>/index.html` も対象）。

## 7. Socket.IO イベント仕様

イベント名は `領域:動作` の形。クライアントからのイベントには確認応答（ack）で結果を返す。成功は `{ok: true, ...}`、失敗は `{ok: false, error: "<コード>"}`。

### 7.1 接続

クライアントは `query` で `roomId` と `clientId` を渡す。サーバは `roomId` が形式エラー、または `clientId` が UUID 形式でない接続を `invalid_query` で拒否する（クライアントには `connect_error`）。通過した接続は `roomId` のルームに join し、`session:ready` を emit する。以降の処理は、クライアントが申告した値ではなく接続時の `roomId` / `clientId` を使う。

### 7.2 イベント

| 方向 | イベント | データ | サーバの処理・応答 |
|---|---|---|---|
| C→S | `push:subscribe` | `{subscription}` | `endpoint` / `keys.p256dh` / `keys.auth` を検証し、購読を保存（同じ roomId + endpoint は上書き）。エラー: `invalid_subscription` |
| C→S | `push:unsubscribe` | `{endpoint}` | 同じ roomId + endpoint の購読を削除。エラー: `invalid_endpoint` |
| S→C | `session:ready` | `{senderId}` | 接続完了の通知 |

想定外の例外は `internal_error` を返し、サーバは落とさない。送信時に HTTP 404 / 410 が返った購読は DB から削除する。

## 8. データモデル

nedb（`database/subscriptions.db`）の 1 ドキュメント = 1 端末 × 1 ルームの購読。

```json
{
  "_id": "roomId と endpoint から作る固定 ID（SHA-256 の先頭32文字）",
  "roomId": "tmp",
  "clientId": "123e4567-e89b-12d3-a456-426614174000",
  "subscription": {
    "endpoint": "https://...",
    "expirationTime": null,
    "keys": { "p256dh": "...", "auth": "..." }
  }
}
```

`_id` を固定にすることで、同時に登録しても二重にならない（upsert）。

## 9. 通知フロー

```
[端末A] 購読 ──push:subscribe──▶ [サーバ] ──upsert──▶ DB
[端末B] 投稿 ──chat:post──▶ [サーバ] ──保存──▶ DB、──findByRoom(roomId)──▶ DB
                               └─ resolveRecipients（通知設定で絞り込み） ─ web-push ─▶ プッシュサービス ─▶ [端末A,B…] Service Worker ─▶ 通知表示
```

## 10. 既知の問題・未実装

1. **認証・認可なし**: ルーム名を知っていれば誰でも購読・送信できる。方針は 11.8 のとおり（当面は認証なし）。`clientId` は自己申告で、なりすませる。
2. **スコープ**: Service Worker は `/kc/<roomId>/` スコープで登録され、manifest もルーム単位。同一端末で複数ルームを使うと、ルームごとに別の購読（endpoint）ができる。
3. **HTTPS**: 既定は `http`（localhost 用）。Web Push はスマホ等の実機では HTTPS が必要（設定は13.5）。`ssl_cert/server.key` が git に含まれている。
4. **`root/index.html`** のルーム一覧は `tmp` のみ固定。ルームの作成・一覧機能はない。
5. **ルームの乱造（チャット機能のリスク）**: 11.10 を参照。
6. **旧データ**: 旧版の `database/subscriptionDB.db` と、旧名の Service Worker（`sw_kizu-cha.js`）の登録は引き継がない。端末側で再購読が必要。

## 11. チャット機能の仕様（実装済み）

> 前面表示の端末を通知から除く仕組みは、12章の実装で廃止した。画面（11.6）は13章の内容に置き換えた。

### 11.1 目的と範囲

- 同じルームの利用者どうしでテキストチャットをする。
- 投稿されると、そのルームで Web Push を購読している全員に通知する（投稿者自身の端末を除く。キーワードでの絞り込みは12章）。
- 今回のフェーズに含めない拡張: 通知先の指定、キーワードによる受信フィルタ。これらを後から追加できる構造にしておく。

### 11.2 方針

1. 「投稿」と「配信」を分ける。投稿はメッセージとして保存し、配信は宛先決定の関数を通す。
2. 宛先・キーワード用の項目を、今回は使わないが予約しておく。
3. 端末の識別子 `clientId` は非公開とし、他の利用者には公開用の `senderId` だけを見せる。
4. 通知を出すかどうかの判断はサーバ側に集め、Service Worker は受け取った通知を必ず表示する。
5. 既存の「送信」ボタン（固定文言）と `push:send` イベントは、チャット投稿に置き換えて廃止する。

### 11.3 データモデル

メッセージ（新規ストア `server/messages.js`、`database/messages.db`）:

| 項目 | 型 | 内容 |
|---|---|---|
| `_id` | string | nedb が付与。クライアントへは `id` として送り、重複排除に使う |
| `roomId` | string | ルーム名 |
| `clientId` | string | 投稿者の端末識別子。**サーバ内のみ。クライアントへは送らない** |
| `senderId` | string | 公開用の投稿者 ID。`clientId` の SHA-256 の先頭8文字 |
| `name` | string | 投稿時の表示名 |
| `body` | string | 本文 |
| `createdAt` | number | サーバ時刻（ミリ秒）。並び順の基準。同時刻は `_id` で補う |
| `to` | null | 予約。`null` は全員宛て。将来は `senderId` の配列 |

購読（既存の購読ストアを拡張）:

| 項目 | 内容 |
|---|---|
| `clientId` | 実装済み。購読した端末の識別子。投稿者の端末を通知から除く判定に使う |

保存期間: ルームごとに最新1000件。保存のたびに、新しい順で1000件を超えた分を削除する。nedb は追記型でファイルが肥大するため、`setAutocompactionInterval` で定期的に圧縮する。

### 11.4 Socket.IO イベント

| 方向 | イベント | データ | 処理 |
|---|---|---|---|
| C→S | `chat:post` | `{body, name}` | 検証 → 保存 → `roomId` のルーム全員へ `chat:message` を配信 → Web Push 配信 |
| S→C | `chat:message` | `{id, senderId, name, body, createdAt}` | 画面に追加。`clientId` は含めず `senderId` を含める。投稿者自身にも届く |
| S→C | `chat:history` | 上と同じ形のメッセージ配列（古い順、直近50件） | **接続のたびに**本人だけへ送る（`session:ready` の後）。クライアントは `_id` で重複を除いて合流させる |

- 表示名は `chat:post` のたびに送る。接続に状態を持たせない（`profile:update` は設けない）。
- 失敗は別イベントではなく確認応答で返す: `{ok: false, error}`。エラーは `invalid_body`、`invalid_name`、`rate_limited`。
- `session:ready` は `{senderId}` を伴い、クライアントは自分の投稿を見分けるのに使う。
- ルームと投稿者は接続時の `roomId` / `clientId` を使い、クライアントからは受け取らない。

### 11.5 通知の配信

宛先は `resolveRecipients` の1か所で決める。絞り込みの順序と引数は12.7 を参照。投稿者自身の端末は除く。

通知ペイロード（JSON、4KB 以下）:

```json
{ "title": "<ルーム名> / <表示名>", "body": "<本文の先頭100文字>", "url": "/kc/<roomId>/", "tag": "<roomId>", "messageId": "..." }
```

- Service Worker は受け取った通知を**必ず表示する**（Safari/iOS は、通知を出さないと購読が失効することがあるため）。
- 通知の `tag` はルーム名にして `renotify: true` を付ける。同じルームの通知は置き換わるが、毎回音や振動で知らせる。

### 11.6 画面

- 表示名の入力欄（`localStorage` に保存。初期値は「ゲスト」+ `clientId` 先頭4文字）。重複は認め、`senderId` 由来の色と短い ID で見分ける。
- メッセージ一覧（表示名、時刻、本文）。自分の投稿は `senderId` が自分のものと同じかで見分ける。
- 本文の入力欄と送信ボタン。Enter で送信し、変換中（`event.isComposing`）は送信しない。
- 送信状態を表示する（送信中 / 失敗）。確認応答にタイムアウトを設け、切断中の投稿は失敗として扱う。
- 既存の「購読」「購読解除」と購読状態の表示は残す。「送信」ボタン（固定文言）は廃止する。
- 本文と表示名は `textContent` で描画し、HTML として解釈しない（XSS 対策）。

### 11.7 制限と検証

- 本文: 文字列で、前後の空白を除いて1〜500文字。空白だけは拒否する。
- 表示名: 文字列で、1〜20文字。
- 長さは `[...text].length`（コードポイント数）で数える。
- 連投制限: 接続元 IP + `clientId` をキーに、10秒に5件まで。超えた分は破棄し `rate_limited` を返す。メモリ上の時間窓で管理する。

### 11.8 認証

- 認証は設けない。ルーム名を知っていれば誰でも参加でき、履歴も読める。
- ルーム名の形式は現状のまま（短い名前も可）。推測されたくない場合は、利用者が長い名前を付ける運用とし、コードでは強制しない。
- 将来パスコードが必要になれば、接続時の `roomId` 確認に追加する。

### 11.9 ファイル構成

```
server/
  socket.js            接続の検証、handle ヘルパー（既存）
  handlers/push.js     push:subscribe / push:unsubscribe（socket.js から移す）
  handlers/chat.js     chat:post、chat:history の送信
  messages.js          メッセージストア（保存、直近N件の取得、古いものの削除）
  rate-limiter.js      連投制限
  recipients.js        宛先決定（引数を変更）
src/
  chat.js              投稿、受信、描画
test/
  messages.test.js、rate-limiter.test.js、recipients.test.js
```

`push:send` と、画面の「送信」ボタンは削除する。

### 11.10 既知のリスク（今回は対応しない）

- **ルームの乱造**: 認証がなく、任意の有効なルーム名で参加できるため、悪意のある利用者が多数のルームを作り、各1000件のメッセージを保存できる。nedb は全データをメモリに載せるので、メモリとディスクを圧迫しうる。連投制限（11.7）は緩和にとどまり、根本対策ではない。
- 今後の対策案: 保存メッセージ総数の上限、上限超過時に古いルームから削除、ルーム作成の許可制。
- `clientId` は自己申告で、ブラウザの保存領域を消すと変わる。変わると、投稿者自身の端末にも通知が届くことがある。

### 11.11 受け入れ条件

1. 同じルームの2端末で、一方の投稿がもう一方に即時表示される。
2. 別のルームには届かない。
3. 購読中の他端末に通知が届き、投稿者自身の端末には届かない。
4. ページを前面で開いている端末にも、背面や閉じている端末にも通知が届く。
5. ページを閉じていても通知が届き、クリックでルームが開く。
6. 後から入室した人と、再接続した人に、直近50件が表示される（重複しない）。
7. 他の利用者に `clientId` が見えない（`senderId` のみ）。
8. 不正な入力（空文字、空白のみ、501文字以上、連投）でサーバが落ちない。
9. 失効した購読（404/410）は DB から削除される。
10. ルームごとの履歴が1000件を超えたら、古いものから削除される。

### 11.12 実装メモ（仕様との差分・補足）

- `push:send` と画面の「送信」ボタン（固定文言）は廃止した。
- 連投制限は、本文・表示名の検証より前に判定する。検証エラーの投稿も回数に数える。
- Enter 送信は `<form>` の submit で実現している。変換確定の Enter では submit が発生しないため、`isComposing` の個別判定はしていない。
- 画面に保持するメッセージは最大1000件。それを超えた古いものは表示から外す。
- 通知の送信結果（成功/失敗の件数）はサーバのログに出す。投稿の成否には影響させない。

## 12. キーワード通知の仕様（実装済み）

> 画面の構成と操作は13章で変更した。一致判定のコードは `shared/keyword-matcher.js` に移した。

### 12.1 目的と基本の動き

利用者は、通知の受け方を2つから選ぶ。

| モード | 通知が届く投稿 |
|---|---|
| `all`（既定） | すべての投稿 |
| `keywords` | 登録したキーワードのどれかを含む投稿だけ |

- 絞り込むのは通知だけで、チャット画面にはすべての投稿を表示する。
- 投稿者自身の端末には通知しない。
- **ブラウザを前面で表示している端末にも通知する**（11章からの変更）。
- 通知を止めるには「購読解除」を使う。

### 12.2 11章からの変更

- 前面表示の判定（`presence:update`、`server/presence.js`、`src/presence.js`）は廃止した。11章の記述も更新済み。
- 購読の `keywords`（予約項目）は削除した。設定は購読と別に保存する（購読解除や再購読で消えないようにするため）。古い購読データに残る `keywords` は使わない。

### 12.3 データモデル

通知設定（`server/preferences.js`、`database/preferences.db`）。1件 = ルーム × 端末。

| 項目 | 型 | 内容 |
|---|---|---|
| `_id` | string | `roomId` と `clientId` から作る固定 ID（upsert） |
| `roomId` | string | ルーム名 |
| `clientId` | string | 端末の識別子。サーバ内のみ |
| `mode` | string | `all` または `keywords` |
| `keywords` | string[] | 登録した語。`all` モードでも保持する |

- 設定がない端末は `all` として扱う（データ移行は不要）。
- ログインがないため、同じ人でもブラウザや端末ごとに別の設定になる。
- キーワードは他の利用者に送らない。

### 12.4 一致の判定（`shared/keyword-matcher.js`）

- 部分一致。複数のキーワードは、どれか1つを含めば一致（OR）。
- 本文とキーワードを NFKC で正規化してから小文字にする（全角・半角、大文字・小文字を区別しない）。
- ひらがなとカタカナ、漢字と仮名は区別する。
- 対象は本文の全体（通知に載せる先頭100文字に限らない）。表示名は対象外。
- 正規表現は使わない。

### 12.5 入力の制限

- `keywords` は文字列の配列で、1設定あたり10個まで。
- 各キーワードは前後の空白を除いて1〜30文字（コードポイント数）。空白だけの語は除く。
- 正規化後に同じになる語は、先に登録した1つにまとめる。
- `keywords` モードでキーワードが0個の保存は拒否する。`all` モードは0個でもよい。

### 12.6 Socket.IO イベント

| 方向 | イベント | データ | 処理 |
|---|---|---|---|
| S→C | `preferences:current` | `{mode, keywords}` | 接続のたびに、保存済みの設定（なければ既定値）を本人へ送る |
| C→S | `preferences:update` | `{mode, keywords}` | 検証して保存する。成功は `{ok: true, mode, keywords}`（整形後の内容） |

エラーは `invalid_mode`、`invalid_keywords`（型、個数、長さ）、`keywords_required`。ルームと端末は接続時の `roomId` / `clientId` を使う。

### 12.7 通知の配信

`resolveRecipients(subscriptions, message, { preferences })` で、次の順に絞る。`preferences` は、そのルームの通知設定（`clientId` → `{mode, keywords}`）。戻り値は `{entry, matchedKeywords}` の配列。

1. 同じルームの購読を取り出す。
2. 投稿者自身の端末を除く。
3. `keywords` モードの端末は、本文が一致する場合だけ残す。

通知の内容は受信者ごとに作る。`keywords` モードで一致した場合は、タイトルの先頭に一致した語を付ける（例: `[休講・締切] <ルーム名> / <表示名>`。登録順）。`all` モードのタイトルは11章のまま。

### 12.8 画面

- 通知の受け方の選択（すべて / キーワードのみ）、キーワードの追加と削除、保存ボタン。
- 表示するのはサーバに保存された内容。保存に失敗したら、その旨を表示する。
- 未購読でも設定できる。その場合は「通知を受けるには購読が必要です」と表示する。
- 「部分一致のため、`AI` は `mail` にも一致する」という注意書きを入れる。
- キーワードは `textContent` で描画する。
- 「現在の設定」にはサーバに保存された内容だけを表示し、未保存の変更があることは別に表示する。再接続しても、編集中の内容は上書きしない。
- 入力欄に残った語は、「保存」を押すと一覧に追加してから保存する。

### 12.9 今後の拡張（今回は実装しない）

- **宛先指定**: 詳細は今後検討する。
- **必ず通知する投稿**: 資格のある利用者（管理者やパワーユーザなど。区分は未定）が、受信者のキーワード設定にかかわらず通知できるようにする。
  - `resolveRecipients` では、この指定がある投稿は手順3（キーワードの絞り込み）を適用しない。
  - 購読していない端末には届けられない。
  - 前提として、資格を確認する認証が必要になる。現状は認証がなく、`clientId` は自己申告でなりすませるため、クライアントの申告だけで資格を認めてはならない（11.8 の「認証なし」の方針を見直す）。
  - 指定の有無はサーバが資格を確認してから決める。

### 12.10 ファイル構成

```
server/
  preferences.js          通知設定の保存
  handlers/preferences.js preferences:update と、接続時の送信
  recipients.js           キーワードの条件を追加
src/
  preferences.js          設定画面
test/
  preferences.test.js、keyword-matcher.test.js、recipients.test.js、message-format.test.js
```

### 12.11 受け入れ条件

1. 設定していない端末には、他の利用者のすべての投稿が通知される。
2. `keywords` モードでは、一致する投稿だけが通知され、一致しない投稿は通知されない。
3. 全角・半角と大文字・小文字の違いは一致し、ひらがなとカタカナの違いは一致しない。
4. 本文の101文字目以降にある語でも一致し、タイトルに一致した語が表示される。
5. ブラウザを前面で表示していても通知される。投稿者自身の端末には通知されない。
6. `all` に切り替えてから `keywords` に戻しても、キーワードが残る。
7. 購読解除して再購読しても、サーバを再起動しても、設定が残る。
8. `keywords` モードで0個の保存や、上限を超える入力は拒否され、サーバは落ちない。
9. 別のルームの設定は影響しない。他の利用者にキーワードは見えない。
10. チャット画面には、設定にかかわらずすべての投稿が表示される。

## 13. 画面構成と HTTPS 対応（実装済み）

スマートフォンで使いやすいことを基準にする。追加のライブラリは使わない。

### 13.1 チャット画面

画面全体を3段にし、スクロールするのはメッセージ一覧だけにする。幅は最大 40rem で中央に置く。

| 段 | 内容 |
|---|---|
| 上部 | ルーム名と通知ボタン。通知ボタンは状態を表示し（`🔕 通知オフ` / `🔔 すべて` / `🔔 キーワードN`。設定の受信前は `🔔 オン`）、押すと設定画面を開く |
| 中央 | メッセージ一覧。自分の投稿は右寄せ |
| 下部 | 本文の入力欄と送信ボタン。入力欄の案内文は「<表示名> として投稿」 |

- 開いたときは最新の投稿を表示する。最下部を見ている間は新着に合わせてスクロールする。
- 過去の投稿を読んでいる間は動かさず、「↓ 新着 N件」ボタンを表示する。自分が投稿したら最下部へ移動する。
- 入力欄は複数行で、行数に合わせて高さが広がる（上限 8rem）。
- Enter キー: タッチ端末（`pointer: coarse`）では改行し、送信ボタンで送る。それ以外では Enter で送信し、Shift+Enter で改行する。変換確定の Enter では送信しない。
- 送信ボタンを押しても入力欄のフォーカスは外さない。送信に失敗した本文は残す。
- **強調表示**: `keywords` モードのとき、自分のキーワードを含む他人の投稿に色と枠を付ける。判定は通知と同じ `shared/keyword-matcher.js` を使う。設定を保存すると表示済みの投稿にも反映する。
- 通知を押したときに該当の投稿へ移動する機能は、今回は見送る。

### 13.2 設定画面

- 幅 40rem 未満は全画面、それ以上は中央の窓。
- 表示名: 変更すると保存する。空にすると初期値に戻る。
- この端末への通知: 状態（オン / オフ / ブラウザで拒否されています / この環境では使えません）と、オン/オフのボタン。サーバへの登録に失敗した場合は表示する。
- 通知の受け方: 12.8 の内容。説明文に、部分一致であること、英字の大文字と小文字・全角と半角は区別しないこと、ひらがな・カタカナ・漢字は区別することを書く。
- 通知の受け方に未保存の変更（入力欄に残った語を含む）がある状態で閉じる場合は、破棄してよいか確認する。

### 13.3 スマートフォン向けの調整

- 画面の高さは `100dvh` を基本に、`visualViewport` に合わせて高さと位置を調整する（`src/viewport.js`。ピンチ拡大中は追従しない）。
- 入力欄の文字は16px以上、ボタンと入力欄の高さは44px以上。
- `viewport-fit=cover` と `env(safe-area-inset-*)` で、ノッチやホームバーを避ける。

### 13.4 通知を使えない場合の案内

| 状況 | 案内 |
|---|---|
| HTTPS でも localhost でもない | HTTPS で開く |
| iPhone / iPad で、ホーム画面から開いていない | ホーム画面に追加して、そのアイコンから開く。表示名と通知の受け方は改めて設定する |
| 通知が拒否されている | ブラウザの設定で許可する |
| その他の非対応 | ブラウザが対応していない |

`crypto.randomUUID` が使えない環境（HTTP で LAN のアドレスを開いた場合など）では、`crypto.getRandomValues` で UUID v4 を作る。

### 13.5 HTTPS 対応

次のどちらの構成にも対応する。どちらも、**ドメインのルート（`/`）で公開する**ことを前提とする（`/image/`、`/kc/`、Socket.IO のパスが絶対パスのため、サブパスでの公開には対応していない）。

**A. Node.js が直接 HTTPS で待ち受ける**

- `.env` に `PROTOCOL=https`、`TLS_KEY_FILE`（秘密鍵）、`TLS_CERT_FILE`（中間証明書を含む証明書）、`PUBLIC_URL` を設定する。
- ファイルが読めない場合は、指定方法を示すエラーで起動を中止する。
- `TLS_KEY_FILE` / `TLS_CERT_FILE` の指定がないと、開発用の `ssl_cert/`（自己署名）を使う。ただし `PUBLIC_URL` がある場合は、両方の指定がなければ起動を中止する。
- 起動ログに、使っている証明書のファイル、発行先、発行者、有効期限を表示する。自己署名と期限切れには注意を出す。
- `SSL_CERT_FILE` は使わない。Node.js（OpenSSL）が信頼する認証局の指定にもなるため、サーバ証明書を指定すると、Web Push の送信が `unable to get local issuer certificate` で失敗する構成がある。旧名の `SSL_CERT_FILE` / `SSL_KEY_FILE` が設定されていれば、起動時に警告する。
- 通信を検査するプロキシがある場合は、その認証局の証明書を起動環境の `NODE_EXTRA_CA_CERTS` で指定する（`.env` では効かない）。証明書の検証は無効にしない。
- 証明書を更新したら、サーバを再起動する。

**B. リバースプロキシで TLS を終端する**

- アプリは `PROTOCOL=http` のまま動かし、`PUBLIC_URL` に公開 URL を設定する。
- プロキシは WebSocket の中継（`Upgrade` / `Connection` ヘッダ）を設定する。
- アプリのポートは、外部から直接接続できないようにファイアウォールなどで制限する。
- 連投制限のキーの接続元 IP はプロキシの IP になる（`clientId` と組み合わせるため、利用者ごとの区別は保たれる）。

