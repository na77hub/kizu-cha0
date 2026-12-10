// server/client-build.js
import fs from "node:fs";
import path from "node:path";

// ファイル、またはディレクトリ以下のファイルのうち、最も新しい更新時刻。存在しなければ 0。
function newestModifiedTime(target) {
  const stats = fs.statSync(target, { throwIfNoEntry: false });
  if (!stats) return 0;
  if (!stats.isDirectory()) return stats.mtimeMs;
  return Math.max(
    0,
    ...fs.readdirSync(target).map((name) => newestModifiedTime(path.join(target, name))),
  );
}

// クライアントのビルド状況。"missing"（未ビルド）、"stale"（ソースより古い）、"ok" のいずれか。
export function checkClientBuild({ clientDir, sources }) {
  const built = fs.statSync(path.join(clientDir, "index.html"), { throwIfNoEntry: false });
  if (!built) return "missing";
  return sources.some((source) => newestModifiedTime(source) > built.mtimeMs) ? "stale" : "ok";
}
