import React, { useState } from "react";
import {
  Shield,
  Target,
  Cpu,
  AlertTriangle,
  Lock,
  Layers,
  Compass,
  Code2,
  CheckCircle2
} from "lucide-react";
import { motion } from "motion/react";

interface ChallengeItem {
  id: string;
  category: "Arsitektur" | "Intelijen" | "Forensik" | "Mobile";
  title: string;
  problem: string;
  resolution: string;
}

const CHALLENGES: ChallengeItem[] = [
  {
    id: "standalone-apk",
    category: "Arsitektur",
    title: "Eksekusi Mandiri 100% di APK Tanpa Server Perantara",
    problem:
      "WebView Android memblokir permintaan lintas domain (CORS) ke berbagai sumber OSINT publik, sementara ketergantungan pada server backend eksternal berisiko mengalami downtime atau pemblokiran.",
    resolution:
      "Mengintegrasikan layer HTTP native di tingkat aplikasi melalui CapacitorHttp serta DNS-over-HTTPS sehingga seluruh modul intelijen berjalan langsung dari perangkat Android secara independen."
  },
  {
    id: "login-wall",
    category: "Intelijen",
    title: "Pembatasan Platform, Login Wall & False Positive",
    problem:
      "Banyak platform sosial modern mengalihkan permintaan otomatis ke halaman login atau mengembalikan kode status HTTP 200 meskipun akun tidak ditemukan, serta gagal menangani input nama lengkap berspasi.",
    resolution:
      "Membangun mesin normalisasi varian handle otomatis, validasi metadata OpenGraph/JSON respons, serta penandaan status jujur (Login Wall) lengkap dengan tautan pivot pencarian indeks."
  },
  {
    id: "region-mismatch",
    category: "Intelijen",
    title: "Inkonsistensi Kode Wilayah Kemendagri vs BPS",
    problem:
      "Pada analisis struktur NIK, terdapat perbedaan panjang dan format kode kecamatan antara referensi 6-digit dan struktur 7-digit dari sumber publik yang menyebabkan hasil resolusi hanya berupa angka mentah.",
    resolution:
      "Menerapkan resolusi berjenjang lintas penyedia data wilayah resmi dengan pencocokan prefiks dan fallback otomatis agar provinsi, kabupaten/kota, hingga kecamatan terpetakan akurat."
  },
  {
    id: "client-forensics",
    category: "Forensik",
    title: "Izin Berkas & Pemrosesan Forensik Lokal Tanpa Unggah",
    problem:
      "Akses langsung terhadap File handle di WebView maupun iframe sering memicu NotReadableError saat melakukan pembacaan paralel antara pratinjau visual, ekstraksi EXIF, dan kalkulasi hash.",
    resolution:
      "Mengisolasi pembacaan berkas menjadi satu kali salinan ArrayBuffer di memori lokal sebelum menjalankan parsing metadata, hashing kriptografis, dan sanitasi gambar secara offline."
  },
  {
    id: "mobile-concurrency",
    category: "Mobile",
    title: "Efisiensi Konkurensi & Stabilitas Perangkat Android",
    problem:
      "Menjalankan puluhan pengecekan platform, trace jaringan, dan dekoding data secara bersamaan pada perangkat mobile berisiko memicu timeout massal maupun lonjakan konsumsi memori.",
    resolution:
      "Menerapkan batas timeout ketat per probe, pengelompokan antrean permintaan paralel yang terukur, dan pemeliharaan state tab agar perpindahan modul tetap responsif."
  }
];

const OBJECTIVES = [
  {
    icon: Target,
    title: "Akselerasi Triase Awal Tim Siber",
    description:
      "Menyatukan modul penelusuran identitas, jaringan, domain, indikator kebocoran, hingga analisis forensik dasar ke dalam satu perangkat kerja taktis yang siap pakai di lapangan."
  },
  {
    icon: Shield,
    title: "Privasi Operasional & Minim Jejak",
    description:
      "Pemrosesan bukti sensitif seperti metadata file, kalkulasi hash, dan pengecekan k-Anonymity kata sandi dijalankan langsung di sisi klien tanpa menyimpan log target di server luar."
  },
  {
    icon: Layers,
    title: "Standarisasi Metodologi OSINT",
    description:
      "Membantu peneliti keamanan, analis SOC, dan tim respons insiden menjaga konsistensi validasi indikator dari berbagai sumber terbuka dengan format ekspor laporan terstruktur."
  }
];

