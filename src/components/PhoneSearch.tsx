import React, { useState } from "react";
import {
  Phone,
  Search,
  ExternalLink,
  Copy,
  Check,
  Download,
  MessageCircle,
  Send,
  Globe,
  Radio,
  Info,
  ShieldAlert
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { downloadExportFile } from "../services/osintService";
import { copyToClipboard } from "../utils/clipboard";

interface CarrierMatch {
  operator: string;
  brand: string;
  networkType: string;
  prefix: string;
  notes?: string;
}

interface PhoneAnalysis {
  rawInput: string;
  digitsOnly: string;
  e164: string;
  localFormat: string;
  intlDigits: string;
  formattedDisplay: string;
  countryName: string;
  countryCode: string;
  isoCode: string;
  lineType: string;
  carrier: CarrierMatch | null;
  areaInfo: string | null;
  isValidLength: boolean;
  dorks: { label: string; query: string; url: string }[];
}

const ID_MOBILE_PREFIXES: Record<string, Omit<CarrierMatch, "prefix">> = {
  // Telkomsel
  "0811": { operator: "Telkomsel", brand: "Kartu Halo (Pascabayar)", networkType: "GSM / 4G LTE / 5G" },
  "0812": { operator: "Telkomsel", brand: "Simpati / Telkomsel Prabayar", networkType: "GSM / 4G LTE / 5G" },
  "0813": { operator: "Telkomsel", brand: "Simpati / Telkomsel Prabayar", networkType: "GSM / 4G LTE / 5G" },
  "0821": { operator: "Telkomsel", brand: "Simpati Freedom / Prabayar", networkType: "GSM / 4G LTE / 5G" },
  "0822": { operator: "Telkomsel", brand: "Simpati Loop / Prabayar", networkType: "GSM / 4G LTE / 5G" },
  "0823": { operator: "Telkomsel", brand: "Kartu AS", networkType: "GSM / 4G LTE / 5G" },
  "0851": { operator: "Telkomsel", brand: "Kartu AS / by.U Digital", networkType: "GSM / 4G LTE / 5G" },
  "0852": { operator: "Telkomsel", brand: "Kartu AS", networkType: "GSM / 4G LTE / 5G" },
  "0853": { operator: "Telkomsel", brand: "Kartu AS / Nusantara", networkType: "GSM / 4G LTE / 5G" },

  // Indosat Ooredoo Hutchison
  "0814": { operator: "Indosat Ooredoo Hutchison", brand: "IM3 / Indosat M2", networkType: "GSM / 4G LTE / 5G" },
  "0815": { operator: "Indosat Ooredoo Hutchison", brand: "Matrix / Mentari", networkType: "GSM / 4G LTE / 5G" },
  "0816": { operator: "Indosat Ooredoo Hutchison", brand: "Mentari / Matrix", networkType: "GSM / 4G LTE / 5G" },
  "0855": { operator: "Indosat Ooredoo Hutchison", brand: "Matrix Pascabayar", networkType: "GSM / 4G LTE / 5G" },
  "0856": { operator: "Indosat Ooredoo Hutchison", brand: "IM3 Ooredoo", networkType: "GSM / 4G LTE / 5G" },
  "0857": { operator: "Indosat Ooredoo Hutchison", brand: "IM3 Ooredoo", networkType: "GSM / 4G LTE / 5G" },
  "0858": { operator: "Indosat Ooredoo Hutchison", brand: "Mentari Ooredoo", networkType: "GSM / 4G LTE / 5G" },

  // XL Axiata
  "0817": { operator: "XL Axiata", brand: "XL Prabayar / Prioritas", networkType: "GSM / 4G LTE / 5G" },
  "0818": { operator: "XL Axiata", brand: "XL Prabayar / Bebas", networkType: "GSM / 4G LTE / 5G" },
  "0819": { operator: "XL Axiata", brand: "XL Prabayar / Live.On", networkType: "GSM / 4G LTE / 5G" },
  "0859": { operator: "XL Axiata", brand: "XL Prabayar / Prioritas", networkType: "GSM / 4G LTE / 5G" },
  "0877": { operator: "XL Axiata", brand: "XL Prabayar", networkType: "GSM / 4G LTE / 5G" },
  "0878": { operator: "XL Axiata", brand: "XL Prabayar", networkType: "GSM / 4G LTE / 5G" },

  // Axis (XL Axiata)
  "0831": { operator: "AXIS (XL Axiata)", brand: "AXIS Prabayar", networkType: "GSM / 4G LTE" },
  "0832": { operator: "AXIS (XL Axiata)", brand: "AXIS Prabayar", networkType: "GSM / 4G LTE" },
  "0833": { operator: "AXIS (XL Axiata)", brand: "AXIS Prabayar", networkType: "GSM / 4G LTE" },
  "0838": { operator: "AXIS (XL Axiata)", brand: "AXIS Prabayar", networkType: "GSM / 4G LTE" },

  // Tri (IOH)
  "0895": { operator: "Tri / 3 (IOH)", brand: "Tri Indonesia", networkType: "GSM / 4G LTE / 5G" },
  "0896": { operator: "Tri / 3 (IOH)", brand: "Tri Indonesia", networkType: "GSM / 4G LTE / 5G" },
  "0897": { operator: "Tri / 3 (IOH)", brand: "Tri Indonesia", networkType: "GSM / 4G LTE / 5G" },
  "0898": { operator: "Tri / 3 (IOH)", brand: "Tri Indonesia", networkType: "GSM / 4G LTE / 5G" },
  "0899": { operator: "Tri / 3 (IOH)", brand: "Tri Indonesia", networkType: "GSM / 4G LTE / 5G" },

  // Smartfren
  "0881": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0882": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0883": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0884": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0885": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0886": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0887": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0888": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" },
  "0889": { operator: "Smartfren", brand: "Smartfren 4G", networkType: "4G LTE (VoLTE)" }
};

