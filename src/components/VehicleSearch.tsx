import React, { useState, useMemo } from "react";
import { Search, Loader2, Link as LinkIcon, Car, ShieldAlert, ExternalLink, Filter } from "lucide-react";
import { motion } from "motion/react";

interface RegionalSamsat {
  name: string;
  url: string;
  desc: string;
  region: string;
}

const REGIONAL_SAMSAT: RegionalSamsat[] = [
  { name: "Samsat DKI Jakarta", url: "https://samsat-pkb.jakarta.go.id/INFO_PKB", desc: "Info PKB Bapenda DKI Jakarta", region: "Jawa" },
  { name: "Samsat Jawa Barat", url: "https://bapenda.jabarprov.go.id/infopkb/", desc: "Sambara - Bapenda Jawa Barat", region: "Jawa" },
  { name: "Samsat Jawa Tengah", url: "https://bapenda.jatengprov.go.id/info-pajak-kendaraan-bermotor/", desc: "New Sakpole - Bapenda Jateng", region: "Jawa" },
  { name: "Samsat Jawa Timur", url: "https://info.dipendajatim.go.id/index.php?page=info_pkb", desc: "E-Samsat Jatim - Bapenda Jatim", region: "Jawa" },
  { name: "Samsat Banten", url: "https://infopkb.bantenprov.go.id/", desc: "Info PKB Bapenda Banten", region: "Jawa" },
  { name: "Samsat DI Yogyakarta", url: "https://infonjkp.jogjaprov.go.id/", desc: "Info NJKP & PKB DIY", region: "Jawa" },
  { name: "Samsat Aceh", url: "https://esamsat.acehprov.go.id/", desc: "E-Samsat BPKA Aceh", region: "Sumatera" },
  { name: "Samsat Sumatera Utara", url: "https://bpprd.sumutprov.go.id/", desc: "BPPRD Provinsi Sumatera Utara", region: "Sumatera" },
  { name: "Samsat Sumatera Barat", url: "https://bapenda.sumbarprov.go.id/", desc: "Bapenda Provinsi Sumatera Barat", region: "Sumatera" },
  { name: "Samsat Riau", url: "https://bapenda.riau.go.id/", desc: "Bapenda Provinsi Riau", region: "Sumatera" },
  { name: "Samsat Kepulauan Riau", url: "https://bapenda.kepriprov.go.id/", desc: "Bapenda Provinsi Kepri", region: "Sumatera" },
  { name: "Samsat Sumatera Selatan", url: "https://bapenda.sumselprov.go.id/", desc: "e-Dempo Bapenda Sumsel", region: "Sumatera" },
  { name: "Samsat Lampung", url: "https://pkb.bapenda.lampungprov.go.id/", desc: "Info PKB Bapenda Lampung", region: "Sumatera" },
  { name: "Samsat Bali", url: "https://portal.bpdbali.id/infosamsat/", desc: "Samsat Bali Mobile", region: "Bali & Nusa Tenggara" },
  { name: "Samsat NTB", url: "https://esamsat.ntbprov.go.id/", desc: "E-Samsat Bappenda NTB", region: "Bali & Nusa Tenggara" },
  { name: "Samsat Kalimantan Barat", url: "https://bapenda.kalbarprov.go.id/", desc: "Bapenda Kalimantan Barat", region: "Kalimantan" },
  { name: "Samsat Kalimantan Timur", url: "http://simpator.kaltimprov.go.id/", desc: "Simpator Bapenda Kaltim", region: "Kalimantan" },
  { name: "Samsat Kalimantan Selatan", url: "https://bapenda.kalselprov.go.id/", desc: "Bapenda Kalimantan Selatan", region: "Kalimantan" },
  { name: "Samsat Sulawesi Selatan", url: "https://bapenda.sulselprov.go.id/", desc: "Bapenda Sulawesi Selatan", region: "Sulawesi" },
  { name: "Samsat Sulawesi Utara", url: "https://bapenda.sulutprov.go.id/", desc: "Bapenda Sulawesi Utara", region: "Sulawesi" },
  { name: "Samsat Papua", url: "https://bapenda.papua.go.id/", desc: "Bapenda Provinsi Papua", region: "Papua & Maluku" }
];

