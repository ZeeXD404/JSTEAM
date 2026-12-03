import React, { useState } from 'react';
import {
  Mail,
  Search,
  AlertTriangle,
  RefreshCw,
  Key,
  Shield,
  Link as LinkIcon,
  Download,
  CheckCircle2,
  XCircle,
  Server,
  Github,
  ShieldAlert
} from 'lucide-react';
import { motion } from 'motion/react';
import { getEmailIntel, downloadExportFile } from '../services/osintService';
import { EmailIntelResult } from '../types';

export default function EmailSearch() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [intel, setIntel] = useState<EmailIntelResult | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean) return;

    setLoading(true);
    setError('');
    setIntel(null);

    try {
      const data = await getEmailIntel(clean);
      setIntel(data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal terhubung ke database. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!intel) return;
    downloadExportFile(
      `jst-osint-email-${email.trim()}.json`,
      JSON.stringify({ target: email.trim(), timestamp: new Date().toISOString(), ...intel }, null, 2),
      'application/json'
    );
  };

  const breaches = intel?.breaches || [];
  const breachDetails = intel?.breachDetails || [];
  const gravatar = intel?.gravatar || null;

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Pelacakan &amp; Intel Email
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          Analisis DNS/MX, Disposable Check, Breach Analytics, Gravatar, GitHub &amp; OpenPGP Key
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0 group">
        <div className="relative flex-1">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ALAMAT EMAIL TARGET (contoh: user@gmail.com)..."
            className="tactical-input sm:border-r-0 pr-10"
          />
          <Mail className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/30 group-focus-within:text-cyber-red/70 transition-colors pointer-events-none" />
        </div>
        <button type="submit" disabled={loading || !email.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          {loading ? <RefreshCw className="size-5 animate-spin" /> : <Search className="size-5" />}
          {loading ? 'PROSES...' : 'LACAK'}
        </button>
      </form>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto bg-red-500/10 border border-red-500/50 p-4 text-red-400 font-mono text-xs flex items-center gap-3"
        >
          <AlertTriangle className="size-5 shrink-0" />
          <span>{error}</span>
        </motion.div>
      )}

      {intel && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-6xl mx-auto space-y-6"
        >
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[40px] px-4 py-2 border border-cyber-border bg-black text-gray-200 hover:border-cyber-red hover:text-cyber-red font-mono text-[11px] uppercase flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="size-4" /> Export Laporan JSON
            </button>
          </div>

          {/* Domain & Infrastructure Intel */}
          {intel.validation && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="tactical-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-gray-400">
                  <span>MAIL PROVIDER</span>
                  <Server className="size-4 text-cyber-red" />
                </div>
                <p className="font-mono text-sm font-bold text-white uppercase">{intel.validation.provider}</p>
                <p className="font-mono text-[11px] text-gray-400">Domain: {intel.validation.domain}</p>
              </div>

              <div className="tactical-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-gray-400">
                  <span>MX &amp; DISPOSABLE CHECK</span>
                  {intel.validation.hasMx && !intel.validation.isDisposable ? (
                    <CheckCircle2 className="size-4 text-emerald-400" />
                  ) : (
                    <XCircle className="size-4 text-cyber-red" />
                  )}
                </div>
                <p className="font-mono text-sm font-bold text-white uppercase">
                  {intel.validation.isDisposable
                    ? 'DISPOSABLE / TEMP MAIL'
                    : intel.validation.hasMx
                    ? 'VALID MX SERVER'
                    : 'TIDAK ADA MX RECORD'}
                </p>
                {intel.validation.mxRecords.length > 0 && (
                  <p className="font-mono text-[11px] text-gray-400 truncate">{intel.validation.mxRecords[0]}</p>
                )}
              </div>

              <div className="tactical-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-gray-400">
                  <span>RISK &amp; PGP KEY</span>
                  <ShieldAlert className="size-4 text-cyber-red" />
                </div>
                <p className="font-mono text-sm font-bold text-white uppercase tabular-nums">
                  {intel.riskLabel ? `${intel.riskLabel} (${intel.riskScore ?? 0})` : `${breaches.length} BREACH TERDETEKSI`}
                </p>
                <p className="font-mono text-[11px] text-gray-400">
                  OpenPGP Public Key: {intel.pgpKeyFound ? 'TERDAFTAR' : 'TIDAK DITEMUKAN'}
                </p>
              </div>
            </div>
          )}

          {/* Gravatar & GitHub Identity Cards */}
          {(gravatar || intel.githubProfile) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {gravatar && (
                <div className="tactical-card space-y-4">
                  <div className="flex items-center gap-3 border-b border-cyber-border pb-3">
                    <Search className="size-5 text-cyber-red" />
                    <h3 className="font-mono text-base text-white uppercase tracking-wider">Gravatar Profile</h3>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    {gravatar.thumbnailUrl && (
                      <img
                        src={gravatar.thumbnailUrl}
                        alt="Gravatar"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded border border-cyber-red/50 shrink-0"
                      />
                    )}
                    <div className="space-y-2 font-mono text-xs max-w-full overflow-hidden">
                      {gravatar.preferredUsername && (
                        <div className="flex gap-2">
                          <span className="text-gray-400 w-24 shrink-0">Username:</span>
                          <span className="text-white">{gravatar.preferredUsername}</span>
                        </div>
                      )}
                      {gravatar.displayName && (
                        <div className="flex gap-2">
                          <span className="text-gray-400 w-24 shrink-0">Nama:</span>
                          <span className="text-white">{gravatar.displayName}</span>
                        </div>
                      )}
                      {gravatar.currentLocation && (
                        <div className="flex gap-2">
                          <span className="text-gray-400 w-24 shrink-0">Lokasi:</span>
                          <span className="text-white">{gravatar.currentLocation}</span>
                        </div>
                      )}
                      {gravatar.aboutMe && (
                        <p className="text-gray-300 pt-1 leading-relaxed">{gravatar.aboutMe}</p>
                      )}
                      {gravatar.profileUrl && (
                        <div className="flex gap-2">
                          <span className="text-gray-400 w-24 shrink-0">Link:</span>
                          <a href={gravatar.profileUrl} target="_blank" rel="noopener noreferrer" className="text-cyber-red hover:underline truncate">
                            {gravatar.profileUrl}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {intel.githubProfile && (
                <div className="tactical-card space-y-4">
                  <div className="flex items-center gap-3 border-b border-cyber-border pb-3">
                    <Github className="size-5 text-cyber-red" />
                    <h3 className="font-mono text-base text-white uppercase tracking-wider">GitHub Email Match</h3>
                  </div>
                  <div className="flex items-center gap-5">
                    {intel.githubProfile.avatarUrl && (
                      <img
                        src={intel.githubProfile.avatarUrl}
                        alt="GitHub"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded border border-cyber-red/50 shrink-0"
                      />
                    )}
                    <div className="space-y-2 font-mono text-xs">
                      <p className="text-white text-sm font-bold">@{intel.githubProfile.login}</p>
                      {intel.githubProfile.profileUrl && (
                        <a
                          href={intel.githubProfile.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyber-red hover:underline inline-flex items-center gap-1.5"
                        >
                          Buka Profil GitHub <LinkIcon className="size-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Breach Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-cyber-border pb-4">
              <Key className="size-5 text-cyber-red" />
              <h3 className="font-mono text-lg text-white uppercase tracking-wider">
                Hasil Pelacakan Kebocoran &amp; Registrasi
              </h3>
            </div>

            {breachDetails.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {breachDetails.map((b, idx) => (
                  <div
                    key={idx}
                    className="tactical-card p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-mono text-cyber-red font-bold uppercase text-sm">{b.name}</h4>
                        <p className="font-mono text-[11px] text-gray-400 tabular-nums">
                          {b.domain || '-'} // {b.date || 'Tanggal tidak diketahui'}
                        </p>
                      </div>
                      {b.passwordRisk && (
                        <span className="font-mono text-[11px] px-2.5 py-0.5 border border-cyber-red/40 text-cyber-red uppercase">
                          PWD: {b.passwordRisk}
                        </span>
                      )}
                    </div>
                    {b.dataClasses && (
                      <div className="font-mono text-[11px] text-gray-200 bg-black/60 p-3 border border-cyber-border/50">
                        <span className="text-gray-400 uppercase block mb-1">Data Terekspos:</span>
                        {b.dataClasses}
                      </div>
                    )}
                    {b.details && <p className="font-mono text-[11px] text-gray-400 leading-relaxed line-clamp-3">{b.details}</p>}
                  </div>
                ))}
              </div>
            ) : breaches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {breaches.map((site, index) => (
                  <div
                    key={index}
                    className="tactical-card p-4 flex flex-col gap-3 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-cyber-red font-bold uppercase">{site}</span>
                      <LinkIcon className="size-4 text-gray-500 group-hover:text-cyber-red transition-colors" />
                    </div>
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(site)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-gray-400 hover:text-white transition-colors inline-flex items-center gap-2"
                    >
                      Pencarian Lanjut <Search className="size-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-8 bg-black/50 border border-cyber-border border-dashed font-mono">
                <Shield className="size-12 text-cyber-red/50 mx-auto mb-4" />
                <p className="text-gray-400 mb-2 uppercase tracking-widest">TIDAK ADA BREACH DITEMUKAN</p>
                <p className="text-xs text-cyber-red">Email tidak tercatat pada indeks kebocoran publik XposedOrNot.</p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