const ID_LANDLINE_CODES: Record<string, string> = {
  "021": "DKI Jakarta, Bekasi, Depok, Tangerang, Bogor (Sebagian)",
  "022": "Bandung, Cimahi & Bandung Raya",
  "024": "Semarang, Ungaran & Sekitarnya",
  "0251": "Kota & Kabupaten Bogor",
  "0254": "Serang & Cilegon",
  "0271": "Surakarta / Solo, Sukoharjo, Karanganyar",
  "0274": "DI Yogyakarta, Sleman, Bantul",
  "0281": "Purwokerto & Banyumas",
  "031": "Surabaya, Sidoarjo, Gresik",
  "0341": "Malang & Batu",
  "0361": "Denpasar, Badung, Gianyar (Bali)",
  "0370": "Mataram & Lombok (NTB)",
  "0411": "Makassar, Maros, Gowa",
  "0431": "Manado & Minahasa",
  "0511": "Banjarmasin & Banjarbaru",
  "0541": "Samarinda & Tenggarong",
  "0542": "Balikpapan",
  "0561": "Pontianak & Kubu Raya",
  "061": "Medan, Binjai, Deli Serdang",
  "0651": "Banda Aceh",
  "0711": "Palembang",
  "0721": "Bandar Lampung",
  "0741": "Jambi",
  "0751": "Padang",
  "0761": "Pekanbaru",
  "0778": "Batam"
};

const COUNTRY_CODES: { code: string; name: string; iso: string }[] = [
  { code: "62", name: "Indonesia", iso: "id" },
  { code: "60", name: "Malaysia", iso: "my" },
  { code: "65", name: "Singapura", iso: "sg" },
  { code: "66", name: "Thailand", iso: "th" },
  { code: "63", name: "Filipina", iso: "ph" },
  { code: "61", name: "Australia", iso: "au" },
  { code: "81", name: "Jepang", iso: "jp" },
  { code: "82", name: "Korea Selatan", iso: "kr" },
  { code: "86", name: "Tiongkok", iso: "cn" },
  { code: "91", name: "India", iso: "in" },
  { code: "966", name: "Arab Saudi", iso: "sa" },
  { code: "971", name: "Uni Emirat Arab", iso: "ae" },
  { code: "44", name: "Inggris (UK)", iso: "gb" },
  { code: "49", name: "Jerman", iso: "de" },
  { code: "33", name: "Prancis", iso: "fr" },
  { code: "31", name: "Belanda", iso: "nl" },
  { code: "1", name: "Amerika Serikat / Kanada", iso: "us" }
];