const PLATE_PREFIXES: { [key: string]: string } = {
  B: "DKI JAKARTA, TANGERANG, BEKASI, DEPOK",
  A: "BANTEN (SERANG, PANDEGLANG, LEBAK, CILEGON)",
  D: "JAWA BARAT (BANDUNG, CIMAHI)",
  F: "JAWA BARAT (BOGOR, SUKABUMI, CIANJUR)",
  E: "JAWA BARAT (CIREBON, INDRAMAYU, MAJALENGKA, KUNINGAN)",
  Z: "JAWA BARAT (SUMEDANG, GARUT, TASIKMALAYA, CIAMIS, BANJAR)",
  T: "JAWA BARAT (PURWAKARTA, KARAWANG, SUBANG)",
  H: "JAWA TENGAH (SEMARANG, SALATIGA, KENDAL, DEMAK)",
  K: "JAWA TENGAH (PATI, KUDUS, JEPARA, REMBANG, BLORA, GROBOGAN)",
  G: "JAWA TENGAH (PEKALONGAN, TEGAL, BREBES, BATANG, PEMALANG)",
  R: "JAWA TENGAH (BANYUMAS, CILACAP, PURBALINGGA, BANJARNEGARA)",
  AA: "JAWA TENGAH (MAGELANG, PURWOREJO, TEMANGGUNG, KEBUMEN, WONOSOBO)",
  AD: "JAWA TENGAH (SURAKARTA, SUKOHARJO, BOYOLALI, SRAGEN, WONOGIRI, KLATEN)",
  AB: "DI YOGYAKARTA",
  L: "JAWA TIMUR (SURABAYA)",
  W: "JAWA TIMUR (SIDOARJO, GRESIK)",
  N: "JAWA TIMUR (MALANG, PROBOLINGGO, PASURUAN, LUMAJANG, BATU)",
  P: "JAWA TIMUR (BONDOWOSO, SITUBONDO, JEMBER, BANYUWANGI)",
  AG: "JAWA TIMUR (KEDIRI, BLITAR, TULUNGAGUNG, NGANJUK, TRENGGALEK)",
  AE: "JAWA TIMUR (MADIUN, NGAWI, MAGETAN, PONOROGO, PACITAN)",
  S: "JAWA TIMUR (BOJONEGORO, TUBAN, LAMONGAN, JOMBANG, MOJOKERTO)",
  M: "JAWA TIMUR (MADURA)",
  DK: "BALI",
  DR: "NTB (LOMBOK, MATARAM)",
  EA: "NTB (SUMBAWA, BIMA, DOMPU)",
  DH: "NTT (KUPANG, ROTE NDAO)",
  EB: "NTT (ENDE, SIKKA, FLORES, ALOR)",
  ED: "NTT (SUMBA BARAT, SUMBA TIMUR)",
  KB: "KALIMANTAN BARAT (PONTIANAK)",
  DA: "KALIMANTAN SELATAN (BANJARMASIN)",
  KH: "KALIMANTAN TENGAH (PALANGKARAYA)",
  KT: "KALIMANTAN TIMUR (SAMARINDA, BALIKPAPAN)",
  KU: "KALIMANTAN UTARA (TANJUNG SELOR)",
  BL: "ACEH",
  BB: "SUMATERA UTARA (TAPANULI / PANTAI BARAT)",
  BK: "SUMATERA UTARA (MEDAN, DELI SERDANG, BINJAI)",
  BA: "SUMATERA BARAT",
  BM: "RIAU",
  BH: "JAMBI",
  BD: "BENGKULU",
  BP: "KEPULAUAN RIAU (BATAM, TANJUNGPINANG)",
  BG: "SUMATERA SELATAN (PALEMBANG)",
  BE: "LAMPUNG",
  BN: "BANGKA BELITUNG",
  DB: "SULAWESI UTARA (MANADO, BITUNG)",
  DL: "SULAWESI UTARA (SANGIHE, TALAUD)",
  DM: "GORONTALO",
  DN: "SULAWESI TENGAH (PALU)",
  DT: "SULAWESI TENGGARA (KENDARI)",
  DD: "SULAWESI SELATAN (MAKASSAR, GOWA)",
  DP: "SULAWESI SELATAN (PAREPARE, PALOPO)",
  DW: "SULAWESI SELATAN (BONE, SOPPENG, WAJO)",
  DC: "SULAWESI BARAT (MAMUJU)",
  DE: "MALUKU (AMBON)",
  DG: "MALUKU UTARA (TERNATE)",
  PA: "PAPUA",
  PB: "PAPUA BARAT",
  RI: "KENDARAAN DINAS PEJABAT REPUBLIK INDONESIA",
  CD: "CORPS DIPLOMATIC (KEDUTAAN BESAR)",
  CC: "CORPS CONSULAR (KONSULAT)"
};

