// src/main.js
import { startChat } from "./chat.js";
import { getOrCreateClientId } from "./client-id.js";
import { startPreferences } from "./preferences.js";
import { getRoomIdFromUrl } from "./room.js";
import { startSettings } from "./settings.js";
import { connectSocket } from "./socket.js";
import { fitToVisualViewport } from "./viewport.js";

const roomId = getRoomIdFromUrl();
const clientId = getOrCreateClientId();
const socket = connectSocket({ roomId, clientId });

document.querySelector("#room-label").textContent = roomId;
document.title = `${roomId} - kizu-cha0`;
fitToVisualViewport();

// 通知の受け方は、ヘッダーの表示と、一覧の強調表示の両方に反映する。
const settings = startSettings(socket, {
  clientId,
  hasUnsavedChanges: () => preferences.hasUnsavedChanges(),
  discardChanges: () => preferences.discardChanges(),
});
const chat = startChat(socket, { getName: settings.getName });
const preferences = startPreferences(socket, {
  onSaved(preference) {
    settings.setPreference(preference);
    chat.setHighlightKeywords(preference.mode === "keywords" ? preference.keywords : []);
  },
});