function analyzePhoneNumber(raw: string): PhoneAnalysis | null {
  const cleaned = raw.trim();
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;

  let intlDigits = digits;
  let countryName = "Internasional / Lainnya";
  let countryCode = "";
  let isoCode = "id";
  let localFormat = digits;

  if (cleaned.startsWith("+") && !cleaned.startsWith("+62")) {
    const matched = [...COUNTRY_CODES]
      .sort((a, b) => b.code.length - a.code.length)
      .find((c) => digits.startsWith(c.code));
    if (matched) {
      countryCode = matched.code;
      countryName = matched.name;
      isoCode = matched.iso;
      localFormat = digits.slice(matched.code.length);
    } else {
      countryCode = digits.slice(0, 2);
      localFormat = digits;
    }
  } else if (digits.startsWith("0")) {
    countryCode = "62";
    countryName = "Indonesia";
    isoCode = "id";
    localFormat = digits;
    intlDigits = "62" + digits.slice(1);
  } else if (digits.startsWith("62")) {
    countryCode = "62";
    countryName = "Indonesia";
    isoCode = "id";
    localFormat = "0" + digits.slice(2);
    intlDigits = digits;
  } else if (digits.startsWith("8") && digits.length >= 9 && digits.length <= 13) {
    countryCode = "62";
    countryName = "Indonesia";
    isoCode = "id";
    localFormat = "0" + digits;
    intlDigits = "62" + digits;
  } else {
    const matched = [...COUNTRY_CODES]
      .sort((a, b) => b.code.length - a.code.length)
      .find((c) => digits.startsWith(c.code));
    if (matched) {
      countryCode = matched.code;
      countryName = matched.name;
      isoCode = matched.iso;
      localFormat = digits.slice(matched.code.length);
    }
  }

  const e164 = `+${intlDigits}`;
  let carrier: CarrierMatch | null = null;
  let areaInfo: string | null = null;
  let lineType = "Nomor Internasional";

  if (countryCode === "62") {
    if (localFormat.startsWith("0800") || localFormat.startsWith("0804") || localFormat.startsWith("0809")) {
      lineType = "Bebas Pulsa / Layanan Premium";
    } else if (localFormat.startsWith("08")) {
      const prefix4 = localFormat.slice(0, 4);
      const match = ID_MOBILE_PREFIXES[prefix4];
      if (match) {
        carrier = { ...match, prefix: prefix4 };
        lineType = "Seluler (Mobile)";
      } else {
        lineType = "Seluler (Prefix Tidak Terdaftar)";
      }
    } else {
      const matchedArea = Object.keys(ID_LANDLINE_CODES)
        .sort((a, b) => b.length - a.length)
        .find((code) => localFormat.startsWith(code));
      if (matchedArea) {
        areaInfo = `${matchedArea} — ${ID_LANDLINE_CODES[matchedArea]}`;
        lineType = "Telepon Tetap (PSTN / Kantor)";
      } else {
        lineType = "Telepon Tetap / Layanan Khusus";
      }
    }
  }

  const formattedDisplay =
    countryCode === "62" && localFormat.startsWith("08")
      ? `+62 ${localFormat.slice(1, 4)}-${localFormat.slice(4, 8)}-${localFormat.slice(8)}`
      : e164;

  const isValidLength =
    countryCode === "62" ? localFormat.length >= 9 && localFormat.length <= 14 : intlDigits.length >= 8 && intlDigits.length <= 15;

  const variants =
    countryCode === "62"
      ? `"${localFormat}" OR "${e164}" OR "${intlDigits}"`
      : `"${e164}" OR "${intlDigits}"`;

  const dorks = [
    {
      label: "Jejak Umum Web",
      query: variants,
      url: `https://www.google.com/search?q=${encodeURIComponent(variants)}`
    },
    {
      label: "Media Sosial & Forum",
      query: `(${variants}) (site:facebook.com OR site:instagram.com OR site:x.com OR site:tiktok.com OR site:linkedin.com)`,
      url: `https://www.google.com/search?q=${encodeURIComponent(
        `(${variants}) (site:facebook.com OR site:instagram.com OR site:x.com OR site:tiktok.com OR site:linkedin.com)`
      )}`
    },
    {
      label: "Marketplace / Iklan",
      query: `(${variants}) (site:tokopedia.com OR site:shopee.co.id OR site:olx.co.id OR site:bukalapak.com)`,
      url: `https://www.google.com/search?q=${encodeURIComponent(
        `(${variants}) (site:tokopedia.com OR site:shopee.co.id OR site:olx.co.id OR site:bukalapak.com)`
      )}`
    },
    {
      label: "Dokumen & PDF Publik",
      query: `(${variants}) (filetype:pdf OR filetype:xlsx OR filetype:docx OR filetype:csv)`,
      url: `https://www.google.com/search?q=${encodeURIComponent(
        `(${variants}) (filetype:pdf OR filetype:xlsx OR filetype:docx OR filetype:csv)`
      )}`
    }
  ];

  return {
    rawInput: raw,
    digitsOnly: digits,
    e164,
    localFormat,
    intlDigits,
    formattedDisplay,
    countryName,
    countryCode,
    isoCode,
    lineType,
    carrier,
    areaInfo,
    isValidLength,
    dorks
  };
}

