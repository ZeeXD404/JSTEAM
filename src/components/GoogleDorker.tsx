import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Search,
  ExternalLink,
  ShieldAlert,
  FileCode,
  Database,
  Key,
  HardDrive,
  Terminal as TerminalIcon,
  Copy,
  Check,
  Radar,
  Loader2,
  Download
} from "lucide-react";
import { runDomainRecon, downloadExportFile } from "../services/osintService";
import { DomainReconResult } from "../types";
import { copyToClipboard } from "../utils/clipboard";

interface DorkCategory {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  queries: {
    label: string;
    query: (target: string) => string;
  }[];
}

const dorkCategories: DorkCategory[] = [
  {
    id: "files",
    name: "Exposed Files",
    icon: FileCode,
    queries: [
      { label: "PDF Documents", query: (t) => `site:${t} filetype:pdf` },
      { label: "Excel Spreadsheets", query: (t) => `site:${t} filetype:xls OR filetype:xlsx` },
      { label: "Word Documents", query: (t) => `site:${t} filetype:doc OR filetype:docx` },
      { label: "Backup Files", query: (t) => `site:${t} filetype:bak OR filetype:old OR filetype:zip` }
    ]
  },
  {
    id: "config",
    name: "Configurations",
    icon: HardDrive,
    queries: [
      { label: "Environment Files", query: (t) => `site:${t} ".env" OR ".git" OR ".svn"` },
      { label: "PHP Configs", query: (t) => `site:${t} "config.php" OR "wp-config.php"` },
      { label: "Web Configs", query: (t) => `site:${t} filetype:config "connectionString"` },
      { label: "PHP Info", query: (t) => `site:${t} "phpinfo()"` }
    ]
  },
  {
    id: "database",
    name: "Database & Logs",
    icon: Database,
    queries: [
      { label: "SQL Dumps", query: (t) => `site:${t} filetype:sql OR intext:"sql dump"` },
      { label: "Access Logs", query: (t) => `site:${t} filetype:log "access" OR "error"` },
      { label: "MongoDB/NoSQL", query: (t) => `site:${t} intext:"MONGODB_URI" OR intext:"db_password"` },
      { label: "Firebase Config", query: (t) => `site:${t} intext:"firebaseConfig"` }
    ]
  },
  {
    id: "vuln",
    name: "Vulnerabilities",
    icon: ShieldAlert,
    queries: [
      { label: "SQL Syntax Errors", query: (t) => `site:${t} intext:"sql syntax error" OR intext:"mysql_fetch_array"` },
      { label: "Open Redirects", query: (t) => `site:${t} inurl:redir OR inurl:url=http` },
      { label: "Login Pages", query: (t) => `site:${t} inurl:admin OR inurl:login OR inurl:signin` },
      { label: "Directory Listing", query: (t) => `site:${t} intitle:"index of"` }
    ]
  },
  {
    id: "auth",
    name: "Credentials",
    icon: Key,
    queries: [
      { label: "Public Passwords", query: (t) => `site:${t} intext:"password" OR intext:"passphrase"` },
      { label: "API Keys", query: (t) => `site:${t} intext:"API_KEY" OR intext:"SECRET_KEY"` },
      { label: "SSH Private Keys", query: (t) => `site:${t} "-----BEGIN RSA PRIVATE KEY-----"` }
    ]
  },
  {
    id: "individual",
    name: "Individual OSINT",
    icon: Search,
    queries: [
      {
        label: "Social Media Profiles",
        query: (t) => `"${t}" site:linkedin.com OR site:facebook.com OR site:instagram.com OR site:twitter.com`
      },
      { label: "Public Mentions", query: (t) => `"${t}" -site:linkedin.com -site:facebook.com` },
      {
        label: "Resume / CV",
        query: (t) => `"${t}" filetype:pdf OR filetype:doc OR filetype:docx "resume" OR "cv" OR "curriculum vitae"`
      },
      { label: "Email Patterns", query: (t) => `"${t}" "@gmail.com" OR "@yahoo.com" OR "@outlook.com"` },
      { label: "Directory Search", query: (t) => `intitle:"index of" "${t}"` }
    ]
  }
];

