// src/client-id.js

const STORAGE_KEY = "kizu-cha-client-id";

// crypto.randomUUID は HTTPS か localhost でしか使えないため、ない場合は同じ形式（UUID v4）を作る。
function createUuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

// 端末（ブラウザ）ごとの識別子。localStorage に保存して使い回す。
export function getOrCreateClientId() {
  try {
    let clientId = localStorage.getItem(STORAGE_KEY);
    if (!clientId) {
      clientId = createUuid();
      localStorage.setItem(STORAGE_KEY, clientId);
    }
    return clientId;
  } catch {
    return createUuid();
  }
}
