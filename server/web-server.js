// server/web-server.js
import fs from "node:fs";
import http from "node:http";
import https from "node:https";

function readSslFile(path, variableName) {
  try {
    return fs.readFileSync(path);
  } catch (error) {
    throw new Error(
      `SSL ファイルを読めません: ${path}（環境変数 ${variableName} で指定できます）: ${error.code}`,
      { cause: error },
    );
  }
}

// protocol が https のときだけ SSL ファイルを読む。
export function createWebServer({ protocol, files, publicUrl, hasTlsFileSettings }, app) {
  if (protocol === "http") return http.createServer(app);
  if (protocol !== "https") {
    throw new Error(`PROTOCOL は http か https を指定してください: ${protocol}`);
  }
  // 公開用の設定で、開発用の自己署名証明書が黙って使われないようにする。
  if (publicUrl && !hasTlsFileSettings) {
    throw new Error(
      "PUBLIC_URL を指定して https で公開する場合は、TLS_KEY_FILE と TLS_CERT_FILE の両方を指定してください。",
    );
  }
  return https.createServer(
    {
      key: readSslFile(files.sslKey, "TLS_KEY_FILE"),
      cert: readSslFile(files.sslCert, "TLS_CERT_FILE"),
    },
    app,
  );
}
