import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { describeCertificate } from "../server/certificate-info.js";

// 開発用の自己署名証明書
const pem = fs.readFileSync(new URL("../ssl_cert/server.crt", import.meta.url));

test("describeCertificate: ファイル、発行先、期限と、自己署名の注意を表示する", () => {
  const text = describeCertificate("/path/server.crt", pem, new Date(0)).join("\n");
  assert.match(text, /TLS certificate: \/path\/server\.crt/);
  assert.match(text, /発行先: /);
  assert.match(text, /有効期限: \d{4}-/);
  assert.match(text, /自己署名/);
  assert.doesNotMatch(text, /切れています/);
});

test("describeCertificate: 期限切れを知らせる", () => {
  const text = describeCertificate("f", pem, new Date("9000-01-01")).join("\n");
  assert.match(text, /切れています/);
});
