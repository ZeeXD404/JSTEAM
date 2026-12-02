import React, { useState, useMemo } from "react";
import { scanUsername, downloadExportFile } from "../services/osintService";
import { UsernameScanResult } from "../types";
import {
  Search,
  Loader2,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Download,
  Filter,
  Globe
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const CATEGORIES = ["SEMUA", "DITEMUKAN", "TERBATAS", "Social", "Developer", "Media", "Community", "Commerce"] as const;

function buildPreviewVariants(raw: string): string[] {
  const normalized = raw.trim().replace(/\s+/g, " ");
  if (!/\s/.test(normalized)) return [];
  const tokens = normalized
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  if (tokens.length === 0) return [];
  return Array.from(new Set([tokens.join(""), tokens.join("."), tokens.join("_"), tokens.join("-")]));
}

function getGoogleSitePivot(siteName: string, query: string): string {
  const domainMap: Record<string, string> = {
    Instagram: "instagram.com",
    Facebook: "facebook.com",
    TikTok: "tiktok.com",
    "Twitter (X)": "x.com",
    LinkedIn: "linkedin.com",
    GitHub: "github.com",
    YouTube: "youtube.com",
    Threads: "threads.net"
  };
  const domain = domainMap[siteName];
  const q = domain ? `site:${domain} "${query}"` : `"${siteName}" "${query}"`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

export default function UsernameSearch() {
  const [username, setUsername] = useState("");
  const [searchedTarget, setSearchedTarget] = useState("");
  const [results, setResults] = useState<UsernameScanResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("SEMUA");
  const [searchFilter, setSearchFilter] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = username.trim().replace(/\s+/g, " ");
    if (!clean) return;

    setLoading(true);
    setError("");
    setResults([]);
    setSearchedTarget(clean);
    setActiveFilter("SEMUA");
    setSearchFilter("");

    try {
      const data = await scanUsername(clean);
      setResults(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "COMMUNICATION_LINK_FAILURE");
    } finally {
      setLoading(false);
    }
  };

  const variants = useMemo(() => buildPreviewVariants(searchedTarget), [searchedTarget]);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (activeFilter === "DITEMUKAN" && !r.exists) return false;
      if (activeFilter === "TERBATAS" && !r.blocked) return false;
      if (
        activeFilter !== "SEMUA" &&
        activeFilter !== "DITEMUKAN" &&
        activeFilter !== "TERBATAS" &&
        r.category !== activeFilter
      ) {
        return false;
      }
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          (r.matchedHandle && r.matchedHandle.toLowerCase().includes(q)) ||
          (r.title && r.title.toLowerCase().includes(q)) ||
          (r.bio && r.bio.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [results, activeFilter, searchFilter]);

  const foundCount = useMemo(() => results.filter((r) => r.exists).length, [results]);
  const blockedCount = useMemo(() => results.filter((r) => r.blocked).length, [results]);

  const handleExportJson = () => {
    downloadExportFile(
      `jst-osint-username-${searchedTarget || username.trim()}.json`,
      JSON.stringify(
        {
          target: searchedTarget || username.trim(),
          variantsTested: variants,
          timestamp: new Date().toISOString(),
          foundCount,
          blockedCount,
          totalChecked: results.length,
          results
        },
        null,
        2
      ),
      "application/json"
    );
  };

  const handleExportCsv = () => {
    const header = "Platform,Category,MatchedHandle,Exists,LoginWall_Blocked,HTTP_Status,Latency_ms,URL,Title,Note\n";
    const rows = results
      .map((r) => {
        const escape = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        return [
          escape(r.name),
          escape(r.category),
          escape(r.matchedHandle),
          r.exists,
          Boolean(r.blocked),
          r.status ?? "",
          r.latencyMs ?? "",
          escape(r.url),
          escape(r.title),
          escape(r.note)
        ].join(",");
      })
      .join("\n");
    downloadExportFile(
      `jst-osint-username-${searchedTarget || username.trim()}.csv`,
      header + rows,
      "text/csv;charset=utf-8;"
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white">
          Pemindaian Identitas
        </h2>
        <p className="text-[10px] text-gray-500 mt-2 font-mono uppercase tracking-widest">
          Username &amp; Full-Name Variant Recon + Metadata Extraction
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0 group">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="USERNAME ATAU NAMA LENGKAP (CONTOH: Herman Dirgantara)..."
          className="tactical-input sm:border-r-0"
        />
        <button type="submit" disabled={loading || !username.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
          EKSEKUSI
        </button>
      </form>

      {error && (
        <div className="text-red-500 font-mono text-center bg-red-500/5 border-l-2 border-red-500 p-4">
          [ CRITICAL_ERROR: {error} ]
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-4">
          {/* Spaced full-name notice + Google Index Pivot */}
          {variants.length > 0 && (
            <div className="bg-black/60 border border-cyber-red/30 p-4 space-y-3 font-mono">
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-300">
                <span className="text-cyber-red font-bold uppercase">VARIAN HANDLE OTOMATIS:</span>
                {variants.map((v) => (
                  <span key={v} className="px-2 py-0.5 bg-black border border-cyber-border text-white">
                    {v}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                <span className="text-gray-400 flex items-center gap-1 uppercase">
                  <Globe className="size-3.5 text-cyber-red" /> Cari Nama Lengkap di Google:
                </span>
                {[
                  { label: "Instagram", domain: "instagram.com" },
                  { label: "Facebook", domain: "facebook.com" },
                  { label: "LinkedIn", domain: "linkedin.com" },
                  { label: "TikTok", domain: "tiktok.com" },
                  { label: "Semua Web", domain: "" }
                ].map((item) => (
                  <a
                    key={item.label}
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      item.domain ? `site:${item.domain} "${searchedTarget}"` : `"${searchedTarget}"`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-cyber-red/10 border border-cyber-red/30 text-cyber-red hover:bg-cyber-red hover:text-black transition-colors flex items-center gap-1"
                  >
                    {item.label} <ExternalLink className="size-3" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center bg-black/60 border border-cyber-border p-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveFilter(cat)}
                  className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider border transition-colors ${
                    activeFilter === cat
                      ? "bg-cyber-red text-black border-cyber-red font-bold"
                      : "bg-black/60 text-gray-400 border-cyber-border hover:text-white"
                  }`}
                >
                  {cat === "DITEMUKAN"
                    ? `DITEMUKAN (${foundCount})`
                    : cat === "TERBATAS"
                    ? `LOGIN WALL (${blockedCount})`
                    : cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-48">
                <Filter className="size-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter situs..."
                  className="w-full bg-black border border-cyber-border pl-8 pr-3 py-1.5 text-xs font-mono text-white focus:border-cyber-red focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-3 py-1.5 border border-cyber-border bg-black text-gray-300 hover:border-cyber-red hover:text-cyber-red font-mono text-[10px] uppercase flex items-center gap-1.5 transition-colors"
              >
                <Download className="size-3.5" /> JSON
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-1.5 border border-cyber-border bg-black text-gray-300 hover:border-cyber-red hover:text-cyber-red font-mono text-[10px] uppercase flex items-center gap-1.5 transition-colors"
              >
                <Download className="size-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AnimatePresence>
              {filteredResults.map((result, idx) => (
                <motion.div
                  key={result.name}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(idx * 0.01, 0.25) }}
                  className={`tactical-card flex flex-col justify-between p-4 min-w-0 gap-3 ${
                    result.exists
                      ? "border-cyber-red bg-cyber-red/5"
                      : result.blocked
                      ? "border-yellow-500/50 bg-yellow-500/5"
                      : "opacity-35 grayscale"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {result.exists && result.avatar && (
                        <img
                          src={result.avatar}
                          alt={result.name}
                          className="size-8 rounded border border-cyber-red/40 object-cover shrink-0 bg-black"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[10px] uppercase tracking-tighter truncate ${
                              result.blocked ? "text-yellow-400" : "text-cyber-red"
                            }`}
                          >
                            {result.name}
                          </span>
                          {result.category && (
                            <span className="font-mono text-[8px] text-gray-500 border border-cyber-border px-1.5 py-0.5 uppercase">
                              {result.category}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold truncate text-white tracking-wider block mt-0.5">
                          {result.exists || result.blocked ? result.matchedHandle || searchedTarget : "____"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {result.exists || result.blocked ? (
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={
                            result.blocked
                              ? "text-yellow-400 hover:text-white transition-colors"
                              : "text-cyber-red hover:text-white transition-colors"
                          }
                          title="Buka Profil"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      ) : (
                        <ShieldAlert className="size-4 text-neutral-800" />
                      )}
                      {result.exists && <ShieldCheck className="size-4 text-cyber-red" />}
                      {result.blocked && <AlertTriangle className="size-4 text-yellow-400" />}
                    </div>
                  </div>

                  {result.exists && (result.title || result.bio) && (
                    <div className="border-t border-cyber-border/50 pt-2 space-y-1 font-mono text-[10px]">
                      {result.title && <p className="text-gray-200 truncate">{result.title}</p>}
                      {result.bio && <p className="text-gray-500 line-clamp-2 leading-relaxed">{result.bio}</p>}
                    </div>
                  )}

                  {result.note && (
                    <div className="border-t border-cyber-border/50 pt-2 space-y-1.5 font-mono text-[10px]">
                      <p className={result.blocked ? "text-yellow-300/90 leading-snug" : "text-gray-400 leading-snug"}>
                        {result.note}
                      </p>
                      {result.blocked && (
                        <a
                          href={getGoogleSitePivot(result.name, searchedTarget)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-yellow-400 hover:text-white underline"
                        >
                          Cek via Google Index <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex justify-between items-center font-mono text-[9px] text-gray-600 pt-1">
                    <span>{result.blocked ? "LOGIN WALL" : `HTTP ${result.status ?? "-"}`}</span>
                    <span>{typeof result.latencyMs === "number" ? `${result.latencyMs}ms` : "-"}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="bg-black/80 border border-cyber-border p-4 font-mono text-[9px] text-gray-600 uppercase tracking-widest flex flex-col sm:flex-row justify-between items-center gap-4">
            <span>
              RINGKASAN_HASIL: {foundCount} AKTIF // {blockedCount} LOGIN WALL // {results.length} DIPERIKSA
            </span>
            <span className="text-cyber-red/40">JAKARTA_SEC_TEAM // UNIT_INTEL</span>
          </div>
        </div>
      )}
    </div>
  );
}
