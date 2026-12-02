import TelegramBot from 'node-telegram-bot-api';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

let bot: TelegramBot | null = null;
let botStatus: 'DISCONNECTED' | 'RUNNING' | 'ERROR' = 'DISCONNECTED';
let botError: string | null = null;

const TOKEN_FILE = path.join(process.cwd(), '.telegram_token');

export const initTelegramBot = (token?: string) => {
  if (bot) {
    bot.stopPolling();
    bot = null;
  }

  let finalToken = token || process.env.TELEGRAM_BOT_TOKEN;

  // If no token provided, try to read from file
  if (!finalToken && fs.existsSync(TOKEN_FILE)) {
      try {
          finalToken = fs.readFileSync(TOKEN_FILE, 'utf-8').trim();
      } catch (err) {
          console.error('[Telegram] Failed to read token file', err);
      }
  }

  if (!finalToken) {
      botStatus = 'DISCONNECTED';
      return;
  }

  // Save the token to file for persistence across dev server restarts
  try {
      fs.writeFileSync(TOKEN_FILE, finalToken);
  } catch (err) {
      console.error('[Telegram] Failed to write token file', err);
  }

  try {
    botStatus = 'RUNNING';
    botError = null;
    bot = new TelegramBot(finalToken, { polling: true });

    bot.on('polling_error', (error) => {
      console.error('[Telegram] Polling error:', error);
      botStatus = 'ERROR';
      botError = error.message || String(error);
      if (bot) {
        bot.stopPolling();
        bot = null;
      }
    });

    bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      const welcomeMessage = `🛡️ *JSTeam OSINT Bot* 🛡️\n\nSelamat datang di layanan JSTeam OSINT Bot.\n\nPerintah yang tersedia:\n/osint <username> - Melacak jejak digital berdasarkan username\n/ping - Cek status server`;
      if (bot) {
        bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown' });
      }
    });

    bot.onText(/\/ping/, (msg) => {
      const chatId = msg.chat.id;
      if (bot) {
        bot.sendMessage(chatId, '✅ Server OSINT Online dan Siap!');
      }
    });

    bot.onText(/\/osint (.+)/, async (msg, match) => {
      const chatId = msg.chat.id;
      if (!bot) return;

      const username = match ? match[1].trim() : '';
      if (!username) {
        bot.sendMessage(chatId, '⚠️ Mohon berikan username. Contoh: /osint anonym_jkt48');
        return;
      }

      bot.sendMessage(chatId, `⏳ Mencari jejak digital untuk username: *${username}*...\nMohon tunggu, proses ini dapat memakan waktu 10-15 detik.`, { parse_mode: 'Markdown' });
      
      try {
        const response = await axios.post('http://127.0.0.1:3000/api/osint/username', { username });
        const results: any[] = response.data;
        const found = results.filter((r) => r.exists);
        
        let replyText = `🎯 *OSINT Report untuk: ${username}*\n\n`;
        if (found.length > 0) {
          replyText += `✅ Ditemukan di ${found.length} situs:\n`;
          found.forEach((site) => {
              replyText += `- [${site.name}](${site.url})\n`;
          });
        } else {
          replyText += `❌ Tidak ditemukan di platform utama.`;
        }
        
        replyText += `\n\n_Powered by JSTeam_`;
        
        bot.sendMessage(chatId, replyText, { parse_mode: 'Markdown', disable_web_page_preview: true });

      } catch (error) {
        bot.sendMessage(chatId, `❌ Terjadi kesalahan saat menghubungi server OSINT internal.`);
      }
    });

    console.log('[Telegram] Bot initialized successfully.');
  } catch (error) {
    console.error('[Telegram] Initialization failed:', error);
    botStatus = 'ERROR';
    botError = error instanceof Error ? error.message : String(error);
    if (bot) {
        bot.stopPolling();
        bot = null;
    }
  }
};

export const getTelegramBotStatus = () => {
    return { status: botStatus, error: botError };
};

export const resetTelegramBot = () => {
    botStatus = 'DISCONNECTED';
    botError = null;
    if (bot) {
        bot.stopPolling();
        bot = null;
    }
    
    if (fs.existsSync(TOKEN_FILE)) {
        try {
            fs.unlinkSync(TOKEN_FILE);
        } catch (err) {
            console.error('[Telegram] Failed to delete token file', err);
        }
    }
};