const GoogleDorker: React.FC = () => {
  const [target, setTarget] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<{ cat: string; idx: number } | null>(null);
  const [reconLoading, setReconLoading] = useState(false);
  const [reconError, setReconError] = useState("");
  const [reconResult, setReconResult] = useState<DomainReconResult | null>(null);
  const [customKeyword, setCustomKeyword] = useState("");
  const [customFiletype, setCustomFiletype] = useState("");

  const handleCopy = async (text: string, cat: string, idx: number) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedIndex({ cat, idx });
      setTimeout(() => setCopiedIndex(null), 2000);
    }
  };

  const handleLiveRecon = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = target.trim().replace(/^https?:\/\//i, "").split("/")[0];
    if (!clean) return;
    setReconLoading(true);
    setReconError("");
    setReconResult(null);
    try {
      const data = await runDomainRecon(clean);
      setReconResult(data);
    } catch (err: any) {
      setReconError(err.response?.data?.error || err.message || "Target harus berupa domain aktif untuk Live Recon.");
    } finally {
      setReconLoading(false);
    }
  };

  const effectiveTarget = target.trim() || "example.com";
  const customQuery = [
    effectiveTarget.includes(".") && !effectiveTarget.includes(" ") ? `site:${effectiveTarget}` : `"${effectiveTarget}"`,
    customFiletype.trim() ? `filetype:${customFiletype.trim()}` : "",
    customKeyword.trim() ? `"${customKeyword.trim()}"` : ""
  ]
    .filter(Boolean)
    .join(" ");

  const handleExportDorks = () => {
    const lines: string[] = [`# JST-OSINT Dorks for: ${effectiveTarget}`, `Custom: ${customQuery}`, ""];
    for (const cat of dorkCategories) {
      lines.push(`## ${cat.name}`);
      for (const q of cat.queries) {
        lines.push(`${q.label}: ${q.query(effectiveTarget)}`);
      }
      lines.push("");
    }
    downloadExportFile(
      `jst-osint-dorks-${effectiveTarget.replace(/[^a-z0-9.-]/gi, "_")}.txt`,
      lines.join("\n"),
      "text/plain;charset=utf-8;"
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white">
          Google Dorking &amp; Live Recon
        </h2>
        <p className="mt-2 font-mono text-[11px] sm:text-xs text-gray-400 uppercase tracking-widest">
          Live Path Probe + Automated Dork Matrix + Custom Query Builder
        </p>
      </div>

      <div className="max-w-4xl mx-auto space-y-4">
        <form onSubmit={handleLiveRecon} className="flex flex-col sm:flex-row gap-0">
          <div className="relative flex-1 group">
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="DOMAIN_ATAU_NAMA_TARGET (e.g., target.com atau Nama Seseorang)..."
              className="tactical-input !pr-12 sm:border-r-0"
            />
            <TerminalIcon className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/30 group-focus-within:text-cyber-red transition-colors" />
          </div>
          <button
            type="submit"
            disabled={reconLoading || !target.trim()}
            className="tactical-btn sm:w-52 whitespace-nowrap cursor-pointer"
          >
            {reconLoading ? <Loader2 className="animate-spin size-4" /> : <Radar className="size-4" />}
            LIVE RECON
          </button>
        </form>

        {/* Custom Builder + Export */}
        <div className="bg-black/50 border border-cyber-border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-cyber-red uppercase tracking-widest font-semibold">
              Custom Dork Builder
            </span>
            <button
              type="button"
              onClick={handleExportDorks}
              className="min-h-[38px] px-3.5 py-2 border border-cyber-border bg-black text-gray-200 hover:border-cyber-red hover:text-cyber-red font-mono text-[11px] uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="size-3.5" /> Export .TXT
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customKeyword}
              onChange={(e) => setCustomKeyword(e.target.value)}
              placeholder="Kata kunci tambahan (opsional)..."
              className="min-h-[40px] bg-black border border-cyber-border px-3 py-2 font-mono text-xs text-white focus:border-cyber-red focus:outline-none"
            />
            <input
              type="text"
              value={customFiletype}
              onChange={(e) => setCustomFiletype(e.target.value)}
              placeholder="Filetype (misal: pdf, sql, env, log)..."
              className="min-h-[40px] bg-black border border-cyber-border px-3 py-2 font-mono text-xs text-white focus:border-cyber-red focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between gap-3 bg-black/70 border border-cyber-border/60 p-3">
            <code className="font-mono text-xs text-gray-200 break-all">{customQuery}</code>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy(customQuery, "custom", 0)}
                className="min-h-[36px] min-w-[36px] p-2 border border-cyber-border text-cyber-red hover:border-cyber-red flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Salin query dork kustom"
              >
                {copiedIndex?.cat === "custom" ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(customQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] min-w-[36px] p-2 border border-cyber-border text-white hover:border-white flex items-center justify-center transition-colors"
                aria-label="Buka query di Google"
              >
                <ExternalLink className="size-4" />
              </a>
            </div>
          </div>
        </div>

        {reconError && (
          <div className="p-3.5 bg-cyber-red/10 border border-cyber-red/40 font-mono text-xs text-cyber-red">
            {reconError}
          </div>
        )}

        {reconResult && (
          <div className="tactical-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyber-border pb-3">
              <h3 className="font-mono text-sm text-white uppercase tracking-wider">
                LIVE_PATH_RECON // {reconResult.domain}
              </h3>
              <span className="font-mono text-[11px] text-gray-400 tabular-nums">
                IP: {reconResult.resolvedIp}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
              {reconResult.probes.map((p) => (
                <div
                  key={p.path}
                  className={`p-3 border ${
                    p.confirmedExposed
                      ? "border-cyber-red bg-cyber-red/10"
                      : p.accessible
                      ? "border-green-500/40 bg-green-500/5"
                      : "border-cyber-border bg-black/50 opacity-75"
                  }`}
                >
                  <div className="text-[11px] text-gray-400 uppercase">{p.label}</div>
                  <div className="text-white font-bold truncate mt-0.5">{p.path}</div>
                  <div
                    className={`text-[11px] mt-1 tabular-nums ${
                      p.confirmedExposed ? "text-cyber-red font-bold" : "text-gray-400"
                    }`}
                  >
                    HTTP {p.status || "TIMEOUT"} {p.confirmedExposed ? "// EXPOSED" : ""}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {dorkCategories.map((category) => (
          <motion.div
            key={category.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="tactical-card space-y-6"
          >
            <div className="flex items-center gap-4 border-b border-cyber-border pb-4">
              <div className="p-2 bg-cyber-red/5 border border-cyber-red/20">
                <category.icon className="size-5 text-cyber-red" />
              </div>
              <h3 className="text-xl font-sans font-bold uppercase tracking-widest text-white">
                {category.name}
              </h3>
            </div>

            <div className="space-y-3">
              {category.queries.map((q, idx) => {
                const queryText = q.query(effectiveTarget);
                const isCopied = copiedIndex?.cat === category.id && copiedIndex?.idx === idx;

                return (
                  <div key={idx} className="group relative">
                    <div className="flex flex-col gap-2 p-4 bg-black/40 border border-cyber-border transition-all group-hover:border-cyber-red/30 group-hover:bg-black/60">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-mono text-[11px] text-cyber-red uppercase tracking-widest font-semibold">
                          {q.label}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopy(queryText, category.id, idx)}
                            className="min-h-[36px] min-w-[36px] p-2 hover:bg-cyber-red/10 border border-cyber-border/70 hover:border-cyber-red/40 text-cyber-red flex items-center justify-center cursor-pointer transition-colors"
                            aria-label={`Salin query ${q.label}`}
                          >
                            {isCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                          </button>
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(queryText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] min-w-[36px] p-2 hover:bg-white/10 border border-cyber-border/70 hover:border-white/30 text-white flex items-center justify-center transition-colors"
                            aria-label={`Cari ${q.label} di Google`}
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        </div>
                      </div>
                      <code className="font-mono text-[11px] sm:text-xs text-gray-300 break-all whitespace-pre-wrap select-all selection:bg-cyber-red selection:text-white leading-relaxed">
                        {queryText}
                      </code>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default GoogleDorker;
