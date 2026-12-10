// server/tls-env.js

// SSL_CERT_FILE は Node.js（OpenSSL）が信頼する認証局の一覧の指定にも使われるため、
// サーバ証明書の指定には TLS_CERT_FILE / TLS_KEY_FILE を使う。旧名が残っていれば起動時に知らせる。
export function describeTlsEnv(env) {
  const lines = [];
  if (env.SSL_CERT_FILE) {
    lines.push(
      "注意: SSL_CERT_FILE が設定されています。サーバ証明書は TLS_CERT_FILE で指定してください。" +
        "SSL_CERT_FILE は通知の送信先を検証する認証局の指定になり、サーバ証明書を指定すると通知が送れません。",
    );
  }
  if (env.SSL_KEY_FILE) {
    lines.push("注意: SSL_KEY_FILE は使われません。秘密鍵は TLS_KEY_FILE で指定してください。");
  }
  return lines;
}