export default function Developer() {
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");

  const categories = ["Semua", "Arsitektur", "Intelijen", "Forensik", "Mobile"];

  const filteredChallenges =
    selectedCategory === "Semua"
      ? CHALLENGES
      : CHALLENGES.filter((item) => item.category === selectedCategory);

  return (
    <div className="max-w-5xl mx-auto space-y-12 py-6 px-4 md:px-6">
      {/* Hero Profile */}
      <section className="tactical-card space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-cyber-border pb-6">
          <div className="flex items-center gap-5">
            <div className="size-16 sm:size-20 shrink-0 border border-cyber-red/50 bg-black overflow-hidden rounded-sm">
              <img
                src="/assets/aistudio/avatars-000157159107-80sner-t240x240_0e852c7e.jpg"
                alt="WhyLaugh404"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-xs text-cyber-red uppercase tracking-widest">
                Profil Pengembang Aplikasi
              </p>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white uppercase">
                WhyLaugh<span className="text-cyber-red">404</span>
              </h1>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-gray-400 pt-1">
                <span>Arsitek Perangkat Lunak</span>
                <span aria-hidden="true">·</span>
                <span>Pengembang Sistem OSINT &amp; Forensik Mobile</span>
              </div>
            </div>
          </div>

          <div className="font-mono text-xs text-gray-400 bg-black/70 border border-cyber-border px-4 py-3 space-y-1 shrink-0">
            <div className="text-white font-semibold">JST-OSINT V.1</div>
            <div>Arsitektur Standalone Web &amp; Android</div>
          </div>
        </div>

        <p className="font-mono text-sm md:text-[15px] text-gray-300 leading-relaxed">
          Aplikasi ini dirancang dan dikembangkan oleh <span className="text-white font-bold">WhyLaugh404</span> sebagai instrumen kerja portabel bagi praktisi keamanan siber, analis OSINT, dan tim respons insiden. Fokus utama pengembangan adalah menghadirkan perangkat pengumpulan serta verifikasi informasi terbuka yang akurat, transparan terhadap keterbatasan sumber data, dan dapat dioperasikan langsung dari perangkat Android tanpa ketergantungan pada infrastruktur backend pihak ketiga.
        </p>
      </section>

      {/* Tujuan Pengembangan */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-cyber-border pb-3">
          <Compass className="size-5 text-cyber-red shrink-0" />
          <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight uppercase">
            Tujuan Pembuatan Aplikasi
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {OBJECTIVES.map((obj, idx) => (
            <motion.div
              key={obj.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="tactical-card p-6 space-y-4"
            >
              <obj.icon className="size-6 text-cyber-red" />
              <h3 className="text-base font-bold text-white uppercase tracking-wide">
                {obj.title}
              </h3>
              <p className="font-mono text-xs md:text-[13px] text-gray-400 leading-relaxed">
                {obj.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Prinsip Rekayasa & OPSEC */}
      <section className="tactical-card p-6 md:p-8 space-y-5">
        <div className="flex items-center gap-3 border-b border-cyber-border pb-4">
          <Lock className="size-5 text-cyber-red shrink-0" />
          <h2 className="text-xl font-bold text-white tracking-tight uppercase">
            Standar Rekayasa &amp; Disiplin OPSEC
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs md:text-sm text-gray-300 leading-relaxed">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <CheckCircle2 className="size-4 text-cyber-red shrink-0" />
              <span>Integritas Hasil Tanpa Fabrikasi</span>
            </div>
            <p className="text-gray-400">
              Setiap modul dirancang untuk menampilkan status apa adanya sesuai respons sumber asli. Jika target diblokir oleh mekanisme autentikasi atau limitasi penyedia layanan, sistem memberi label kondisi sebenarnya alih-alih menghasilkan data tiruan.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <Code2 className="size-4 text-cyber-red shrink-0" />
              <span>Kebersihan Identitas &amp; Sesi Lokal</span>
            </div>
            <p className="text-gray-400">
              Tidak ada penyimpanan permanen riwayat investigasi di server luar. Penyimpanan sesi dibersihkan saat aplikasi ditutup, dan proses analisis berkas maupun kriptografi dijalankan sepenuhnya di memori perangkat pengguna.
            </p>
          </div>
        </div>
      </section>

      {/* Kesulitan & Tantangan Teknis */}
      <section className="space-y-6 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-cyber-border pb-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="size-5 text-cyber-red shrink-0" />
            <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight uppercase">
              Kesulitan &amp; Tantangan Pengembangan
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-cyber-red text-black border-cyber-red font-bold"
                    : "bg-black/60 text-gray-300 border-cyber-border hover:text-white hover:border-gray-500"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredChallenges.map((item, idx) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="bg-cyber-card/80 border border-cyber-border p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-cyber-border/70 pb-3">
                <h3 className="text-base md:text-lg font-bold text-white tracking-tight">
                  {String(idx + 1).padStart(2, "0")}. {item.title}
                </h3>
                <span className="font-mono text-xs text-cyber-red whitespace-nowrap shrink-0">
                  {item.category}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 font-mono text-xs md:text-[13px] leading-relaxed">
                <div className="space-y-1.5">
                  <div className="text-gray-400 uppercase tracking-wider text-[11px]">
                    Kendala Teknis
                  </div>
                  <p className="text-gray-300">{item.problem}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-cyber-red uppercase tracking-wider text-[11px]">
                    Pendekatan Solusi
                  </div>
                  <p className="text-gray-200">{item.resolution}</p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Penutup */}
      <footer className="text-center pt-6 pb-4 border-t border-cyber-border space-y-2 font-mono">
        <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
          <Cpu className="size-4 text-cyber-red" />
          <span>Dikembangkan oleh WhyLaugh404 untuk operasional riset &amp; pertahanan siber JakartaSecTeam</span>
        </div>
      </footer>
    </div>
  );
}
