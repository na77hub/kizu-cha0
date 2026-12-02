// src/chat.js
import { findMatchedKeywords } from "../shared/keyword-matcher.js";
import { emitWithAck } from "./socket.js";

const MAX_DISPLAYED_MESSAGES = 1000;
// 最下部からこの距離（px）以内なら、最下部を見ているとみなす。
const BOTTOM_THRESHOLD = 40;
const ERROR_LABELS = {
  invalid_body: "メッセージは1〜500文字で入力してください。",
  invalid_name: "表示名は1〜20文字で入力してください。",
  rate_limited: "投稿が多すぎます。少し待ってください。",
};

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
}

export function startChat(socket, { getName }) {
  const list = document.querySelector("#chat-messages");
  const jumpButton = document.querySelector("#chat-jump");
  const status = document.querySelector("#chat-status");
  const form = document.querySelector("#chat-form");
  const bodyInput = document.querySelector("#chat-body");
  const sendButton = document.querySelector("#chat-send");

  const messages = new Map(); // id -> message
  let mySenderId = null;
  let highlightKeywords = [];
  let isAtBottom = true;
  let unreadCount = 0;
  let isSending = false;

  function createItem(message) {
    const isMine = message.senderId === mySenderId;
    const item = document.createElement("li");
    item.classList.toggle("mine", isMine);
    item.classList.toggle(
      "matched",
      !isMine && findMatchedKeywords(highlightKeywords, message.body).length > 0,
    );

    // senderId から決まる色で、同名の別人を見分けられるようにする。
    const hue = parseInt(message.senderId.slice(0, 4), 16) % 360;
    const meta = document.createElement("div");
    meta.className = "chat-meta";

    const name = document.createElement("span");
    name.className = "chat-name";
    name.style.color = `hsl(${hue} 60% 35%)`;
    name.textContent = message.name;

    meta.append(name, ` #${message.senderId.slice(0, 4)} ${formatTime(message.createdAt)}`);

    const body = document.createElement("div");
    body.className = "chat-body";
    body.textContent = message.body;

    item.append(meta, body);
    return item;
  }

  function sortedMessages() {
    return [...messages.values()].sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
  }

  function showJumpButton() {
    jumpButton.hidden = unreadCount === 0;
    jumpButton.textContent = `↓ 新着 ${unreadCount}件`;
  }

  function scrollToBottom() {
    list.scrollTop = list.scrollHeight;
    isAtBottom = true;
    unreadCount = 0;
    showJumpButton();
  }

  function render() {
    const previousScrollTop = list.scrollTop;
    const shown = sortedMessages().slice(-MAX_DISPLAYED_MESSAGES);
    messages.clear();
    shown.forEach((message) => messages.set(message.id, message));
    list.replaceChildren(...shown.map(createItem));
    if (isAtBottom) scrollToBottom();
    else list.scrollTop = previousScrollTop;
  }

  // 履歴とリアルタイム配信が重なっても、id で重複を除いて合流させる。
  function addMessages(incoming) {
    const added = incoming.filter((message) => !messages.has(message.id));
    if (added.length === 0) return;
    added.forEach((message) => messages.set(message.id, message));

    // 過去の投稿を読んでいる間は動かさず、新着の件数を知らせる。
    if (!isAtBottom) {
      unreadCount += added.filter((message) => message.senderId !== mySenderId).length;
      showJumpButton();
    }
    render();
  }

  // 本文の行数に合わせて入力欄の高さを広げる（上限は CSS の max-height）。
  function resizeBodyInput() {
    bodyInput.style.height = "auto";
    const borderHeight = bodyInput.offsetHeight - bodyInput.clientHeight;
    bodyInput.style.height = `${bodyInput.scrollHeight + borderHeight}px`;
  }

  list.addEventListener("scroll", () => {
    isAtBottom = list.scrollHeight - list.scrollTop - list.clientHeight < BOTTOM_THRESHOLD;
    if (isAtBottom && unreadCount > 0) {
      unreadCount = 0;
      showJumpButton();
    }
  });
  // キーボードの表示などで一覧の高さが変わっても、最下部を保つ。
  new ResizeObserver(() => {
    if (isAtBottom) scrollToBottom();
  }).observe(list);
  jumpButton.addEventListener("click", scrollToBottom);

  socket.on("session:ready", ({ senderId }) => {
    mySenderId = senderId;
  });
  socket.on("chat:history", addMessages);
  socket.on("chat:message", (message) => addMessages([message]));

  bodyInput.addEventListener("input", resizeBodyInput);

  // タッチ端末では Enter は改行。それ以外は Enter で送信し、Shift+Enter で改行する。
  const touchQuery = window.matchMedia("(pointer: coarse)");
  bodyInput.addEventListener("keydown", (event) => {
    if (touchQuery.matches || event.key !== "Enter" || event.shiftKey) return;
    // 日本語入力の変換確定では送信しない（229 は Safari 向け）。
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    form.requestSubmit();
  });

  // 送信ボタンを押しても入力欄のフォーカスを外さない（キーボードを閉じない）。
  sendButton.addEventListener("pointerdown", (event) => event.preventDefault());

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitted = bodyInput.value;
    const body = submitted.trim();
    if (!body || isSending) return;

    isSending = true;
    sendButton.disabled = true;
    status.textContent = "送信中...";
    try {
      const result = await emitWithAck(socket, "chat:post", { body, name: getName() });
      if (result.ok) {
        // 送信中に書き足された場合は消さない。
        if (bodyInput.value === submitted) bodyInput.value = "";
        resizeBodyInput();
        status.textContent = "";
        scrollToBottom();
      } else {
        status.textContent = ERROR_LABELS[result.error] ?? "送信に失敗しました。";
      }
    } catch {
      status.textContent = "送信に失敗しました。接続を確認してください。";
    } finally {
      isSending = false;
      sendButton.disabled = false;
      bodyInput.focus();
    }
  });

  return {
    setHighlightKeywords(keywords) {
      highlightKeywords = keywords;
      render();
    },
  };
}
