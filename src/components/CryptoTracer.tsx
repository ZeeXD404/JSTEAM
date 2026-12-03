import React, { useState } from "react";
import {
  Wallet,
  Search,
  Loader2,
  ShieldAlert,
  ExternalLink,
  Download,
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Copy,
  Check,
  Activity
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { traceCryptoWallet, downloadExportFile } from "../services/osintService";
import { CryptoWalletResult } from "../types";
import { copyToClipboard } from "../utils/clipboard";

export default function CryptoTracer() {
  const [address, setAddress] = useState("");
  const [chain, setChain] = useState<"auto" | "btc" | "eth" | "trx" | "sol">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CryptoWalletResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleTrace = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = address.trim();
    if (!clean) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await traceCryptoWallet(clean, chain);
      setResult(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "Gagal melacak alamat blockchain.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const ok = await copyToClipboard(result.address);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleExport = () => {
    if (!result) return;
    downloadExportFile(
      `crypto_${result.chain.toLowerCase()}_${result.address.slice(0, 10)}.json`,
      JSON.stringify({ timestamp: new Date().toISOString(), ...result }, null, 2),
      "application/json"
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Crypto Wallet Tracer
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          On-Chain Balance, Token &amp; Transaction Recon (BTC / ETH / TRON / SOL)
        </p>
      </div>

      <form onSubmit={handleTrace} className="max-w-4xl mx-auto space-y-3">
        <div className="flex flex-col sm:flex-row gap-0 group">
          <select
            value={chain}
            onChange={(e) => setChain(e.target.value as any)}
            className="bg-black border border-cyber-border sm:border-r-0 px-4 py-3.5 sm:py-4 font-mono text-xs text-cyber-red uppercase focus:outline-none focus:border-cyber-red"
          >
            <option value="auto">AUTO-DETEKSI</option>
            <option value="btc">BITCOIN (BTC)</option>
            <option value="eth">ETHEREUM (ETH)</option>
            <option value="trx">TRON / USDT (TRX)</option>
            <option value="sol">SOLANA (SOL)</option>
          </select>
          <div className="relative flex-1">
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="MASUKKAN ALAMAT WALLET (bc1..., 0x..., T..., Solana)..."
              className="tactical-input sm:border-r-0 pr-10"
            />
            <Wallet className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/30 group-focus-within:text-cyber-red/70 transition-colors pointer-events-none" />
          </div>
          <button type="submit" disabled={loading || !address.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
            {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
            LACAK
          </button>
        </div>
      </form>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-4xl mx-auto p-4 bg-cyber-red/10 border border-cyber-red text-cyber-red text-center font-mono text-xs uppercase flex items-center justify-center gap-2"
          >
            <ShieldAlert className="size-4 shrink-0" />
            {error}
          </motion.div>
        )}

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-6xl mx-auto space-y-6"
          >
            {/* Wallet Summary */}
            <div className="tactical-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cyber-border pb-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
                    <span className="px-2.5 py-0.5 bg-cyber-red text-black font-bold">{result.chain}</span>
                    <span className="text-gray-300">{result.network}</span>
                    <span className="text-cyber-red">• {result.walletType}</span>
                    {result.ensName && <span className="text-emerald-400">• ENS: {result.ensName}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm sm:text-base text-white break-all">{result.address}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="p-2 border border-cyber-border bg-black text-gray-300 hover:text-cyber-red hover:border-cyber-red shrink-0 cursor-pointer"
                      title="Salin Alamat"
                    >
                      {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={result.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-4 py-2 border border-cyber-border bg-black text-gray-200 hover:border-cyber-red hover:text-cyber-red font-mono text-[11px] uppercase flex items-center gap-1.5 transition-colors"
                  >
                    EXPLORER <ExternalLink className="size-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="min-h-[38px] px-4 py-2 bg-cyber-red/10 border border-cyber-red/40 hover:bg-cyber-red hover:text-black text-cyber-red font-mono text-[11px] uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="size-3.5" /> EXPORT_JSON
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
                <div className="bg-black/40 p-4 border border-cyber-border/60">
                  <div className="text-[11px] text-gray-400 uppercase">Saldo_Saat_Ini</div>
                  <div className="text-lg font-bold text-emerald-400 mt-1">{result.balance}</div>
                </div>
                <div className="bg-black/40 p-4 border border-cyber-border/60">
                  <div className="text-[11px] text-gray-400 uppercase">Total_Transaksi</div>
                  <div className="text-lg font-bold text-white mt-1">{result.txCount} TX</div>
                </div>
                {result.totalReceived && (
                  <div className="bg-black/40 p-4 border border-cyber-border/60">
                    <div className="text-[11px] text-gray-400 uppercase">Total_Masuk</div>
                    <div className="text-sm font-bold text-gray-200 mt-1">{result.totalReceived}</div>
                  </div>
                )}
                {result.totalSent && (
                  <div className="bg-black/40 p-4 border border-cyber-border/60">
                    <div className="text-[11px] text-gray-400 uppercase">Total_Keluar</div>
                    <div className="text-sm font-bold text-gray-200 mt-1">{result.totalSent}</div>
                  </div>
                )}
              </div>
            </div>

            {/* TRC-20 / Token Balances */}
            {result.tokens.length > 0 && (
              <div className="tactical-card p-5 sm:p-6 space-y-4">
                <h3 className="text-xs font-mono font-bold text-cyber-red uppercase tracking-widest flex items-center gap-2">
                  <Coins className="size-4" /> Aset_Token_Terkait ({result.tokens.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
                  {result.tokens.map((tok, i) => (
                    <div key={i} className="p-3 bg-black/40 border border-cyber-border/60">
                      <div className="text-[11px] text-gray-400 uppercase truncate">{tok.name}</div>
                      <div className="text-white font-bold mt-1">
                        {tok.balance} {tok.symbol}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Transactions */}
            <div className="tactical-card p-5 sm:p-6 space-y-4">
              <h3 className="text-xs font-mono font-bold text-cyber-red uppercase tracking-widest flex items-center gap-2">
                <Activity className="size-4" /> Riwayat_Transaksi_Terbaru ({result.recentTxs.length})
              </h3>
              {result.recentTxs.length > 0 ? (
                <div className="space-y-2.5 font-mono text-xs tabular-nums">
                  {result.recentTxs.map((tx) => (
                    <a
                      key={tx.hash}
                      href={tx.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 bg-black/40 border border-cyber-border/60 hover:border-cyber-red/50 flex flex-wrap items-center justify-between gap-3 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {tx.direction === "IN" ? (
                          <ArrowDownLeft className="size-4 text-emerald-400 shrink-0" />
                        ) : (
                          <ArrowUpRight className="size-4 text-cyber-red shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-white truncate max-w-xs sm:max-w-md group-hover:text-cyber-red transition-colors">
                            {tx.hash}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {tx.timestamp ? new Date(tx.timestamp).toLocaleString("id-ID") : "Pending / Unknown time"} •{" "}
                            {tx.confirmed ? "TERKONFIRMASI" : "BELUM TERKONFIRMASI"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-bold ${
                            tx.direction === "IN" ? "text-emerald-400" : tx.direction === "OUT" ? "text-cyber-red" : "text-gray-200"
                          }`}
                        >
                          {tx.direction === "IN" ? "+" : tx.direction === "OUT" ? "-" : ""}
                          {tx.amount}
                        </span>
                        <ExternalLink className="size-3.5 text-gray-400 group-hover:text-cyber-red" />
                      </div>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="p-6 bg-black/30 border border-cyber-border text-center font-mono text-xs text-gray-400">
                  Belum ada riwayat transaksi publik yang tercatat pada alamat ini.
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
