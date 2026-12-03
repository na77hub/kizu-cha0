import assert from "node:assert/strict";
import { test } from "node:test";
import { describeTlsEnv } from "../server/tls-env.js";

test("describeTlsEnv: 新しい変数名だけなら何も表示しない", () => {
  assert.deepEqual(describeTlsEnv({ TLS_CERT_FILE: "a", TLS_KEY_FILE: "b" }), []);
});

test("describeTlsEnv: 旧名が残っていれば、新しい名前を案内する", () => {
  const lines = describeTlsEnv({ SSL_CERT_FILE: "a", SSL_KEY_FILE: "b" });
  assert.equal(lines.length, 2);
  assert.match(lines[0], /TLS_CERT_FILE/);
  assert.match(lines[1], /TLS_KEY_FILE/);
});
