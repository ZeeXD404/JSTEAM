import React, { useState } from "react";
import CryptoJS from "crypto-js";
import {
  Hash,
  KeyRound,
  Copy,
  Check,
  Download,
  SearchCode,
  ShieldCheck,
  AlertTriangle
} from "lucide-react";
import { motion } from "motion/react";
import { downloadExportFile } from "../services/osintService";
import { copyToClipboard } from "../utils/clipboard";

interface HashMatch {
  algorithm: string;
  bits: string;
  confidence: "TINGGI" | "SEDANG";
  details: string;
}

interface JwtDecoded {
  header: Record<string, any>;
  payload: Record<string, any>;
  signaturePresent: boolean;
  isExpired: boolean | null;
  expDate: string | null;
  iatDate: string | null;
}

function decodeBase64Url(str: string): string {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function tryParseJwt(token: string): JwtDecoded | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    if (typeof header !== "object" || header === null || typeof payload !== "object" || payload === null) {
      return null;
    }

    let isExpired: boolean | null = null;
    let expDate: string | null = null;
    let iatDate: string | null = null;

    if (typeof payload.exp === "number") {
      const expMs = payload.exp * 1000;
      isExpired = Date.now() > expMs;
      expDate = new Date(expMs).toLocaleString("id-ID");
    }
    if (typeof payload.iat === "number") {
      iatDate = new Date(payload.iat * 1000).toLocaleString("id-ID");
    }

    return {
      header,
      payload,
      signaturePresent: parts[2].length > 0,
      isExpired,
      expDate,
      iatDate
    };
  } catch {
    return null;
  }
}

