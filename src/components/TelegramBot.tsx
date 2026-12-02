import React, { useState, useEffect } from 'react';
import { Bot, RefreshCw, Server, ShieldCheck, Power, Send } from 'lucide-react';
import axios from 'axios';
import { getApiBaseUrl } from '../services/osintService';

interface BotStatus {
  status: string;
  error?: string | null;
  username?: string | null;
}

export default function TelegramBot() {
  const [botStatus, setBotStatus] = useState<BotStatus>({ status: 'DISCONNECTED', error: null, username: null });
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const checkStatus = async () => {
    try {
      const response = await axios.get(`${getApiBaseUrl()}/api/telegram/status`);
      setBotStatus(response.data);
    } catch (error) {
      console.error('Failed to fetch bot status', error);
    }
  };

  useEffect(() => {
    checkStatus();
    const interval = setInterval(checkStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleStartBot = async () => {
    const trimmed = token.trim();
    if (!trimmed) return;
    setLoading(true);
    setActionError(null);
    try {
      await axios.post(`${getApiBaseUrl()}/api/telegram/start`, { token: trimmed });
      await checkStatus();
    } catch (error: any) {
      const msg = error?.response?.data?.error || error?.message || 'Gagal memulai bot Telegram.';
      setActionError(msg);
      await checkStatus();
    } finally {
      setLoading(false);
    }
  };

  const handleResetBot = async () => {
    setLoading(true);
    setActionError(null);
    try {
      await axios.post(`${getApiBaseUrl()}/api/telegram/reset`);
      setToken('');
      await checkStatus();
    } catch (error: any) {
      setActionError(error?.response?.data?.error || 'Gagal menghentikan bot.');
    } finally {
      setLoading(false);
    }
  };

  const displayError = actionError || botStatus.error;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="border border-cyber-border bg-black/40 p-6 relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
          <Send className="w-32 h-32" />
        </div>

        <div className="relative z-10 flex items-center gap-4 mb-6">
          <div className="p-3 bg-[#0088cc]/10 border border-[#0088cc]/30">
            <Send className="w-6 h-6 text-[#0088cc]" />
          </div>
          <div>
            <h2 className="text-xl font-mono uppercase tracking-[0.2em] text-white">TELEGRAM OSINT BOT</h2>
            <p className="text-xs font-mono text-gray-500 uppercase tracking-widest mt-1">Integrasi JSTeam OSINT Bot via Telegram API</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="flex flex-col space-y-4 font-mono text-sm border-l-2 border-cyber-border pl-4 py-2">
              <div className="flex justify-between text-gray-400">
                <span>STATUS KONEKSI:</span>
                <span className={`font-bold ${botStatus.status === 'RUNNING' ? 'text-green-500' : botStatus.status === 'ERROR' ? 'text-cyber-red' : 'text-yellow-500'}`}>
                  {botStatus.status}
                </span>
              </div>
              {botStatus.username && (
                <div className="flex justify-between text-gray-400 text-xs">
                  <span>BOT USERNAME:</span>
                  <span className="text-[#0088cc] font-bold">@{botStatus.username}</span>
                </div>
              )}
              {displayError && (
                <div className="text-xs text-cyber-red border border-cyber-red/30 bg-cyber-red/10 p-2 mt-2 break-words">
                  Error: {displayError}
                </div>
              )}
              <div className="text-xs text-gray-600 block mt-2">
                *Gunakan tab ini untuk menyiapkan bot OSINT JSTeam melalui Telegram menggunakan Bot Token dari BotFather.
              </div>
            </div>

            {botStatus.status === 'DISCONNECTED' || botStatus.status === 'ERROR' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-cyber-red uppercase tracking-widest mb-2">Bot Token</label>
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Contoh: 123456789:ABCDefgh..."
                    className="w-full bg-black border border-cyber-border p-3 text-white font-mono text-sm focus:border-cyber-red focus:outline-none focus:ring-1 focus:ring-cyber-red/50 transition-all placeholder:text-gray-700"
                  />
                </div>
                <button
                  onClick={handleStartBot}
                  disabled={loading || !token.trim()}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#0088cc] text-white font-mono font-bold text-xs tracking-widest uppercase hover:bg-[#0088cc]/90 transition-colors disabled:opacity-50"
                >
                  {loading ? <RefreshCw className="size-4 animate-spin" /> : <Power className="size-4" />}
                  MULAI BOT
                </button>
              </div>
            ) : (
              <button
                onClick={handleResetBot}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-black text-[#0088cc] font-mono font-bold text-xs tracking-widest uppercase hover:bg-[#0088cc]/10 border border-[#0088cc] transition-colors disabled:opacity-50"
              >
                <Power className="size-4" />
                HENTIKAN / RESET
              </button>
            )}
          </div>

          <div className="flex flex-col items-center justify-center bg-black border border-cyber-border p-8 min-h-[300px]">
            {botStatus.status === 'RUNNING' ? (
              <div className="flex flex-col items-center text-green-500">
                <Server className="size-16 mb-4" />
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-center">
                  Bot Telegram Aktif
                  {botStatus.username && <span className="block text-[#0088cc] mt-1">@{botStatus.username}</span>}
                  <span className="text-[10px] text-gray-500 mt-2 block tracking-normal">Siap menerima perintah /start &amp; /osint.</span>
                </p>
              </div>
            ) : botStatus.status === 'ERROR' ? (
              <div className="flex flex-col items-center text-cyber-red">
                <ShieldCheck className="size-16 mb-4 opacity-50" />
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-center">
                  Gagal Memulai Bot
                  <span className="text-[10px] text-gray-500 mt-2 block tracking-normal">Periksa kembali Token yang dimasukkan.</span>
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center text-gray-700">
                <Bot className="size-16 mb-4" />
                <p className="font-mono text-xs uppercase tracking-[0.2em]">Offline</p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-cyber-border/50">
          <h3 className="font-mono text-[#0088cc] text-sm uppercase tracking-widest mb-4">Cara Penggunaan Command Bot</h3>
          <div className="bg-black border border-cyber-border p-4 font-mono text-xs text-gray-400 space-y-2">
            <p className="text-white">Kirim pesan ke bot Telegram dengan format:</p>
            <p className="text-cyber-green bg-green-900/20 px-3 py-2 border border-green-500/20">/osint &lt;username target&gt;</p>
            <p className="mt-4 italic">Contoh:</p>
            <p className="text-gray-300">/osint anonym_jkt48</p>
            <p className="text-gray-300 mt-4 pt-4 border-t border-cyber-border/30">
              Perintah lain: <span className="text-cyber-green">/start</span>, <span className="text-cyber-green">/menu</span>, <span className="text-cyber-green">/ping</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