export default function PhoneSearch() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<PhoneAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = analyzePhoneNumber(input);
    if (!parsed) {
      setResult(null);
      setError("FORMAT NOMOR TIDAK VALID. MASUKKAN 7–15 DIGIT (CONTOH: 081234567890 ATAU +6281234567890).");
      return;
    }
    setResult(parsed);
  };

  const copyText = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    }
  };

  const handleExport = () => {
    if (!result) return;
    downloadExportFile(
      `phone_osint_${result.intlDigits}.json`,
      JSON.stringify(result, null, 2),
      "application/json"
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Lacak Nomor HP
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          Carrier HLR Prefix, Area Code &amp; Messaging Footprint Pivots
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0 group">
        <div className="relative flex-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="MASUKKAN NOMOR (0812..., +62812..., +65...)..."
            className="tactical-input sm:border-r-0 pr-10"
          />
          <Phone className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/30 group-focus-within:text-cyber-red/70 transition-colors pointer-events-none" />
        </div>
        <button type="submit" disabled={!input.trim()} className="tactical-btn sm:w-48 whitespace-nowrap">
          <Search className="size-5" />
          ANALISIS
        </button>
      </form>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-3xl mx-auto p-4 bg-cyber-red/10 border border-cyber-red text-cyber-red text-center font-mono text-xs uppercase flex items-center justify-center gap-2"
          >
            <ShieldAlert className="size-4 shrink-0" />
            {error}
          </motion.div>
        )}

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-5xl mx-auto space-y-6"
          >
            {/* Header & Formats */}
            <div className="tactical-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cyber-border pb-4">
                <div>
                  <div className="text-[11px] font-mono text-gray-400 uppercase">Target_Formatted</div>
                  <div className="text-xl sm:text-2xl font-mono font-bold text-white tracking-wider tabular-nums">
                    {result.formattedDisplay}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1.5 text-[11px] font-mono uppercase border ${
                      result.isValidLength
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                        : "border-yellow-500/40 bg-yellow-500/10 text-yellow-400"
                    }`}
                  >
                    {result.isValidLength ? "PANJANG DIGIT VALID" : "PANJANG TIDAK STANDAR"}
                  </span>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="min-h-[38px] px-4 py-2 bg-cyber-red/10 border border-cyber-red/40 hover:bg-cyber-red hover:text-black text-cyber-red font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="size-3.5" /> EXPORT_JSON
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs tabular-nums">
                {[
                  { key: "e164", label: "FORMAT E.164", val: result.e164 },
                  { key: "local", label: "FORMAT LOKAL", val: result.localFormat },
                  { key: "intl", label: "DIGIT INTERNASIONAL", val: result.intlDigits }
                ].map((item) => (
                  <div
                    key={item.key}
                    className="bg-black/40 border border-cyber-border/60 p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-gray-400 uppercase">{item.label}</div>
                      <div className="text-white mt-0.5 truncate">{item.val}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(item.key, item.val)}
                      className="p-2 border border-cyber-border text-gray-300 hover:text-cyber-red hover:border-cyber-red transition-colors shrink-0 cursor-pointer"
                      title="Salin"
                    >
                      {copiedKey === item.key ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Carrier & Direct Messaging */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="tactical-card p-5 sm:p-6 space-y-4">
                <h3 className="text-xs font-bold text-cyber-red flex items-center gap-2 uppercase tracking-widest font-mono">
                  <Radio className="size-4" /> Identifikasi_Operator_&_Wilayah
                </h3>
                <div className="space-y-3 font-mono text-xs tabular-nums">
                  <div className="bg-black/30 p-3 border border-cyber-border/50 flex justify-between gap-3">
                    <span className="text-gray-400">NEGARA</span>
                    <span className="text-white uppercase text-right">
                      {result.countryName} (+{result.countryCode || "?"})
                    </span>
                  </div>
                  <div className="bg-black/30 p-3 border border-cyber-border/50 flex justify-between gap-3">
                    <span className="text-gray-400">TIPE SALURAN</span>
                    <span className="text-white uppercase text-right">{result.lineType}</span>
                  </div>
                  {result.carrier && (
                    <>
                      <div className="bg-black/30 p-3 border border-cyber-border/50 flex justify-between gap-3">
                        <span className="text-gray-400">OPERATOR ASAL (HLR)</span>
                        <span className="text-cyber-red font-bold uppercase text-right">{result.carrier.operator}</span>
                      </div>
                      <div className="bg-black/30 p-3 border border-cyber-border/50 flex justify-between gap-3">
                        <span className="text-gray-400">KARTU / BRAND</span>
                        <span className="text-white uppercase text-right">{result.carrier.brand}</span>
                      </div>
                      <div className="bg-black/30 p-3 border border-cyber-border/50 flex justify-between gap-3">
                        <span className="text-gray-400">TEKNOLOGI JARINGAN</span>
                        <span className="text-gray-200 uppercase text-right">{result.carrier.networkType}</span>
                      </div>
                    </>
                  )}
                  {result.areaInfo && (
                    <div className="bg-black/30 p-3 border border-cyber-border/50">
                      <div className="text-[11px] text-gray-400 uppercase">ZONA KODE AREA PSTN</div>
                      <div className="text-white mt-0.5">{result.areaInfo}</div>
                    </div>
                  )}
                </div>
              </div>

              <div className="tactical-card p-5 sm:p-6 space-y-4">
                <h3 className="text-xs font-bold text-cyber-red flex items-center gap-2 uppercase tracking-widest font-mono">
                  <Globe className="size-4" /> Verifikasi_Akun_&_Pivot_OSINT
                </h3>
                <div className="grid grid-cols-1 gap-3 font-mono text-xs">
                  <a
                    href={`https://wa.me/${result.intlDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] p-3.5 bg-emerald-500/10 border border-emerald-500/30 hover:border-emerald-400 text-emerald-300 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <MessageCircle className="size-4" /> CEK AKUN WHATSAPP (wa.me)
                    </span>
                    <ExternalLink className="size-4" />
                  </a>

                  <a
                    href={`https://t.me/+${result.intlDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] p-3.5 bg-sky-500/10 border border-sky-500/30 hover:border-sky-400 text-sky-300 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Send className="size-4" /> CEK AKUN TELEGRAM (t.me/+)
                    </span>
                    <ExternalLink className="size-4" />
                  </a>

                  <a
                    href={`https://www.truecaller.com/search/${result.isoCode}/${encodeURIComponent(result.localFormat)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] p-3.5 bg-blue-500/10 border border-blue-500/30 hover:border-blue-400 text-blue-300 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Search className="size-4" /> CARI DI TRUECALLER WEB
                    </span>
                    <ExternalLink className="size-4" />
                  </a>
                </div>
              </div>
            </div>

            {/* Google Dorks */}
            <div className="tactical-card p-5 sm:p-6 space-y-4">
              <h3 className="text-xs font-bold text-cyber-red uppercase tracking-widest font-mono">
                Pencarian_Jejak_Publik (Google Dorks)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                {result.dorks.map((dork) => (
                  <a
                    key={dork.label}
                    href={dork.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 bg-black/40 border border-cyber-border hover:border-cyber-red/60 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="text-white font-bold uppercase group-hover:text-cyber-red transition-colors">
                        {dork.label}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate mt-0.5">{dork.query}</div>
                    </div>
                    <ExternalLink className="size-4 text-gray-400 group-hover:text-cyber-red shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-4xl mx-auto tactical-card p-4 bg-yellow-500/5 border-yellow-500/30 flex gap-4 items-start">
        <Info className="size-5 text-yellow-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-yellow-300/90 font-mono uppercase font-semibold leading-relaxed">
          CATATAN: IDENTIFIKASI OPERATOR BERDASARKAN BLOK PREFIX HLR ASLI KOMINFO. NOMOR YANG TELAH MELAKUKAN PORTING
          ATAU PENYEDIA LAYANAN VIRTUAL TETAP MENUNJUKKAN OPERATOR PENERBIT AWAL PREFIX.
        </p>
      </div>
    </div>
  );
}
