// src/profile.js

const NAME_STORAGE_KEY = "kizu-cha-name";

const defaultName = (clientId) => `ゲスト${clientId.slice(0, 4)}`;

export function loadName(clientId) {
  try {
    return localStorage.getItem(NAME_STORAGE_KEY) || defaultName(clientId);
  } catch {
    return defaultName(clientId);
  }
}

// 保存して、実際に使う表示名を返す。空なら初期値に戻す。
export function saveName(name, clientId) {
  const saved = name.trim() || defaultName(clientId);
  try {
    localStorage.setItem(NAME_STORAGE_KEY, saved);
  } catch {
    // 保存できなくても動作には影響しない
  }
  return saved;
}
