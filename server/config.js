// server/config.js
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const appRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

dotenv.config({ path: path.join(appRootDir, ".env"), quiet: true });

const sslDir = path.join(appRootDir, "ssl_cert");
// 環境変数で指定されたパス。相対パスはアプリのディレクトリを基準にする。
const resolveFile = (value, fallback) => (value ? path.resolve(appRootDir, value) : fallback);

export const config = {
  protocol: process.env.PROTOCOL ?? "http", // "http" or "https"
  port: Number(process.env.PORT ?? 50091),
  siteBasePath: "/",
  roomBasePath: "/kc/",
  // 利用者がアクセスする URL（例: https://example.com/）。起動ログと QR コードに使う。
  publicUrl: process.env.PUBLIC_URL,
  proxyUrl: process.env.http_proxy,
  // 証明書と秘密鍵の両方が指定されているか。指定がなければ開発用の ssl_cert/ を使う。
  hasTlsFileSettings: Boolean(process.env.TLS_KEY_FILE && process.env.TLS_CERT_FILE),
  vapid: {
    subject: process.env.VAPID_SUBJECT,
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
  },
  dirs: {
    site: path.join(appRootDir, "root"),
    client: path.join(appRootDir, "public"),
    image: path.join(appRootDir, "image"),
    database: path.join(appRootDir, "database"),
  },
  // クライアントのビルド結果が古くないかを調べる対象
  clientSources: ["src", "shared", "vite.config.js"].map((name) => path.join(appRootDir, name)),
  files: {
    favicon: path.join(appRootDir, "image", "favicon-192x192.png"),
    sslKey: resolveFile(process.env.TLS_KEY_FILE, path.join(sslDir, "server.key")),
    sslCert: resolveFile(process.env.TLS_CERT_FILE, path.join(sslDir, "server.crt")),
    accessQrCode: path.join(appRootDir, "root", "2Dcode.png"),
  },
};