// Sub-kode huruf pertama belakang untuk wilayah Polda Metro Jaya (Kode B)
const JABODETABEK_SUFFIX: { [key: string]: string } = {
  B: "Jakarta Barat",
  P: "Jakarta Pusat",
  S: "Jakarta Selatan",
  T: "Jakarta Timur",
  U: "Jakarta Utara",
  C: "Kota Tangerang",
  V: "Kota Tangerang (Ciledug / Samsat Serpong)",
  G: "Kabupaten Tangerang",
  W: "Kota Tangerang Selatan",
  N: "Kabupaten Tangerang / Tangsel",
  E: "Kota Depok",
  Z: "Kota Depok (Cinere)",
  K: "Kota Bekasi",
  F: "Kabupaten Bekasi"
};

interface ParsedPlate {
  prefix: string;
  number: string;
  suffix: string;
  region: string;
  subJurisdiction: string | null;
  vehicleClass: string;
}

function parsePlate(input: string): ParsedPlate | null {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9\s]/g, "");
  if (!cleaned) return null;

  const match = cleaned.match(/^([A-Z]{1,2})\s*(\d{1,5})\s*([A-Z]{0,3})$/);
  if (!match) {
    const prefixOnly = cleaned.split(/\s+/)[0];
    return {
      prefix: prefixOnly,
      number: "-",
      suffix: "-",
      region: PLATE_PREFIXES[prefixOnly] || "Wilayah tidak dikenali",
      subJurisdiction: null,
      vehicleClass: "Format nomor belum lengkap"
    };
  }

  const [, prefix, numStr, suffix] = match;
  const num = parseInt(numStr, 10);
  const region = PLATE_PREFIXES[prefix] || "Wilayah tidak dikenali";

  let subJurisdiction: string | null = null;
  if (prefix === "B" && suffix) {
    subJurisdiction = JABODETABEK_SUFFIX[suffix[0]] || null;
  }

  let vehicleClass = "Kendaraan Pribadi / Umum";
  if (prefix === "RI" || prefix === "CD" || prefix === "CC") {
    vehicleClass = "Kendaraan Dinas / Diplomatik Khusus";
  } else if (num >= 1 && num <= 2999) {
    vehicleClass = "Mobil Penumpang (Sedan / MPV / SUV)";
  } else if (num >= 3000 && num <= 6999) {
    vehicleClass = "Sepeda Motor (Roda 2 / Roda 3)";
  } else if (num >= 7000 && num <= 7999) {
    vehicleClass = "Bus / Angkutan Penumpang Besar";
  } else if (num >= 8000 && num <= 8999) {
    vehicleClass = "Kendaraan Barang / Pickup / Truk Ringan";
  } else if (num >= 9000 && num <= 9999) {
    vehicleClass = "Truk Berat / Kendaraan Khusus";
  }

  return { prefix, number: numStr, suffix: suffix || "-", region, subJurisdiction, vehicleClass };
}

