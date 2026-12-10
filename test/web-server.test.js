import assert from "node:assert/strict";
import https from "node:https";
import { test } from "node:test";
import { createWebServer } from "../server/web-server.js";

const missing = { sslKey: "/nonexistent/server.key", sslCert: "/nonexistent/server.crt" };

test("createWebServer: http では SSL ファイルを読まない", () => {
  const server = createWebServer({ protocol: "http", files: missing }, () => {});
  assert.equal(server instanceof https.Server, false);
});

test("createWebServer: https で SSL ファイルがなければ、指定方法を示すエラーになる", () => {
  assert.throws(
    () => createWebServer({ protocol: "https", files: missing }, () => {}),
    /TLS_KEY_FILE/,
  );
});

test("createWebServer: 不明な protocol は拒否する", () => {
  assert.throws(() => createWebServer({ protocol: "htps", files: missing }, () => {}), /PROTOCOL/);
});

test("createWebServer: PUBLIC_URL があるのに証明書の指定がなければ中止する", () => {
  const config = { protocol: "https", files: missing, publicUrl: "https://example.com/" };
  assert.throws(() => createWebServer(config, () => {}), /両方を指定/);
  // 指定があれば、ファイルの読み込みに進む
  assert.throws(
    () => createWebServer({ ...config, hasTlsFileSettings: true }, () => {}),
    /ファイルを読めません/,
  );
});

test("createWebServer: http（リバースプロキシ構成）では PUBLIC_URL だけでよい", () => {
  const config = { protocol: "http", files: missing, publicUrl: "https://example.com/" };
  assert.doesNotThrow(() => createWebServer(config, () => {}));
});
