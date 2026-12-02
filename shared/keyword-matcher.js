// shared/keyword-matcher.js
// サーバ（通知の宛先）とクライアント（一覧の強調表示）で同じ規則を使う。

// 全角・半角と大文字・小文字の違いをなくす。ひらがなとカタカナは区別する。
export function normalizeForMatch(text) {
  return text.normalize("NFKC").toLowerCase();
}

// body に含まれる（部分一致する）キーワードを、登録順に返す。
export function findMatchedKeywords(keywords, body) {
  const normalizedBody = normalizeForMatch(body);
  return keywords.filter((keyword) => normalizedBody.includes(normalizeForMatch(keyword)));
}