function identifyHash(raw: string): { matches: HashMatch[]; jwt: JwtDecoded | null } {
  const val = raw.trim();
  if (!val) return { matches: [], jwt: null };

  const jwt = tryParseJwt(val);
  const matches: HashMatch[] = [];

  if (jwt) {
    matches.push({
      algorithm: "JSON Web Token (JWT)",
      bits: "3 Segmen Base64URL",
      confidence: "TINGGI",
      details: `Algoritma header: ${String(jwt.header.alg || "tidak diketahui")}`
    });
  }

  if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(val)) {
    const cost = val.slice(4, 6);
    matches.push({
      algorithm: "bcrypt",
      bits: "Modular Crypt (60 chars)",
      confidence: "TINGGI",
      details: `Work factor / cost = ${cost} (2^${cost} iterasi)`
    });
  } else if (/^\$argon2(id|i|d)\$/.test(val)) {
    matches.push({
      algorithm: "Argon2",
      bits: "Modular KDF",
      confidence: "TINGGI",
      details: "Password hashing modern berbasis memori (PHC winner)"
    });
  } else if (/^\$1\$[./A-Za-z0-9]{1,8}\$[./A-Za-z0-9]{22}$/.test(val)) {
    matches.push({ algorithm: "MD5-Crypt ($1$)", bits: "128-bit salted", confidence: "TINGGI", details: "Format shadow Unix klasik" });
  } else if (/^\$5\$/.test(val)) {
    matches.push({ algorithm: "SHA-256-Crypt ($5$)", bits: "256-bit salted", confidence: "TINGGI", details: "Format shadow Linux" });
  } else if (/^\$6\$/.test(val)) {
    matches.push({ algorithm: "SHA-512-Crypt ($6$)", bits: "512-bit salted", confidence: "TINGGI", details: "Format shadow Linux modern" });
  } else if (/^pbkdf2_sha256\$\d+\$/.test(val)) {
    matches.push({ algorithm: "Django PBKDF2-SHA256", bits: "256-bit iterated", confidence: "TINGGI", details: "Format hash bawaan framework Django" });
  } else if (/^\*[A-Fa-f0-9]{40}$/.test(val)) {
    matches.push({ algorithm: "MySQL 4.1+ / SHA-1 double", bits: "160-bit", confidence: "TINGGI", details: "Hash password MySQL (* + 40 hex)" });
  }

  if (/^[A-Fa-f0-9]+$/.test(val)) {
    switch (val.length) {
      case 8:
        matches.push({ algorithm: "CRC32 / Adler-32", bits: "32-bit", confidence: "SEDANG", details: "Checksum integritas non-kriptografis" });
        break;
      case 16:
        matches.push({ algorithm: "MySQL323 / xxHash64 / Half-MD5", bits: "64-bit", confidence: "SEDANG", details: "Hash 64-bit heksadesimal" });
        break;
      case 32:
        matches.push({ algorithm: "MD5", bits: "128-bit", confidence: "TINGGI", details: "Digest MD5 standar (rentan collision)" });
        matches.push({ algorithm: "NTLM / MD4", bits: "128-bit", confidence: "SEDANG", details: "Digest autentikasi Windows NTLM / LM" });
        break;
      case 40:
        matches.push({ algorithm: "SHA-1", bits: "160-bit", confidence: "TINGGI", details: "Digest SHA-1 / Git commit hash" });
        matches.push({ algorithm: "RIPEMD-160", bits: "160-bit", confidence: "SEDANG", details: "Sering dipakai di alamat kripto Bitcoin" });
        break;
      case 56:
        matches.push({ algorithm: "SHA-224 / SHA3-224", bits: "224-bit", confidence: "TINGGI", details: "Keluarga SHA-2 / SHA-3 terpotong" });
        break;
      case 64:
        matches.push({ algorithm: "SHA-256", bits: "256-bit", confidence: "TINGGI", details: "Standar integritas file & sertifikat modern" });
        matches.push({ algorithm: "SHA3-256 / BLAKE2s", bits: "256-bit", confidence: "SEDANG", details: "Kandidat digest 256-bit lain" });
        break;
      case 96:
        matches.push({ algorithm: "SHA-384 / SHA3-384", bits: "384-bit", confidence: "TINGGI", details: "Keluarga SHA-2 / SHA-3 384-bit" });
        break;
      case 128:
        matches.push({ algorithm: "SHA-512", bits: "512-bit", confidence: "TINGGI", details: "Digest SHA-2 512-bit" });
        matches.push({ algorithm: "SHA3-512 / Whirlpool / BLAKE2b", bits: "512-bit", confidence: "SEDANG", details: "Kandidat digest 512-bit lain" });
        break;
      default:
        matches.push({
          algorithm: `Hex String (${val.length} chars)`,
          bits: `${val.length * 4}-bit`,
          confidence: "SEDANG",
          details: "String heksadesimal kustom atau potongan digest"
        });
    }
  } else if (!jwt && matches.length === 0 && /^[A-Za-z0-9+/=_-]{8,}$/.test(val)) {
    matches.push({
      algorithm: "Base64 / Base64URL / Token",
      bits: `${val.length} chars`,
      confidence: "SEDANG",
      details: "Format encoding Base64 atau token aplikasi"
    });
  }

  return { matches, jwt };
}

