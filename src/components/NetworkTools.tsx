import React, { useState } from "react";
import { getDNSRecords, getWhoisInfo, getDomainIntel, downloadExportFile } from "../services/osintService";
import { DNSRecord, WhoisResult, DomainIntelResult } from "../types";
import { Database, Loader2, Search, Zap, Lock, Globe, FileText, ShieldCheck, ShieldAlert, Download } from "lucide-react";
import { motion } from "motion/react";

type SubTab = "dns_whois" | "ssl_headers" | "subdomains" | "robots";

export default function NetworkTools() {
  const [domain, setDomain] = useState("");
  const [dnsResults, setDnsResults] = useState<DNSRecord[]>([]);
  const [whoisResults, setWhoisResults] = useState<WhoisResult | null>(null);
  const [domainIntel, setDomainIntel] = useState<DomainIntelResult | null>(null);
  const [subTab, setSubTab] = useState<SubTab>("dns_whois");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDomain = domain.trim().replace(/^https?:\/\//i, "").split("/")[0].split("?")[0];
    if (!cleanDomain) return;

    setLoading(true);
    setError("");
    setDnsResults([]);
    setWhoisResults(null);
    setDomainIntel(null);

    try {
      const [dnsData, whoisData, intelData] = await Promise.allSettled([
        getDNSRecords(cleanDomain),
        getWhoisInfo(cleanDomain),
        getDomainIntel(cleanDomain)
      ]);

      if (dnsData.status === "fulfilled") setDnsResults(dnsData.value);
      if (whoisData.status === "fulfilled") setWhoisResults(whoisData.value);
      if (intelData.status === "fulfilled") setDomainIntel(intelData.value);

      if (dnsData.status === "rejected" && whoisData.status === "rejected" && intelData.status === "rejected") {
        setError("CORE_INFRA_UNREACHABLE: PROBE_TIMEOUT_OR_DNS_SEC_VIOLATION");
      }
    } catch {
      setError("CORE_INFRA_UNREACHABLE: PROBE_TIMEOUT_OR_DNS_SEC_VIOLATION");
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    downloadExportFile(
      `jst-osint-domain-${domain.trim()}.json`,
      JSON.stringify({ timestamp: new Date().toISOString(), dnsResults, whoisResults, domainIntel }, null, 2),
      "application/json"
    );
  };

  const hasAnyResult = dnsResults.length > 0 || Boolean(whoisResults) || Boolean(domainIntel);

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white">
          Arsitektur Domain &amp; SSL
        </h2>
        <p className="text-[10px] text-gray-500 mt-2 font-mono uppercase tracking-widest">
          DNS Stack, RDAP WHOIS, TLS/SSL Inspection, Security Headers &amp; Subdomain Discovery
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0">
        <input
          type="text"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="DOMAIN_TARGET (contoh: example.com)..."
          className="tactical-input sm:border-r-0"
        />
        <button type="submit" disabled={loading || !domain.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
          PROBE
        </button>
      </form>

      {error && (
        <div className="text-red-500 font-mono text-center bg-red-500/5 border-l-2 border-red-500 p-4">
          [ {error} ]
        </div>
      )}

      {hasAnyResult && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-black/60 border border-cyber-border p-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "dns_whois", label: "DNS & WHOIS", icon: Zap },
                { id: "ssl_headers", label: "SSL & Headers", icon: Lock },
                { id: "subdomains", label: `Subdomains (${domainIntel?.subdomains.length ?? 0})`, icon: Globe },
                { id: "robots", label: "Robots & Security.txt", icon: FileText }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as SubTab)}
                  className={`px-3 py-2 font-mono text-[10px] uppercase tracking-wider border flex items-center gap-2 transition-colors ${
                    subTab === t.id
                      ? "bg-cyber-red text-black border-cyber-red font-bold"
                      : "bg-black/60 text-gray-400 border-cyber-border hover:text-white"
                  }`}
                >
                  <t.icon className="size-3.5" />
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-2 border border-cyber-border bg-black text-gray-300 hover:border-cyber-red hover:text-cyber-red font-mono text-[10px] uppercase flex items-center gap-1.5 transition-colors"
            >
              <Download className="size-3.5" /> Export JSON
            </button>
          </div>

          {subTab === "dns_whois" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="tactical-card space-y-6">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <Zap className="size-5 text-cyber-red" /> DNS_STACK
                </h3>
                <div className="space-y-3 font-mono text-[10px] max-h-[500px] overflow-y-auto pr-2">
                  {dnsResults.map((record, i) => (
                    <div key={i} className="bg-black/50 p-3 border border-cyber-border flex gap-4 transition-colors hover:border-cyber-red/40">
                      <span className="text-cyber-red font-bold w-12 shrink-0">{record.type}</span>
                      <span className="text-gray-400 break-all">{record.value || record.address || record.exchange || "NULL"}</span>
                    </div>
                  ))}
                  {dnsResults.length === 0 && <p className="text-gray-700 italic">Tidak ada rekaman DNS ditemukan.</p>}
                </div>
              </motion.div>

              <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="tactical-card space-y-6">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <Database className="size-5 text-cyber-red" /> DATA_PENDAFTAR
                </h3>
                <div className="max-h-[500px] overflow-y-auto pr-2 space-y-2 font-mono text-[10px]">
                  {whoisResults ? (
                    Object.entries(whoisResults).map(([key, value]) => {
                      if (value === null || value === undefined || key === "rdapConformance" || key === "notices" || key === "links") return null;
                      let displayValue = "";
                      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
                        displayValue = String(value);
                      } else if (Array.isArray(value)) {
                        if (value.length === 0) return null;
                        displayValue = value
                          .map((item) => {
                            if (typeof item === "string") return item;
                            if (item?.ldhName) return item.ldhName;
                            if (item?.eventAction && item?.eventDate) return `${item.eventAction}: ${item.eventDate}`;
                            if (item?.roles) return `${item.roles.join(", ")} (${item.handle || "entity"})`;
                            return JSON.stringify(item);
                          })
                          .join(" | ");
                      } else {
                        displayValue = JSON.stringify(value);
                      }
                      return (
                        <div key={key} className="flex flex-col border-b border-cyber-border pb-2 bg-black/20 p-2 gap-1 overflow-hidden">
                          <span className="text-cyber-red/40 uppercase text-[8px] tracking-[0.2em]">{key}</span>
                          <span className="text-white break-all leading-tight">{displayValue}</span>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-gray-700 italic font-mono uppercase text-[9px]">Data RDAP tidak tersedia untuk domain ini.</p>
                  )}
                </div>
              </motion.div>
            </div>
          )}

          {subTab === "ssl_headers" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="tactical-card space-y-5">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <Lock className="size-5 text-cyber-red" /> SERTIFIKAT_TLS_SSL
                </h3>
                {domainIntel?.ssl ? (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between border-b border-cyber-border pb-2">
                      <span className="text-gray-500">SUBJECT:</span>
                      <span className="text-white">{domainIntel.ssl.subject}</span>
                    </div>
                    <div className="flex justify-between border-b border-cyber-border pb-2">
                      <span className="text-gray-500">ISSUER:</span>
                      <span className="text-white">{domainIntel.ssl.issuer}</span>
                    </div>
                    <div className="flex justify-between border-b border-cyber-border pb-2">
                      <span className="text-gray-500">VALIDITAS:</span>
                      <span className={domainIntel.ssl.daysRemaining !== null && domainIntel.ssl.daysRemaining > 14 ? "text-green-500" : "text-cyber-red"}>
                        {domainIntel.ssl.daysRemaining !== null ? `${domainIntel.ssl.daysRemaining} HARI TERSISA` : "-"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-cyber-border pb-2">
                      <span className="text-gray-500">PROTOKOL / CIPHER:</span>
                      <span className="text-white text-right">{domainIntel.ssl.protocol} // {domainIntel.ssl.cipher}</span>
                    </div>
                    {domainIntel.ssl.sans.length > 0 && (
                      <div className="pt-2">
                        <span className="text-gray-500 text-[10px] block mb-2">SAN DOMAINS ({domainIntel.ssl.sans.length}):</span>
                        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                          {domainIntel.ssl.sans.map((san) => (
                            <span key={san} className="px-2 py-0.5 bg-black border border-cyber-border text-[10px] text-gray-300">
                              {san}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-gray-500">Tidak ada sertifikat TLS aktif pada port 443.</p>
                )}
              </div>

              <div className="tactical-card space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                    <ShieldCheck className="size-5 text-cyber-red" /> HTTP_SECURITY_HEADERS
                  </h3>
                  {domainIntel?.http && (
                    <span className={`font-mono text-sm font-bold px-3 py-1 border ${domainIntel.http.securityScore >= 70 ? "border-green-500 text-green-500" : "border-yellow-500 text-yellow-500"}`}>
                      SCORE: {domainIntel.http.securityScore}%
                    </span>
                  )}
                </div>
                {domainIntel?.http ? (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between text-[10px] text-gray-400 bg-black/50 p-3 border border-cyber-border">
                      <span>HTTP STATUS: <strong className="text-white">{domainIntel.http.statusCode}</strong></span>
                      <span>SERVER: <strong className="text-white">{domainIntel.http.server || "HIDDEN"}</strong></span>
                    </div>
                    <div className="space-y-2">
                      {domainIntel.http.securityHeaders.map((h) => (
                        <div key={h.key} className="flex items-center justify-between bg-black/40 p-2.5 border border-cyber-border">
                          <span className="text-gray-300">{h.label}</span>
                          <span className={`flex items-center gap-1.5 font-bold text-[10px] ${h.present ? "text-green-500" : "text-cyber-red"}`}>
                            {h.present ? <ShieldCheck className="size-3.5" /> : <ShieldAlert className="size-3.5" />}
                            {h.present ? "PRESENT" : "MISSING"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="font-mono text-xs text-gray-500">Endpoint HTTPS tidak merespons.</p>
                )}
              </div>
            </div>
          )}

          {subTab === "subdomains" && (
            <div className="tactical-card space-y-4">
              <div className="flex justify-between items-center border-b border-cyber-border pb-3">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <Globe className="size-5 text-cyber-red" /> CERTIFICATE_TRANSPARENCY_SUBDOMAINS
                </h3>
                <span className="font-mono text-xs text-gray-500">IP: {domainIntel?.resolvedIp || "-"}</span>
              </div>
              {domainIntel && domainIntel.subdomains.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[450px] overflow-y-auto pr-2 font-mono text-xs">
                  {domainIntel.subdomains.map((sub) => (
                    <div key={sub} className="bg-black/50 border border-cyber-border p-2.5 text-gray-300 truncate hover:border-cyber-red/50">
                      {sub}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-xs text-gray-500">Tidak ada subdomain publik tercatat di crt.sh atau permintaan timeout.</p>
              )}
            </div>
          )}

          {subTab === "robots" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="tactical-card space-y-4">
                <h3 className="text-white font-sans text-lg uppercase tracking-widest">ROBOTS.TXT DISALLOW &amp; SITEMAPS</h3>
                {domainIntel && (domainIntel.robotsDisallow.length > 0 || domainIntel.sitemaps.length > 0) ? (
                  <div className="space-y-2 max-h-80 overflow-y-auto font-mono text-xs">
                    {domainIntel.robotsDisallow.map((path, idx) => (
                      <div key={idx} className="bg-black/50 border border-cyber-border p-2 text-cyber-red">
                        Disallow: {path}
                      </div>
                    ))}
                    {domainIntel.sitemaps.map((sm, idx) => (
                      <div key={idx} className="bg-black/50 border border-cyber-border p-2 text-green-400 break-all">
                        Sitemap: {sm}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-gray-500">Tidak ada aturan Disallow/Sitemap pada robots.txt.</p>
                )}
              </div>

              <div className="tactical-card space-y-4">
                <h3 className="text-white font-sans text-lg uppercase tracking-widest">.WELL-KNOWN/SECURITY.TXT</h3>
                {domainIntel?.securityTxt ? (
                  <pre className="bg-black/60 border border-cyber-border p-4 font-mono text-[11px] text-gray-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                    {domainIntel.securityTxt}
                  </pre>
                ) : (
                  <p className="font-mono text-xs text-gray-500">File security.txt tidak ditemukan.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
