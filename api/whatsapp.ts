import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
// @ts-ignore
import type { Client as ClientType } from "whatsapp-web.js";
import qrcode from "qrcode";
import { scanUsernameSites } from "./osint.js";

let qrCodeDataUrl: string | null = null;
let botStatus: "DISCONNECTED" | "INITIALIZING" | "QR_READY" | "AUTHENTICATED" | "READY" | "ERROR" = "DISCONNECTED";
let botError: string | null = null;
let client: ClientType | null = null;

export const initWhatsApp = () => {
  if (client) return;

  botStatus = "INITIALIZING";
  botError = null;
  const instance = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu"
      ]
    }
  });

  client = instance;

  instance.on("qr", async (qr) => {
    console.log("[WhatsApp] QR Code received.");
    botStatus = "QR_READY";
    botError = null;
    qrCodeDataUrl = await qrcode.toDataURL(qr);
  });

  instance.on("ready", () => {
    console.log("[WhatsApp] Bot is READY!");
    botStatus = "READY";
    botError = null;
    qrCodeDataUrl = null;
  });

  instance.on("authenticated", () => {
    console.log("[WhatsApp] Authenticated successfully!");
    botStatus = "AUTHENTICATED";
    botError = null;
  });

  instance.on("auth_failure", (msg) => {
    console.error("[WhatsApp] Authentication failure", msg);
    botStatus = "ERROR";
    botError = "Authentication Failure: " + msg;
  });

  instance.on("disconnected", (reason) => {
    console.log("[WhatsApp] Client was logged out", reason);
    botStatus = "DISCONNECTED";
    botError = null;
    qrCodeDataUrl = null;
    if (client === instance) {
      client = null;
    }
    instance.destroy().catch(() => {});
  });

  instance.on("message", async (msg) => {
    const body = (msg.body || "").trim();
    if (!body.toLowerCase().startsWith("!osint")) return;

    const username = body.slice(6).trim();
    const chat = await msg.getChat();

    if (!username) {
      await msg.reply("⚠️ Gunakan format: *!osint <username>*\nContoh: !osint anonym_jkt48");
      return;
    }

    // Simulate human read & typing delay
    const readDelay = Math.floor(Math.random() * 1500) + 1500;
    await new Promise((resolve) => setTimeout(resolve, readDelay));
    await chat.sendStateTyping();

    const typingDelay = Math.floor(Math.random() * 2000) + 2000;
    await new Promise((resolve) => setTimeout(resolve, typingDelay));

    try {
      await chat.sendMessage(
        `⏳ Mencari jejak digital untuk username: *${username}*...\nHarap tunggu sebentar, proses memakan waktu 10-15 detik. (Anti-Ban Delay Active)`
      );

      const results = await scanUsernameSites(username);
      const found = results.filter((r) => r.exists);

      await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 2000) + 2500));
      await chat.sendStateTyping();
      await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 1500) + 1500));

      let replyText = `🎯 *OSINT Report untuk: ${username}*\n\n`;
      if (found.length > 0) {
        replyText += `✅ Ditemukan di ${found.length} situs:\n`;
        found.forEach((site) => {
          replyText += `- ${site.name}: ${site.url}\n`;
        });
      } else {
        replyText += `❌ Tidak ditemukan di platform utama.`;
      }

      replyText += `\n\n_Powered by JST-OSINT_`;
      await msg.reply(replyText);
    } catch (error) {
      console.error("[WhatsApp] OSINT error:", error);
      await chat.sendStateTyping();
      await msg.reply(`❌ Terjadi kesalahan saat melakukan pencarian.`);
    }
  });

  instance.initialize().catch((err) => {
    console.error("[WhatsApp] Initialization failed:", err);
    botStatus = "ERROR";
    botError = err instanceof Error ? err.message : String(err);
    if (client === instance) {
      client = null;
    }
    instance.destroy().catch(() => {});
  });
};

export const getBotStatus = () => {
  return { status: botStatus, qr: qrCodeDataUrl, error: botError };
};

export const resetBot = async () => {
  botStatus = "DISCONNECTED";
  botError = null;
  qrCodeDataUrl = null;
  const activeClient = client;
  client = null;
  if (activeClient) {
    await activeClient.destroy().catch(() => {});
  }
};