async function webCryptoDigest(algo: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512", text: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
    const encoded = new TextEncoder().encode(text);
    const buffer = await crypto.subtle.digest(algo, encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  if (algo === "SHA-1") return CryptoJS.SHA1(text).toString();
  if (algo === "SHA-256") return CryptoJS.SHA256(text).toString();
  if (algo === "SHA-384") return CryptoJS.SHA384(text).toString();
  return CryptoJS.SHA512(text).toString();
}

export default function HashTools() {
  const [mode, setMode] = useState<"identify" | "generate">("identify");
  const [hashInput, setHashInput] = useState("");
  const [plainInput, setPlainInput] = useState("");
  const [digests, setDigests] = useState<{
    md5: string;
    sha1: string;
    sha256: string;
    sha384: string;
    sha512: string;
    base64: string;
    hex: string;
  } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const analysis = identifyHash(hashInput);

  const handleGenerate = async (text: string) => {
    setPlainInput(text);
    if (!text) {
      setDigests(null);
      return;
    }

    const bytes = new TextEncoder().encode(text);
    const base64 = btoa(String.fromCharCode(...bytes));
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const [sha1, sha256, sha384, sha512] = await Promise.all([
      webCryptoDigest("SHA-1", text),
      webCryptoDigest("SHA-256", text),
      webCryptoDigest("SHA-384", text),
      webCryptoDigest("SHA-512", text)
    ]);

    setDigests({
      md5: CryptoJS.MD5(text).toString(),
      sha1,
      sha256,
      sha384,
      sha512,
      base64,
      hex
    });
  };

  const copyValue = async (key: string, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Hash &amp; Token Lab
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          Cryptographic Signature Identifier, JWT Inspector &amp; Digest Generator
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="max-w-xl mx-auto grid grid-cols-2 border border-cyber-border bg-black/50 p-1 font-mono text-xs">
        <button
          type="button"
          onClick={() => setMode("identify")}
          className={`min-h-[42px] py-2.5 uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            mode === "identify" ? "bg-cyber-red text-black font-bold" : "text-gray-300 hover:text-white"
          }`}
        >
          <SearchCode className="size-4" /> IDENTIFIKASI &amp; JWT
        </button>
        <button
          type="button"
          onClick={() => setMode("generate")}
          className={`min-h-[42px] py-2.5 uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            mode === "generate" ? "bg-cyber-red text-black font-bold" : "text-gray-300 hover:text-white"
          }`}
        >
          <KeyRound className="size-4" /> GENERATOR HASH
        </button>
      </div>

      {mode === "identify" ? (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="tactical-card p-5 sm:p-6 space-y-4">
            <label className="text-[11px] font-mono text-gray-300 uppercase tracking-widest flex items-center justify-between tabular-nums">
              <span>TEMPEL HASH, BCRYPT, ARGON2, ATAU TOKEN JWT</span>
              <span className="text-gray-400">{hashInput.trim().length} KARAKTER</span>
            </label>
            <textarea
              rows={3}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              placeholder="Contoh: 5d41402abc4b2a76b9719d911017c592 atau eyJhbGciOiJIUzI1NiIs..."
              className="w-full bg-black/60 border border-cyber-border p-4 font-mono text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-cyber-red transition-colors"
            />
          </div>

          {hashInput.trim() && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="tactical-card p-5 sm:p-6 space-y-4">
                <h3 className="text-xs font-mono font-bold text-cyber-red uppercase tracking-widest flex items-center gap-2 tabular-nums">
                  <Hash className="size-4" /> KANDIDAT_ALGORITMA ({analysis.matches.length})
                </h3>
                {analysis.matches.length > 0 ? (
                  <div className="space-y-3">
                    {analysis.matches.map((m, idx) => (
                      <div
                        key={`${m.algorithm}-${idx}`}
                        className="p-4 bg-black/40 border border-cyber-border/70 flex flex-wrap items-center justify-between gap-4 font-mono"
                      >
                        <div>
                          <div className="text-sm font-bold text-white">{m.algorithm}</div>
                          <div className="text-xs text-gray-400 mt-1">{m.details}</div>
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="px-2.5 py-1 border border-cyber-border bg-black text-gray-200">
                            {m.bits}
                          </span>
                          <span
                            className={`px-2.5 py-1 border ${
                              m.confidence === "TINGGI"
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                                : "border-yellow-500/40 bg-yellow-500/10 text-yellow-400"
                            }`}
                          >
                            KEYAKINAN {m.confidence}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-black/30 border border-cyber-border text-xs font-mono text-gray-400">
                    Pola tidak cocok dengan signature hash standar. Pastikan tidak ada spasi atau karakter tambahan.
                  </div>
                )}
              </div>

              {analysis.jwt && (
                <div className="tactical-card p-5 sm:p-6 space-y-4 border-cyber-red/40">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-xs font-mono font-bold text-white uppercase tracking-widest flex items-center gap-2">
                      <ShieldCheck className="size-4 text-cyber-red" /> DEKODE_PAYLOAD_JWT
                    </h3>
                    {analysis.jwt.isExpired !== null && (
                      <span
                        className={`px-3 py-1 text-[11px] font-mono uppercase border flex items-center gap-1.5 ${
                          analysis.jwt.isExpired
                            ? "border-red-500/40 bg-red-500/10 text-red-400"
                            : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                        }`}
                      >
                        {analysis.jwt.isExpired ? <AlertTriangle className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
                        {analysis.jwt.isExpired ? "TOKEN KADALUWARSA" : "TOKEN MASIH AKTIF"}
                      </span>
                    )}
                  </div>

                  {(analysis.jwt.iatDate || analysis.jwt.expDate) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                      {analysis.jwt.iatDate && (
                        <div className="p-3 bg-black/30 border border-cyber-border/50">
                          <span className="text-gray-400 block text-[11px] uppercase">DITERBITKAN (IAT)</span>
                          <span className="text-white mt-0.5 block">{analysis.jwt.iatDate}</span>
                        </div>
                      )}
                      {analysis.jwt.expDate && (
                        <div className="p-3 bg-black/30 border border-cyber-border/50">
                          <span className="text-gray-400 block text-[11px] uppercase">KADALUWARSA (EXP)</span>
                          <span className="text-white mt-0.5 block">{analysis.jwt.expDate}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                    <div className="bg-black/50 border border-cyber-border p-4">
                      <div className="text-[11px] text-cyber-red uppercase mb-2 font-semibold">HEADER</div>
                      <pre className="text-gray-200 overflow-x-auto whitespace-pre-wrap break-all">
                        {JSON.stringify(analysis.jwt.header, null, 2)}
                      </pre>
                    </div>
                    <div className="bg-black/50 border border-cyber-border p-4">
                      <div className="text-[11px] text-cyber-red uppercase mb-2 font-semibold">PAYLOAD</div>
                      <pre className="text-gray-200 overflow-x-auto whitespace-pre-wrap break-all">
                        {JSON.stringify(analysis.jwt.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>
      ) : (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="tactical-card p-5 sm:p-6 space-y-4">
            <label className="text-[11px] font-mono text-gray-300 uppercase tracking-widest block">
              INPUT TEKS UNTUK MENGHASILKAN DIGEST KRIPTOGRAFI SECARA REAL-TIME
            </label>
            <textarea
              rows={3}
              value={plainInput}
              onChange={(e) => handleGenerate(e.target.value)}
              placeholder="Ketik teks, password uji coba, atau string di sini..."
              className="w-full bg-black/60 border border-cyber-border p-4 font-mono text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-cyber-red transition-colors"
            />
          </div>

          {digests && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="tactical-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-cyber-border pb-3">
                <h3 className="text-xs font-mono font-bold text-cyber-red uppercase tracking-widest">
                  OUTPUT_DIGEST_&_ENCODING
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    downloadExportFile("hash_digests.json", JSON.stringify(digests, null, 2), "application/json")
                  }
                  className="min-h-[38px] px-4 py-2 bg-cyber-red/10 border border-cyber-red/40 hover:bg-cyber-red hover:text-black text-cyber-red font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="size-3.5" /> EXPORT_JSON
                </button>
              </div>

              <div className="space-y-3 font-mono text-xs">
                {[
                  { label: "MD5 (128-bit)", val: digests.md5 },
                  { label: "SHA-1 (160-bit)", val: digests.sha1 },
                  { label: "SHA-256 (256-bit)", val: digests.sha256 },
                  { label: "SHA-384 (384-bit)", val: digests.sha384 },
                  { label: "SHA-512 (512-bit)", val: digests.sha512 },
                  { label: "BASE64 (UTF-8)", val: digests.base64 },
                  { label: "HEXADECIMAL", val: digests.hex }
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3.5 bg-black/40 border border-cyber-border/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-gray-400 uppercase">{item.label}</div>
                      <div className="text-white break-all mt-0.5 select-all">{item.val}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyValue(item.label, item.val)}
                      className="p-2.5 border border-cyber-border text-gray-300 hover:text-cyber-red hover:border-cyber-red shrink-0 transition-colors cursor-pointer"
                      title="Salin"
                    >
                      {copied === item.label ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
