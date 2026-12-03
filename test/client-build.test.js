import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkClientBuild } from "../server/client-build.js";

// ソース1つと、必要ならビルド結果を持つ一時ディレクトリを作る。時刻は秒で指定する。
function createProject(t, { sourceTime, builtTime }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "kizu-build-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, time) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, "");
    fs.utimesSync(target, time, time);
  };
  write("src/nested/main.js", sourceTime);
  if (builtTime) write("public/index.html", builtTime);
  return {
    clientDir: path.join(root, "public"),
    sources: [path.join(root, "src"), path.join(root, "not-found")],
  };
}

test("checkClientBuild: index.html がなければ missing", (t) => {
  assert.equal(checkClientBuild(createProject(t, { sourceTime: 1000 })), "missing");
});

test("checkClientBuild: ビルドのほうが新しければ ok", (t) => {
  assert.equal(checkClientBuild(createProject(t, { sourceTime: 1000, builtTime: 2000 })), "ok");
});

test("checkClientBuild: 下の階層のソースが新しければ stale", (t) => {
  assert.equal(checkClientBuild(createProject(t, { sourceTime: 3000, builtTime: 2000 })), "stale");
});
