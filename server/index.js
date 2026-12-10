// server/index.js
import fs from "node:fs";
import qrcode from "qrcode";
import { describeCertificate } from "./certificate-info.js";
import { checkClientBuild } from "./client-build.js";
import { config } from "./config.js";
import { createMessageStore } from "./messages.js";
import { getLocalIpAddresses } from "./network.js";
import { createPreferenceStore } from "./preferences.js";
import { describeProxy } from "./proxy.js";
import { createPushService } from "./push.js";
import { createRateLimiter } from "./rate-limiter.js";
import { createApp } from "./routes.js";
import { attachSocketServer } from "./socket.js";
import { createSubscriptionStore } from "./subscriptions.js";
import { describeTlsEnv } from "./tls-env.js";
import { createWebServer } from "./web-server.js";

const clientBuild = checkClientBuild({
  clientDir: config.dirs.client,
  sources: config.clientSources,
});
if (clientBuild === "missing") {
  console.error(
    "クライアントがビルドされていません。`npm run build-client` を実行してから起動してください。",
  );
  process.exit(1);
}

fs.mkdirSync(config.dirs.database, { recursive: true });

const subscriptionStore = createSubscriptionStore(config.dirs.database);
const messageStore = createMessageStore({ directory: config.dirs.database });
const preferenceStore = createPreferenceStore({ directory: config.dirs.database });
const rateLimiter = createRateLimiter({ limit: 5, windowMs: 10_000 });
const pushService = createPushService({
  vapid: config.vapid,
  proxyUrl: config.proxyUrl,
  subscriptionStore,
  preferenceStore,
});

const app = createApp(config);
const httpServer = createWebServer(config, app);

attachSocketServer(httpServer, {
  subscriptionStore,
  messageStore,
  pushService,
  preferenceStore,
  rateLimiter,
});

httpServer.listen(config.port, () => {
  console.log("kizu-cha server has started");
  if (clientBuild === "stale") {
    console.warn(
      "注意: クライアントのビルドがソースより古いようです。`npm run build-client` を実行してください。",
    );
  }
  describeProxy(process.env).forEach((line) => console.log(line));
  describeTlsEnv(process.env).forEach((line) => console.warn(line));
  const urls = getLocalIpAddresses().map(({ name, address }) => ({
    name,
    url: `${config.protocol}://${address}:${config.port}/`,
  }));
  urls.forEach(({ name, url }) => console.log(`${name}:`, url));
  console.log(`protocol: ${config.protocol}, port: ${config.port}`);
  if (config.protocol === "https") {
    const certificate = fs.readFileSync(config.files.sslCert);
    describeCertificate(config.files.sslCert, certificate).forEach((line) => console.log(line));
  }
  if (config.publicUrl) console.log("public URL:", config.publicUrl);

  const accessUrl = config.publicUrl ?? urls[0]?.url;
  if (accessUrl) {
    qrcode.toFile(config.files.accessQrCode, accessUrl, { width: 256 }, (error) => {
      if (error) throw error;
      console.log("Saved the 2D code:", config.files.accessQrCode);
    });
  }
});
