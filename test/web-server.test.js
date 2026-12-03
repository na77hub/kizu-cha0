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
