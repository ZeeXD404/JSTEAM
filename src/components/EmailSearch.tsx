import React, { useState } from 'react';
import {
  Mail,
  Search,
  AlertTriangle,
  Fingerprint,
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
    <div className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-mono font-bold uppercase tracking-widest text-white flex items-center gap-3">
          <Mail className="size-6 text-cyber-red" />
          Pelacakan &amp; Intel Email
        </h2>
        <p className="font-mono text-sm text-gray-500 uppercase tracking-widest">
          Analisis DNS/MX, Disposable Check, Breach Analytics, Gravatar, GitHub &amp; OpenPGP Key.
        </p>
      </div>

      <div className="bg-black/50 border border-cyber-border p-6 mt-8">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Fingerprint className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/50" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukan Email Target (contoh: user@gmail.com)"
              className="w-full bg-black/50 border-cyber-border border pl-12 pr-4 py-4 font-mono text-sm text-white placeholder-gray-600 focus:outline-none focus:border-cyber-red transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="flex items-center justify-center gap-3 bg-cyber-red/10 border border-cyber-red/50 text-cyber-red px-8 py-4 font-mono text-sm uppercase tracking-widest hover:bg-cyber-red hover:text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed group w-full sm:w-auto shrink-0"
          >
            {loading ? (
              <RefreshCw className="size-5 animate-spin" />
            ) : (
              <Search className="size-5 group-hover:scale-110 transition-transform" />
            )}
            {loading ? 'MEMPROSES...' : 'LACAK EMAIL'}
          </button>
        </form>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-500/10 border border-red-500/50 p-4 text-red-500 font-mono text-sm flex items-center gap-3"
        >
          <AlertTriangle className="size-5 shrink-0" />
          {error}
        </motion.div>
      )}

      {intel && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2 border border-cyber-border bg-black text-gray-300 hover:border-cyber-red hover:text-cyber-red font-mono text-xs uppercase flex items-center gap-2 transition-colors"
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
                <p className="font-mono text-[10px] text-gray-500">Domain: {intel.validation.domain}</p>
              </div>

              <div className="tactical-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-gray-400">
                  <span>MX &amp; DISPOSABLE CHECK</span>
                  {intel.validation.hasMx && !intel.validation.isDisposable ? (
                    <CheckCircle2 className="size-4 text-green-500" />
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
                  <p className="font-mono text-[10px] text-gray-500 truncate">{intel.validation.mxRecords[0]}</p>
                )}
              </div>

              <div className="tactical-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs text-gray-400">
                  <span>RISK &amp; PGP KEY</span>
                  <ShieldAlert className="size-4 text-cyber-red" />
                </div>
                <p className="font-mono text-sm font-bold text-white uppercase">
                  {intel.riskLabel ? `${intel.riskLabel} (${intel.riskScore ?? 0})` : `${breaches.length} BREACH TERDETEKSI`}
                </p>
                <p className="font-mono text-[10px] text-gray-500">
                  OpenPGP Public Key: {intel.pgpKeyFound ? 'TERDAFTAR' : 'TIDAK DITEMUKAN'}
                </p>
              </div>
            </div>
          )}

          {/* Gravatar & GitHub Identity Cards */}
          {(gravatar || intel.githubProfile) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {gravatar && (
                <div className="bg-black/50 border border-cyber-border p-6 space-y-4">
                  <div className="flex items-center gap-3 border-b border-cyber-border pb-3">
                    <Search className="size-5 text-cyber-red" />
                    <h3 className="font-mono text-base text-white uppercase tracking-wider">Gravatar Profile</h3>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    {gravatar.thumbnailUrl && (
                      <img src={gravatar.thumbnailUrl} alt="Gravatar" className="w-20 h-20 rounded border border-cyber-red/50 shrink-0" />
                    )}
                    <div className="space-y-2 font-mono text-xs max-w-full overflow-hidden">
                      {gravatar.preferredUsername && (
                        <div className="flex gap-2">
                          <span className="text-gray-500 w-24 shrink-0">Username:</span>
                          <span className="text-white">{gravatar.preferredUsername}</span>
                        </div>
                      )}
                      {gravatar.displayName && (
                        <div className="flex gap-2">
                          <span className="text-gray-500 w-24 shrink-0">Nama:</span>
                          <span className="text-white">{gravatar.displayName}</span>
                        </div>
                      )}
                      {gravatar.currentLocation && (
                        <div className="flex gap-2">
                          <span className="text-gray-500 w-24 shrink-0">Lokasi:</span>
                          <span className="text-white">{gravatar.currentLocation}</span>
                        </div>
                      )}
                      {gravatar.aboutMe && (
                        <p className="text-gray-400 pt-1 leading-relaxed">{gravatar.aboutMe}</p>
                      )}
                      {gravatar.profileUrl && (
                        <div className="flex gap-2">
                          <span className="text-gray-500 w-24 shrink-0">Link:</span>
                          <a href={gravatar.profileUrl} target="_blank" rel="noreferrer" className="text-cyber-red hover:underline truncate">
                            {gravatar.profileUrl}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {intel.githubProfile && (
                <div className="bg-black/50 border border-cyber-border p-6 space-y-4">
                  <div className="flex items-center gap-3 border-b border-cyber-border pb-3">
                    <Github className="size-5 text-cyber-red" />
                    <h3 className="font-mono text-base text-white uppercase tracking-wider">GitHub Email Match</h3>
                  </div>
                  <div className="flex items-center gap-5">
                    {intel.githubProfile.avatarUrl && (
                      <img src={intel.githubProfile.avatarUrl} alt="GitHub" className="w-20 h-20 rounded border border-cyber-red/50 shrink-0" />
                    )}
                    <div className="space-y-2 font-mono text-xs">
                      <p className="text-white text-sm font-bold">@{intel.githubProfile.login}</p>
                      {intel.githubProfile.profileUrl && (
                        <a
                          href={intel.githubProfile.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-cyber-red hover:underline inline-flex items-center gap-1"
                        >
                          Buka Profil GitHub <LinkIcon className="size-3" />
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
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.04 }}
                    className="bg-black/60 border border-cyber-border p-5 space-y-3 hover:border-cyber-red/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-mono text-cyber-red font-bold uppercase text-sm">{b.name}</h4>
                        <p className="font-mono text-[10px] text-gray-500">
                          {b.domain || '-'} // {b.date || 'Tanggal tidak diketahui'}
                        </p>
                      </div>
                      {b.passwordRisk && (
                        <span className="font-mono text-[9px] px-2 py-0.5 border border-cyber-red/40 text-cyber-red uppercase">
                          PWD: {b.passwordRisk}
                        </span>
                      )}
                    </div>
                    {b.dataClasses && (
                      <div className="font-mono text-[10px] text-gray-300 bg-black/60 p-2.5 border border-cyber-border/50">
                        <span className="text-gray-500 uppercase block mb-1">Data Terekspos:</span>
                        {b.dataClasses}
                      </div>
                    )}
                    {b.details && <p className="font-mono text-[10px] text-gray-500 leading-relaxed line-clamp-3">{b.details}</p>}
                  </motion.div>
                ))}
              </div>
            ) : breaches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {breaches.map((site, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.04 }}
                    className="bg-black/50 border border-cyber-border p-4 flex flex-col gap-3 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-cyber-red font-bold uppercase">{site}</span>
                      <LinkIcon className="size-4 text-gray-600 group-hover:text-cyber-red transition-colors" />
                    </div>
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(site)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-gray-500 hover:text-white transition-colors flex items-center gap-2"
                    >
                      Pencarian Lanjut <Search className="size-3" />
                    </a>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center p-8 bg-black/50 border border-cyber-border border-dashed font-mono">
                <Shield className="size-12 text-cyber-red/50 mx-auto mb-4" />
                <p className="text-gray-500 mb-2 uppercase tracking-widest">TIDAK ADA BREACH DITEMUKAN</p>
                <p className="text-xs text-cyber-red">Email tidak tercatat pada indeks kebocoran publik XposedOrNot.</p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
