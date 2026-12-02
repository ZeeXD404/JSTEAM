import React, { useState } from "react";
import {
  Search,
  Loader2,
  MessageSquare,
  Instagram,
  ExternalLink,
  ShieldAlert,
  AtSign,
  Github,
  Send,
  Terminal,
  Download
} from "lucide-react";
import { getSocialIntel, downloadExportFile } from "../services/osintService";
import { SocialIntelResult } from "../types";

const SocialIntelligence: React.FC = () => {
  const [target, setTarget] = useState("");
  const [submittedTarget, setSubmittedTarget] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [intel, setIntel] = useState<SocialIntelResult | null>(null);

  const getCommentDorks = (username: string) => {
    const cleanUsername = username.replace(/^@+/, "").trim();
    return [
      {
        platform: "Instagram",
        icon: Instagram,
        dorks: [
          { label: "Comment Mentions", query: `site:instagram.com "${cleanUsername}" "comment"` },
          { label: "Profile Discussions", query: `site:instagram.com "at ${cleanUsername}"` },
          { label: "Public Mentions", query: `"${cleanUsername}" site:instagram.com` }
        ]
      },
      {
        platform: "TikTok",
        icon: MessageSquare,
        dorks: [
          { label: "Comment Search", query: `site:tiktok.com "@${cleanUsername}" "comment"` },
          { label: "Video Tags", query: `site:tiktok.com "@${cleanUsername}"` },
          { label: "User Interactions", query: `site:tiktok.com intext:"${cleanUsername}"` }
        ]
      }
    ];
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = target.trim().replace(/^@+/, "");
    if (!clean) return;

    setLoading(true);
    setError("");
    setIntel(null);
    setSubmittedTarget(clean);

    try {
      const data = await getSocialIntel(clean);
      setIntel(data);
    } catch (err: any) {
      setError(err.response?.data?.error || "Gagal mengambil intelijen sosial.");
    } finally {
      setLoading(false);
    }
  };

  const executeDork = (query: string) => {
    window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
  };

  const handleExport = () => {
    if (!intel) return;
    downloadExportFile(
      `jst-osint-social-${intel.username}.json`,
      JSON.stringify({ timestamp: new Date().toISOString(), ...intel }, null, 2),
      "application/json"
    );
  };

  const hasLiveMatches = Boolean(intel && (intel.github || intel.reddit || intel.hackerNews || intel.telegram));

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white">
          Intel Sosmed &amp; Aktivitas Publik
        </h2>
        <p className="text-[10px] text-gray-500 mt-2 font-mono uppercase tracking-widest">
          Live Public Profile, Repo/Komentar Feed &amp; Google Index Scouring
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0 group">
        <div className="relative flex-1">
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="USERNAME (TANPA @)..."
            className="tactical-input sm:border-r-0"
          />
          <AtSign className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/20 group-focus-within:text-cyber-red/50 transition-colors" />
        </div>
        <button type="submit" disabled={loading || !target.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
          IDENTIFIKASI
        </button>
      </form>

      {error && (
        <div className="max-w-3xl mx-auto text-red-500 font-mono text-xs text-center bg-red-500/5 border-l-2 border-red-500 p-4">
          [ {error} ]
        </div>
      )}

      {intel && (
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-cyber-border pb-3">
            <h3 className="font-mono text-sm text-white uppercase tracking-widest">
              HASIL_LIVE_INTEL // @{intel.username}
            </h3>
            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-1.5 border border-cyber-border bg-black text-gray-300 hover:border-cyber-red hover:text-cyber-red font-mono text-[10px] uppercase flex items-center gap-1.5 transition-colors"
            >
              <Download className="size-3.5" /> JSON
            </button>
          </div>

          {!hasLiveMatches && (
            <div className="p-6 bg-black/50 border border-cyber-border text-center font-mono text-xs text-gray-500">
              Tidak ditemukan profil publik langsung di GitHub, Reddit, HackerNews, atau Telegram untuk @{intel.username}. Gunakan Google Index Scouring di bawah untuk jejak Instagram/TikTok.
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {intel.github && (
              <div className="tactical-card space-y-4">
                <div className="flex items-center justify-between border-b border-cyber-border pb-3">
                  <div className="flex items-center gap-3">
                    {intel.github.avatar && (
                      <img src={intel.github.avatar} alt={intel.github.login} className="size-10 rounded border border-cyber-red/40" />
                    )}
                    <div>
                      <h4 className="font-mono text-sm font-bold text-white flex items-center gap-2">
                        <Github className="size-4 text-cyber-red" /> {intel.github.name || intel.github.login}
                      </h4>
                      <p className="font-mono text-[10px] text-gray-500">
                        @{intel.github.login} • {intel.github.followers} followers • {intel.github.publicRepos} repos
                      </p>
                    </div>
                  </div>
                  {intel.github.url && (
                    <a href={intel.github.url} target="_blank" rel="noopener noreferrer" className="text-cyber-red hover:text-white">
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                </div>

                {intel.github.bio && <p className="font-mono text-xs text-gray-300">{intel.github.bio}</p>}
                {(intel.github.location || intel.github.company) && (
                  <p className="font-mono text-[10px] text-gray-500">
                    {[intel.github.company, intel.github.location].filter(Boolean).join(" // ")}
                  </p>
                )}

                {intel.github.repos.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <span className="font-mono text-[10px] text-cyber-red uppercase">Repositori Terbaru:</span>
                    {intel.github.repos.map((r) => (
                      <div key={r.name} className="bg-black/50 border border-cyber-border p-2.5 font-mono text-[11px] flex justify-between gap-2">
                        <div className="min-w-0">
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-white hover:text-cyber-red font-bold truncate block">
                            {r.name}
                          </a>
                          {r.description && <p className="text-[10px] text-gray-500 truncate">{r.description}</p>}
                        </div>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          {r.language || "-"} • ★{r.stars}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {intel.reddit && (
              <div className="tactical-card space-y-4">
                <div className="flex items-center justify-between border-b border-cyber-border pb-3">
                  <div className="flex items-center gap-3">
                    {intel.reddit.avatar && (
                      <img src={intel.reddit.avatar} alt={intel.reddit.name} className="size-10 rounded border border-cyber-red/40" />
                    )}
                    <div>
                      <h4 className="font-mono text-sm font-bold text-white">Reddit u/{intel.reddit.name}</h4>
                      <p className="font-mono text-[10px] text-gray-500">Total Karma: {intel.reddit.totalKarma}</p>
                    </div>
                  </div>
                  <a href={intel.reddit.url} target="_blank" rel="noopener noreferrer" className="text-cyber-red hover:text-white">
                    <ExternalLink className="size-4" />
                  </a>
                </div>

                {intel.reddit.recentComments.length > 0 ? (
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] text-cyber-red uppercase">Komentar Publik Terbaru:</span>
                    {intel.reddit.recentComments.map((c, idx) => (
                      <div key={idx} className="bg-black/50 border border-cyber-border p-2.5 font-mono text-[10px] space-y-1">
                        <div className="flex justify-between text-gray-500">
                          <span>r/{c.subreddit}</span>
                          <span>Score: {c.score}</span>
                        </div>
                        <p className="text-gray-300 leading-relaxed">{c.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-gray-500">Tidak ada komentar publik terbaru.</p>
                )}
              </div>
            )}

            {intel.telegram && (
              <div className="tactical-card space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-mono text-sm font-bold text-white flex items-center gap-2">
                    <Send className="size-4 text-[#0088cc]" /> Telegram: {intel.telegram.title}
                  </h4>
                  <a href={intel.telegram.url} target="_blank" rel="noopener noreferrer" className="text-cyber-red hover:text-white">
                    <ExternalLink className="size-4" />
                  </a>
                </div>
                {intel.telegram.description && (
                  <p className="font-mono text-xs text-gray-400 leading-relaxed">{intel.telegram.description}</p>
                )}
              </div>
            )}

            {intel.hackerNews && (
              <div className="tactical-card space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-mono text-sm font-bold text-white flex items-center gap-2">
                    <Terminal className="size-4 text-cyber-red" /> HackerNews: {intel.hackerNews.id}
                  </h4>
                  <a href={intel.hackerNews.url} target="_blank" rel="noopener noreferrer" className="text-cyber-red hover:text-white">
                    <ExternalLink className="size-4" />
                  </a>
                </div>
                <p className="font-mono text-[10px] text-gray-500">Karma: {intel.hackerNews.karma}</p>
                {intel.hackerNews.about && (
                  <p className="font-mono text-xs text-gray-400 leading-relaxed">{intel.hackerNews.about}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {(submittedTarget || target.trim()) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {getCommentDorks(submittedTarget || target).map((section, idx) => (
            <div key={idx} className="space-y-4">
              <h3 className="text-lg font-sans font-bold text-cyber-red flex items-center gap-2 uppercase tracking-widest leading-none">
                <section.icon className="size-5" /> {section.platform}_Discovery
              </h3>
              <div className="space-y-3">
                {section.dorks.map((d, i) => (
                  <div key={i} className="tactical-card p-4 flex flex-col gap-3 group hover:border-cyber-red/50 transition-all bg-black/40">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">{d.label}</span>
                      <button
                        type="button"
                        onClick={() => executeDork(d.query)}
                        className="text-cyber-red hover:text-white flex items-center gap-1 text-[10px] font-bold transition-colors"
                      >
                        <ExternalLink className="size-3" /> JELAJAHI
                      </button>
                    </div>
                    <code className="text-[10px] font-mono text-white/60 break-all border-l-2 border-cyber-red pl-3 py-1">
                      {d.query}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!target && !intel && (
        <div className="max-w-xl mx-auto py-16 text-center opacity-30">
          <ShieldAlert className="size-16 mx-auto mb-4 text-cyber-border" />
          <p className="font-mono text-xs uppercase tracking-[0.3em]">Menunggu target intelijen...</p>
        </div>
      )}
    </div>
  );
};

export default SocialIntelligence;