const VehicleSearch: React.FC = () => {
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [parsed, setParsed] = useState<ParsedPlate | null>(null);
  const [samsatFilter, setSamsatFilter] = useState("");

  const handleAnalyze = (value: string) => {
    setPlate(value.toUpperCase());
    setParsed(parsePlate(value));
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim()) return;
    setLoading(true);
    setParsed(parsePlate(plate));
    setTimeout(() => setLoading(false), 350);
  };

  const filteredSamsat = useMemo(() => {
    if (!samsatFilter.trim()) return REGIONAL_SAMSAT;
    const q = samsatFilter.toLowerCase();
    return REGIONAL_SAMSAT.filter(
      (s) => s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)
    );
  }, [samsatFilter]);

  const getDorkQueries = (p: string) => [
    { label: "Google Public Mention", query: `"${p}" OR "${p.replace(/\s/g, "")}"` },
    { label: "Social Media Search", query: `"${p}" site:facebook.com OR site:instagram.com OR site:twitter.com OR site:tiktok.com` },
    { label: "Marketplace Check", query: `"${p}" site:olx.co.id OR site:facebook.com/marketplace OR site:mobil123.com` },
    { label: "News/Archive Check", query: `"${p}" site:detik.com OR site:kompas.com OR site:tribunnews.com` }
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.3em] text-white">
          Pelacakan Plat &amp; Yurisdiksi TNKB
        </h2>
        <p className="text-[11px] sm:text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          Dekode Wilayah, Sub-Samsat Jabodetabek, Klasifikasi Golongan &amp; Portal Samsat Nasional
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-3xl mx-auto flex flex-col sm:flex-row gap-0 group">
        <div className="relative flex-1">
          <input
            type="text"
            value={plate}
            onChange={(e) => handleAnalyze(e.target.value)}
            placeholder="CONTOH: B 1234 SJC..."
            className="tactical-input !pr-12 sm:border-r-0 uppercase"
          />
          <Car className="absolute right-4 top-1/2 -translate-y-1/2 size-5 text-cyber-red/20 group-focus-within:text-cyber-red/50 transition-colors" />
        </div>
        <button type="submit" disabled={loading || !plate.trim()} className="tactical-btn sm:w-48 whitespace-nowrap cursor-pointer">
          {loading ? <Loader2 className="animate-spin size-5" /> : <Search className="size-5" />}
          IDENTIFIKASI
        </button>
      </form>

      {parsed && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="tactical-card p-5 border-l-4 border-l-cyber-red space-y-1.5">
            <div className="text-[11px] text-cyber-red font-mono uppercase tracking-[0.2em]">Wilayah_Polda / Provinsi</div>
            <div className="text-white font-bold uppercase text-sm">{parsed.region}</div>
            <div className="text-[11px] font-mono text-gray-400">Kode Prefix: {parsed.prefix}</div>
          </div>

          <div className="tactical-card p-5 space-y-1.5">
            <div className="text-[11px] text-cyber-red font-mono uppercase tracking-[0.2em]">Sub-Yurisdiksi / Seri</div>
            <div className="text-white font-bold uppercase text-sm">
              {parsed.subJurisdiction || (parsed.suffix !== "-" ? `Seri ${parsed.suffix}` : "Menunggu Seri Huruf")}
            </div>
            <div className="text-[11px] font-mono text-gray-400 tabular-nums">
              Nomor: {parsed.number} • Seri: {parsed.suffix}
            </div>
          </div>

          <div className="tactical-card p-5 space-y-1.5">
            <div className="text-[11px] text-cyber-red font-mono uppercase tracking-[0.2em]">Estimasi_Golongan</div>
            <div className="text-white font-bold uppercase text-sm">{parsed.vehicleClass}</div>
            <div className="text-[11px] font-mono text-gray-400">Standar Penomoran Korlantas</div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
        <div className="space-y-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-sans font-bold text-cyber-red flex items-center gap-2 uppercase tracking-widest leading-none">
              <ShieldAlert className="size-5" /> Digital_Footprint
            </h3>
            <p className="text-[11px] text-gray-400 uppercase font-mono tracking-wider">
              Mencari jejak plat di ruang publik (Berita, Marketplace, Sosmed)
            </p>
          </div>
          <div className="space-y-2.5">
            {plate.trim() ? (
              getDorkQueries(plate.trim()).map((q, i) => (
                <div key={i} className="tactical-card p-4 flex flex-col gap-3 group hover:border-cyber-red/50 transition-all">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-[11px] font-mono text-gray-300 uppercase">{q.label}</span>
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(q.query)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 border border-cyber-red/40 bg-cyber-red/10 text-cyber-red hover:bg-cyber-red hover:text-black flex items-center gap-1.5 text-[11px] font-mono font-bold transition-colors"
                    >
                      <ExternalLink className="size-3.5" /> EKSEKUSI
                    </a>
                  </div>
                  <code className="text-xs font-mono text-gray-200 break-all bg-black/50 p-2.5 border border-cyber-border/50">
                    {q.query}
                  </code>
                </div>
              ))
            ) : (
              <div className="text-center py-12 border border-dashed border-cyber-border/60">
                <p className="text-gray-400 font-mono text-xs uppercase tracking-widest">
                  MASUKKAN_NOMOR_PLAT_UNTUK_GENERASI_OTOMATIS
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-lg font-sans font-bold text-cyber-red flex items-center gap-2 uppercase tracking-widest tabular-nums">
              <LinkIcon className="size-5" /> Portal_Samsat ({filteredSamsat.length})
            </h3>
            <div className="relative sm:w-52">
              <Filter className="size-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={samsatFilter}
                onChange={(e) => setSamsatFilter(e.target.value)}
                placeholder="Cari provinsi..."
                className="w-full min-h-[38px] bg-black border border-cyber-border pl-9 pr-3 py-2 text-xs font-mono text-white focus:border-cyber-red focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 max-h-[450px] overflow-y-auto pr-1">
            {filteredSamsat.map((s, i) => (
              <a
                key={i}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tactical-card p-4 flex justify-between items-center hover:bg-cyber-red/5 hover:border-cyber-red transition-all group"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">{s.name}</span>
                  <span className="text-[11px] text-gray-400 uppercase">
                    {s.desc} • {s.region}
                  </span>
                </div>
                <ExternalLink className="size-4 text-cyber-red group-hover:scale-110 transition-transform shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleSearch;
