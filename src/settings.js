// src/settings.js
import { loadName, saveName } from "./profile.js";
import { disablePush, enablePush, getPushState } from "./push.js";

const PUSH_STATUS_LABELS = {
  on: "オン",
  off: "オフ",
  denied: "ブラウザで拒否されています",
  unsupported: "この環境では使えません",
};

// ヘッダーのボタンに出す、今の通知の状態。
function summarize(pushStatus, preference) {
  if (pushStatus !== "on") return "🔕 通知オフ";
  if (!preference) return "🔔 オン";
  return preference.mode === "keywords"
    ? `🔔 キーワード${preference.keywords.length}`
    : "🔔 すべて";
}

// 設定画面（表示名と通知のオン/オフ）と、画面を開閉する操作。
export function startSettings(socket, { clientId, hasUnsavedChanges, discardChanges }) {
  const dialog = document.querySelector("#settings-dialog");
  const openButton = document.querySelector("#settings-open");
  const closeButton = document.querySelector("#settings-close");
  const nameInput = document.querySelector("#chat-name");
  const bodyInput = document.querySelector("#chat-body");
  const pushStatusText = document.querySelector("#push-status");
  const pushToggle = document.querySelector("#push-toggle");
  const pushHint = document.querySelector("#push-hint");

  let name = loadName(clientId);
  let pushStatus = "off";
  let preference = null;

  function renderName() {
    nameInput.value = name;
    bodyInput.placeholder = `${name} として投稿`;
  }

  function renderSummary() {
    openButton.textContent = summarize(pushStatus, preference);
    openButton.setAttribute("aria-label", `設定を開く（${openButton.textContent}）`);
  }

  async function renderPush(errorMessage) {
    const state = await getPushState();
    pushStatus = state.status;
    pushStatusText.textContent = PUSH_STATUS_LABELS[state.status];
    pushToggle.hidden = state.status !== "on" && state.status !== "off";
    pushToggle.textContent = state.status === "on" ? "オフにする" : "オンにする";

    const hints = [errorMessage, state.hint];
    if (state.status === "off") hints.push("通知を受けるには、オンにしてください。");
    pushHint.textContent = hints.filter(Boolean).join(" ");
    pushHint.hidden = pushHint.textContent === "";
    renderSummary();
  }

  function close() {
    if (hasUnsavedChanges()) {
      if (!window.confirm("通知の受け方の変更は保存されていません。破棄して閉じますか？")) return;
      discardChanges();
    }
    dialog.close();
  }

  openButton.addEventListener("click", () => {
    renderPush();
    dialog.showModal();
  });
  closeButton.addEventListener("click", close);
  // Esc キーでも、未保存の確認を通す。
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });

  nameInput.addEventListener("change", () => {
    name = saveName(nameInput.value, clientId);
    renderName();
  });

  pushToggle.addEventListener("click", async () => {
    pushToggle.disabled = true;
    const turningOn = pushStatus !== "on";
    // 通知の許可はクリック操作の中で求める必要があるため、先に他の処理を待たない。
    const succeeded = turningOn ? await enablePush(socket) : await disablePush(socket);
    await renderPush(succeeded ? "" : `通知を${turningOn ? "オン" : "オフ"}にできませんでした。`);
    pushToggle.disabled = false;
  });

  renderName();
  renderSummary();
  renderPush();

  return {
    getName: () => name,
    setPreference(saved) {
      preference = saved;
      renderSummary();
    },
  };
}
