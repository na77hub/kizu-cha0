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
export function createWebServer({ protocol, files }, app) {
  if (protocol === "http") return http.createServer(app);
  if (protocol !== "https") {
    throw new Error(`PROTOCOL は http か https を指定してください: ${protocol}`);
  }
  return https.createServer(
    {
      key: readSslFile(files.sslKey, "SSL_KEY_FILE"),
      cert: readSslFile(files.sslCert, "SSL_CERT_FILE"),
    },
    app,
  );
}
