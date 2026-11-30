// src/push.js
import { emitWithAck } from "./socket.js";

const SERVICE_WORKER_URL = "./service-worker.js";

function isPushSupported() {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// iPadOS は Mac と名乗るため、タッチの有無も見る。
function isIos() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

// 使えない理由を利用者向けに返す。
function unsupportedReason() {
  if (!window.isSecureContext) return "通知を使うには、HTTPS で開いてください。";
  if (isIos() && !isStandalone()) {
    return "iPhone / iPad では、共有メニューの「ホーム画面に追加」を行い、追加したアイコンから開くと通知を使えます。表示名と通知の受け方は、そこで改めて設定してください。";
  }
  return "このブラウザは通知に対応していません。";
}

function base64UrlToUint8Array(base64Url) {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

// Service Worker を登録し、Web Push の購読をサーバへ伝える。
export async function enablePush(socket) {
  if (!isPushSupported()) return false;

  try {
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
    await navigator.serviceWorker.ready;

    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY),
      }));

    const result = await emitWithAck(socket, "push:subscribe", {
      subscription: subscription.toJSON(),
    });
    return result.ok;
  } catch (error) {
    console.error("Web Push の購読に失敗しました:", error);
    return false;
  }
}

// 購読を解除し、サーバへ伝える。Service Worker の登録自体は残す。
export async function disablePush(socket) {
  if (!isPushSupported()) return false;

  try {
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return true;

    const { endpoint } = subscription;
    if (!(await subscription.unsubscribe())) return false;
    const result = await emitWithAck(socket, "push:unsubscribe", { endpoint });
    return result.ok;
  } catch (error) {
    console.error("Web Push の購読解除に失敗しました:", error);
    return false;
  }
}

// { status: "on" | "off" | "denied" | "unsupported", hint? }
export async function getPushState() {
  if (!isPushSupported()) return { status: "unsupported", hint: unsupportedReason() };
  if (Notification.permission === "denied") {
    return { status: "denied", hint: "ブラウザの設定で、このサイトの通知を許可してください。" };
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    return { status: subscription ? "on" : "off" };
  } catch (error) {
    console.error("購読状態の確認に失敗しました:", error);
    return { status: "off" };
  }
}
