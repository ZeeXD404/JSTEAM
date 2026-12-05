import React, { useState } from "react";
import { getIPInfo, downloadExportFile } from "../services/osintService";
import { IPInfo } from "../types";
import { Globe, MapPin, Server, Search, Loader2, ShieldAlert, ShieldCheck, Activity, Download } from "lucide-react";
import { motion } from "motion/react";

export default function IPSearch() {
  const [ip, setIp] = useState("");
  const [results, setResults] = useState<IPInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = ip.trim();
    if (!clean) return;

    setLoading(true);
    setError("");
    setResults(null);

    try {
      const data = await getIPInfo(clean);
      setResults(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || "NODE_RESOLUTION_FAILED");
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!results) return;
    downloadExportFile(
      `jst-osint-ip-${results.ip}.json`,
      JSON.stringify({ timestamp: new Date().toISOString(), ...results }, null, 2),
      "application/json"
    );
  };

  const hasCoords = typeof results?.latitude === "number" && typeof results?.longitude === "number";

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Intel Geografis &amp; Jaringan IP
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          Geolokasi, ASN, Reverse DNS, Proxy/Hosting Flag, Blacklist DNSBL &amp; Port Probe
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0">
        <input
          type="text"
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          placeholder="ALAMAT_IP_TARGET (IPv4 / IPv6)..."
          className="tactical-input sm:border-r-0"
        />
        <button type="submit" disabled={loading || !ip.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
          RESOLUSI
        </button>
      </form>

      {error && (
        <div className="max-w-3xl mx-auto text-red-400 font-mono text-xs text-center bg-red-500/10 border border-red-500/40 p-4">
          [ {error} ]
        </div>
      )}

      {results && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6 max-w-6xl mx-auto"
        >
          {/* Flags & Export */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-black/60 border border-cyber-border p-4">
            <div className="flex flex-wrap gap-2 font-mono text-[11px] uppercase tabular-nums">
              <span className={`px-3 py-1.5 border ${results.is_proxy ? "border-cyber-red text-cyber-red bg-cyber-red/10" : "border-cyber-border text-gray-300"}`}>
                PROXY/VPN: {results.is_proxy ? "TERDETEKSI" : "TIDAK"}
              </span>
              {results.is_tor && (
                <span className="px-3 py-1.5 border border-red-500 text-red-400 bg-red-500/15 font-bold">
                  TOR EXIT NODE
                </span>
              )}
              <span className={`px-3 py-1.5 border ${results.is_hosting ? "border-yellow-500 text-yellow-400 bg-yellow-500/10" : "border-cyber-border text-gray-300"}`}>
                DATACENTER/HOSTING: {results.is_hosting ? "YA" : "TIDAK"}
              </span>
              <span className={`px-3 py-1.5 border ${results.is_mobile ? "border-blue-400 text-blue-400 bg-blue-500/10" : "border-cyber-border text-gray-300"}`}>
                MOBILE CARRIER: {results.is_mobile ? "YA" : "TIDAK"}
              </span>
              {results.cloud_provider && (
                <span className="px-3 py-1.5 border border-cyan-500/60 text-cyan-300 bg-cyan-500/10">
                  CLOUD: {results.cloud_provider}
                </span>
              )}
              {results.asn && (
                <span className="px-3 py-1.5 border border-cyber-border text-white bg-black">
                  {results.asn}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="min-h-[38px] px-4 py-2 border border-cyber-border bg-black text-gray-200 hover:border-cyber-red hover:text-cyber-red font-mono text-[11px] uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="size-3.5" /> Export JSON
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="tactical-card space-y-5">
              <h3 className="flex items-center gap-3 text-white font-sans text-xl tracking-wider">
                <Globe className="size-5 text-cyber-red" /> LOG_LOKASI
              </h3>
              <div className="space-y-4 font-mono text-xs text-gray-400">
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">KOTA:</span>
                  <span className="text-white uppercase tracking-widest text-right break-words">{results.city || "TIDAK_DIKETAHUI"}</span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">WILAYAH:</span>
                  <span className="text-white uppercase tracking-widest text-right break-words">{results.region || "TIDAK_DIKETAHUI"}</span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">NEGARA:</span>
                  <span className="text-white uppercase tracking-widest text-right break-words">
                    {results.country_name || "TIDAK_DIKETAHUI"} {results.country_code ? `(${results.country_code})` : ""}
                  </span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">KODE_POS:</span>
                  <span className="text-white tabular-nums text-right">{results.postal || "____"}</span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">ZONA_WAKTU:</span>
                  <span className="text-white text-right break-all">{results.timezone || "TIDAK_DIKETAHUI"}</span>
                </div>
              </div>
            </div>

            <div className="tactical-card space-y-5">
              <h3 className="flex items-center gap-3 text-white font-sans text-xl tracking-wider">
                <Server className="size-5 text-cyber-red" /> LOG_INFRASTRUKTUR
              </h3>
              <div className="space-y-4 font-mono text-xs text-gray-400">
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">ISP / ORG:</span>
                  <span className="text-white break-all text-right uppercase font-bold">{results.org || results.isp || "____"}</span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">AS_NAME:</span>
                  <span className="text-white break-all text-right">{results.asname || "____"}</span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">REVERSE_DNS:</span>
                  <span className="text-white break-all text-right">
                    {results.reverse_dns && results.reverse_dns.length > 0 ? results.reverse_dns.join(", ") : "TIDAK_ADA_PTR"}
                  </span>
                </div>
                <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                  <span className="shrink-0">KOORDINAT:</span>
                  <span className="text-white tabular-nums">
                    {hasCoords ? `${results.latitude}, ${results.longitude}` : "____"}
                  </span>
                </div>
                {results.geo_source && (
                  <div className="flex justify-between border-b border-cyber-border pb-2 gap-4">
                    <span className="shrink-0">SUMBER_DB:</span>
                    <span className="text-emerald-400 text-right">{results.geo_source}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Blacklist & Open Ports */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {results.blacklists && results.blacklists.length > 0 && (
              <div className="tactical-card space-y-4">
                <h3 className="flex items-center gap-3 text-white font-sans text-lg tracking-wider">
                  <ShieldAlert className="size-5 text-cyber-red" /> REPUTASI_DNSBL
                </h3>
                <div className="space-y-2 font-mono text-xs">
                  {results.blacklists.map((b) => (
                    <div key={b.provider} className="flex justify-between items-center bg-black/50 p-3 border border-cyber-border">
                      <span className="text-gray-300">{b.provider}</span>
                      <span className={`font-bold flex items-center gap-1.5 ${b.listed ? "text-cyber-red" : "text-emerald-400"}`}>
                        {b.listed ? <ShieldAlert className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
                        {b.listed ? "LISTED" : "CLEAN"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {results.open_ports && results.open_ports.length > 0 && (
              <div className="tactical-card space-y-4">
                <h3 className="flex items-center gap-3 text-white font-sans text-lg tracking-wider">
                  <Activity className="size-5 text-cyber-red" /> SERVICE_PORT_PROBE
                </h3>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                  {results.open_ports.map((p) => (
                    <div
                      key={p.port}
                      className={`p-3 border text-center ${
                        p.open
                          ? "border-cyber-red bg-cyber-red/10 text-white"
                          : "border-cyber-border bg-black/40 text-gray-500"
                      }`}
                    >
                      <div className="font-bold">{p.port}</div>
                      <div className="text-[11px] uppercase mt-0.5">{p.service}</div>
                      <div className={`text-[11px] mt-1 font-semibold ${p.open ? "text-cyber-red" : "text-gray-500"}`}>
                        {p.open ? "OPEN" : "CLOSED"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {hasCoords && (
            <div className="tactical-card bg-black p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-white font-sans text-base tracking-wider">
                  <MapPin className="size-4 text-cyber-red" /> PETA_LOKASI_PERKIRAAN
                </h3>
                <a
                  href={`https://www.google.com/maps?q=${results.latitude},${results.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyber-red hover:text-white font-mono text-[11px] uppercase tracking-widest"
                >
                  BUKA GOOGLE MAPS ↗
                </a>
              </div>
              <div className="w-full h-64 border border-cyber-border overflow-hidden bg-neutral-950">
                <iframe
                  title="IP Location Map"
                  className="w-full h-full grayscale contrast-125 invert-[0.9] hue-rotate-180"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(results.longitude) - 0.05},${Number(results.latitude) - 0.05},${Number(results.longitude) + 0.05},${Number(results.latitude) + 0.05}&layer=mapnik&marker=${results.latitude},${results.longitude}`}
                />
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
