import TelegramBot from "node-telegram-bot-api";
import fs from "fs";
import path from "path";
import { scanUsernameSites } from "./osint.js";

let bot: TelegramBot | null = null;
let botStatus: "DISCONNECTED" | "RUNNING" | "ERROR" = "DISCONNECTED";
let botError: string | null = null;
let botUsername: string | null = null;
let initInProgress = false;

const TOKEN_FILE = path.join(process.cwd(), ".telegram_token");

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function stopCurrentBot() {
  if (!bot) return;
  const activeBot = bot;
  bot = null;
  try {
    await activeBot.stopPolling({ cancel: true, reason: "Bot stopped or restarted" });
  } catch (err) {
    console.error("[Telegram] Error stopping polling:", err);
  }
  activeBot.removeAllListeners();
}

export const initTelegramBot = async (
  token?: string
): Promise<{ success: boolean; error?: string; botUsername?: string | null }> => {
  if (initInProgress) {
    return { success: false, error: "Inisialisasi bot sedang berlangsung, coba sesaat lagi." };
  }

  initInProgress = true;
  try {
    await stopCurrentBot();

    let finalToken = (token || process.env.TELEGRAM_BOT_TOKEN || "").trim();

    if (!finalToken && fs.existsSync(TOKEN_FILE)) {
      try {
        finalToken = fs.readFileSync(TOKEN_FILE, "utf-8").trim();
      } catch (err) {
        console.error("[Telegram] Failed to read token file", err);
      }
    }

    if (!finalToken) {
      botStatus = "DISCONNECTED";
      botError = null;
      botUsername = null;
      return { success: false, error: "Token bot belum dikonfigurasi." };
    }

    const instance = new TelegramBot(finalToken, { polling: { autoStart: false } });

    instance.on("error", (error) => {
      console.error("[Telegram] Bot error:", error);
    });

    instance.on("polling_error", async (error: any) => {
      const msg = error?.message || String(error);
      console.error("[Telegram] Polling error:", msg);

      // Only stop permanently on fatal token/auth errors
      if (msg.includes("401") || msg.includes("404") || msg.toLowerCase().includes("unauthorized")) {
        botStatus = "ERROR";
        botError = "Token bot tidak valid atau telah dicabut (401/404).";
        botUsername = null;
        if (bot === instance) {
          await stopCurrentBot();
        }
      }
    });

    const sendMenu = async (chatId: number) => {
      const menuMessage =
        `🛡️ <b>JST-OSINT Telegram Bot</b> 🛡️\n\n` +
        `Selamat datang di layanan <b>JakartaSecTeam OSINT Bot</b>.\n\n` +
        `<b>Perintah yang tersedia:</b>\n` +
        `• /osint &lt;username&gt; — Lacak jejak digital username\n` +
        `• /ping — Cek status server &amp; bot\n` +
        `• /menu — Tampilkan menu perintah ini\n\n` +
        `Contoh: <code>/osint anonym_jkt48</code>`;

      try {
        await instance.sendMessage(chatId, menuMessage, { parse_mode: "HTML" });
      } catch (err) {
        console.error("[Telegram] Failed to send menu:", err);
      }
    };

    instance.onText(/^\/start(?:@\w+)?(?:\s|$)/i, async (msg) => {
      await sendMenu(msg.chat.id);
    });

    instance.onText(/^\/(?:help|menu)(?:@\w+)?(?:\s|$)/i, async (msg) => {
      await sendMenu(msg.chat.id);
    });

    instance.onText(/^\/ping(?:@\w+)?(?:\s|$)/i, async (msg) => {
      try {
        await instance.sendMessage(msg.chat.id, "✅ Server JST-OSINT Online dan Siap!");
      } catch (err) {
        console.error("[Telegram] Failed to send ping reply:", err);
      }
    });

    instance.onText(/^\/osint(?:@\w+)?(?:\s+(.*))?$/is, async (msg, match) => {
      const chatId = msg.chat.id;
      const username = match?.[1]?.trim() || "";

      if (!username) {
        try {
          await instance.sendMessage(
            chatId,
            "⚠️ Mohon masukkan username target.\nContoh: <code>/osint anonym_jkt48</code>",
            { parse_mode: "HTML" }
          );
        } catch (err) {
          console.error("[Telegram] Failed to send usage prompt:", err);
        }
        return;
      }

      try {
        await instance.sendMessage(
          chatId,
          `⏳ Mencari jejak digital untuk username: <b>${escapeHtml(username)}</b>...\nMohon tunggu 10-15 detik.`,
          { parse_mode: "HTML" }
        );
      } catch (err) {
        console.error("[Telegram] Failed to send searching status:", err);
      }

      try {
        const results = await scanUsernameSites(username);
        const found = results.filter((r) => r.exists);

        let replyText = `🎯 <b>OSINT Report untuk: ${escapeHtml(username)}</b>\n\n`;
        if (found.length > 0) {
          replyText += `✅ Ditemukan di <b>${found.length}</b> dari ${results.length} situs:\n`;
          for (const site of found) {
            const line = `• <a href="${escapeHtml(site.url)}">${escapeHtml(site.name)}</a>\n`;
            if (replyText.length + line.length > 3900) {
              replyText += `...dan lainnya.\n`;
              break;
            }
            replyText += line;
          }
        } else {
          replyText += `❌ Tidak ditemukan di platform utama.`;
        }

        replyText += `\n<i>Powered by JST-OSINT</i>`;

        await instance.sendMessage(chatId, replyText, {
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true }
        });
      } catch (error) {
        console.error("[Telegram] OSINT scan error:", error);
        try {
          await instance.sendMessage(chatId, "❌ Terjadi kesalahan saat melakukan pemindaian OSINT.");
        } catch (sendErr) {
          console.error("[Telegram] Failed to send error message:", sendErr);
        }
      }
    });

    // Verify token & clear any stale webhook before polling
    const me = await instance.getMe();
    await instance.deleteWebhook({ drop_pending_updates: false }).catch(() => {});

    bot = instance;
    botUsername = me.username ?? null;
    botStatus = "RUNNING";
    botError = null;

    await instance.startPolling();

    // Register slash command suggestions (non-fatal if Telegram rate-limits)
    instance
      .setMyCommands([
        { command: "start", description: "Tampilkan menu utama bot" },
        { command: "osint", description: "Lacak jejak digital username" },
        { command: "ping", description: "Cek status server OSINT" },
        { command: "menu", description: "Tampilkan daftar perintah" }
      ])
      .catch(() => {});

    // Persist token after verification succeeds
    try {
      fs.writeFileSync(TOKEN_FILE, finalToken);
    } catch (err) {
      console.error("[Telegram] Failed to write token file", err);
    }

    console.log(`[Telegram] Bot @${botUsername ?? "unknown"} initialized and polling.`);
    return { success: true, botUsername };
  } catch (error: any) {
    console.error("[Telegram] Initialization failed:", error);
    const errMsg = error?.message || String(error);
    botStatus = "ERROR";
    botError = errMsg.includes("401") ? "Token bot tidak valid (401 Unauthorized)." : errMsg;
    botUsername = null;
    await stopCurrentBot();
    return { success: false, error: botError };
  } finally {
    initInProgress = false;
  }
};

export const getTelegramBotStatus = () => {
  return { status: botStatus, error: botError, username: botUsername };
};

export const resetTelegramBot = async () => {
  botStatus = "DISCONNECTED";
  botError = null;
  botUsername = null;
  await stopCurrentBot();

  if (fs.existsSync(TOKEN_FILE)) {
    try {
      fs.unlinkSync(TOKEN_FILE);
    } catch (err) {
      console.error("[Telegram] Failed to delete token file", err);
    }
  }
};
