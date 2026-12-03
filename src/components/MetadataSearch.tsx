import React, { useState, useCallback, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import CryptoJS from "crypto-js";
import {
  Image as ImageIcon,
  FileSearch,
  Info,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Download,
  Eraser,
  Hash,
  Camera,
  CheckCircle2
} from "lucide-react";
import { motion } from "motion/react";
import exifr from "exifr";
import { downloadExportFile } from "../services/osintService";

interface FileForensicInfo {
  name: string;
  sizeBytes: number;
  sizeLabel: string;
  type: string;
  lastModified: string;
  sha256: string;
  width?: number;
  height?: number;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function readFileOnce(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    try {
      return await file.arrayBuffer();
    } catch {
      // Fallback to FileReader below
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("Gagal membaca isi file sebagai buffer biner."));
      }
    };
    reader.onerror = () => {
      reject(reader.error || new Error("File tidak dapat dibaca oleh browser."));
    };
    reader.readAsArrayBuffer(file);
  });
}

async function computeSha256HexFromBuffer(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  const wordArray = CryptoJS.lib.WordArray.create(new Uint8Array(buffer) as unknown as number[]);
  return CryptoJS.SHA256(wordArray).toString();
}

function getImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export default function MetadataSearch() {
  const [metadata, setMetadata] = useState<Record<string, any> | null>(null);
  const [fileInfo, setFileInfo] = useState<FileForensicInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripping, setStripping] = useState(false);
  const [stripSuccess, setStripSuccess] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setMetadata(null);
    setFileInfo(null);
    setStripSuccess(null);

    try {
      const buffer = await readFileOnce(file);
      const memoryBytes = new Uint8Array(buffer);
      const memoryBlob = new Blob([memoryBytes], { type: file.type || "image/jpeg" });
      const objectUrl = URL.createObjectURL(memoryBlob);
      setPreview(objectUrl);

      const [sha256, dims, parsed] = await Promise.all([
        computeSha256HexFromBuffer(buffer),
        getImageDimensions(objectUrl),
        exifr
          .parse(memoryBytes, {
            tiff: true,
            xmp: true,
            icc: true,
            iptc: true,
            jfif: true,
            ihdr: true
          })
          .catch(() => null)
      ]);

      setFileInfo({
        name: file.name,
        sizeBytes: file.size,
        sizeLabel: formatFileSize(file.size),
        type: file.type || "image/unknown",
        lastModified: new Date(file.lastModified).toLocaleString("id-ID"),
        sha256,
        width: dims?.width,
        height: dims?.height
      });

      if (!parsed || Object.keys(parsed).length === 0) {
        setMetadata({ _empty: "ZERO_METADATA_DETECTED: FILE_CLEANSED" });
      } else {
        setMetadata(parsed);
      }
    } catch {
      setError(
        "File tidak dapat dibaca oleh browser (izin akses file terputus atau file berasal dari folder cloud/terproteksi). Coba pilih ulang file langsung dari penyimpanan lokal."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    multiple: false,
    useFsAccessApi: false,
    onDragEnter: undefined,
    onDragOver: undefined,
    onDragLeave: undefined
  });

  const handleExportMetadata = () => {
    if (!fileInfo || !metadata) return;
    downloadExportFile(
      `forensic_${fileInfo.name.replace(/\.[^.]+$/, "")}.json`,
      JSON.stringify({ fileInfo, metadata }, null, 2),
      "application/json"
    );
  };

  const handleStripExif = async () => {
    if (!preview || !fileInfo) return;
    setStripping(true);
    setStripSuccess(null);

    try {
      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Gagal memuat gambar ke kanvas."));
        img.src = preview;
      });

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context tidak tersedia.");

      ctx.drawImage(img, 0, 0);

      const isPng = fileInfo.type === "image/png" || fileInfo.name.toLowerCase().endsWith(".png");
      const outputMime = isPng ? "image/png" : "image/jpeg";
      const ext = isPng ? "png" : "jpg";
      const baseName = fileInfo.name.replace(/\.[^.]+$/, "");

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputMime, 0.95)
      );
      if (!blob) throw new Error("Gagal membuat gambar bersih.");

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `clean_${baseName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStripSuccess(`clean_${baseName}.${ext} (${formatFileSize(blob.size)})`);
    } catch {
      setError("Gagal memproses gambar bersih pada kanvas.");
    } finally {
      setStripping(false);
    }
  };

  const metadataEntries = metadata && !metadata._empty ? Object.entries(metadata) : [];

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 className="text-2xl sm:text-4xl font-sans uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
          Forensik Digital
        </h2>
        <p className="text-xs text-gray-400 mt-2 font-mono uppercase tracking-widest">
          EXIF/GPS Extraction, SHA-256 Hashing &amp; Metadata Sanitizer
        </p>
      </div>

      <div
        {...getRootProps()}
        className={`max-w-3xl mx-auto h-52 border border-cyber-border flex flex-col items-center justify-center transition-all cursor-pointer px-4 text-center ${
          isDragActive ? "bg-cyber-red/10 border-cyber-red" : "hover:bg-cyber-red/5 hover:border-cyber-red/40"
        }`}
      >
        <input {...getInputProps()} />
        <ImageIcon className={`size-12 mb-4 transition-all duration-300 ${isDragActive ? "text-cyber-red scale-110" : "text-neutral-400"}`} />
        <p className="font-mono text-xs text-gray-300 uppercase tracking-[0.2em]">
          {isDragActive ? "LEPASKAN_UNTUK_ANALISIS_" : "UNGGAH_FILE_GAMBAR_UNTUK_PROBE_EXIF_"}
        </p>
      </div>

      {loading && (
        <div className="flex justify-center py-12">
          <Loader2 className="animate-spin size-10 text-cyber-red" />
        </div>
      )}

      {error && (
        <div className="max-w-3xl mx-auto p-4 bg-cyber-red/10 border border-cyber-red text-cyber-red font-mono text-xs uppercase flex items-center gap-3">
          <ShieldAlert className="size-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {fileInfo && metadata && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6 max-w-6xl mx-auto"
        >
          {/* File Integrity & Action Bar */}
          <div className="tactical-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Hash className="size-5 text-cyber-red shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white uppercase font-mono">{fileInfo.name}</div>
                  <div className="text-[11px] text-gray-400 font-mono tabular-nums">
                    {fileInfo.sizeLabel} • {fileInfo.type}
                    {fileInfo.width && fileInfo.height ? ` • ${fileInfo.width}×${fileInfo.height} px` : ""}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleStripExif}
                  disabled={stripping}
                  className="min-h-[40px] px-4 py-2 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500 hover:text-black text-emerald-400 font-mono text-[11px] uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {stripping ? <Loader2 className="size-3.5 animate-spin" /> : <Eraser className="size-3.5" />}
                  HAPUS_EXIF &amp; UNDUH_BERSIH
                </button>
                <button
                  type="button"
                  onClick={handleExportMetadata}
                  className="min-h-[40px] px-4 py-2 bg-cyber-red/10 border border-cyber-red/40 hover:bg-cyber-red hover:text-black text-cyber-red font-mono text-[11px] uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="size-3.5" /> EXPORT_JSON
                </button>
              </div>
            </div>

            <div className="bg-black/40 border border-cyber-border/60 p-3 font-mono text-xs">
              <span className="text-gray-400 uppercase mr-2">SHA-256:</span>
              <span className="text-emerald-400 break-all select-all">{fileInfo.sha256}</span>
            </div>

            {stripSuccess && (
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 p-3">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>GAMBAR TANPA METADATA EXIF/GPS BERHASIL DIUNDUH: {stripSuccess}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="tactical-card space-y-5">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <FileSearch className="size-5 text-cyber-red" /> PREVIEW_GAMBAR
                </h3>
                {preview && (
                  <div className="aspect-video bg-black/40 border border-cyber-border overflow-hidden">
                    <img
                      src={preview}
                      alt="Preview"
                      className="w-full h-full object-contain grayscale hover:grayscale-0 transition-all duration-500"
                    />
                  </div>
                )}

                {(metadata.Make || metadata.Model || metadata.DateTimeOriginal || metadata.Software) && (
                  <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                    {metadata.Make && (
                      <div className="bg-black/30 p-3 border border-cyber-border/50">
                        <div className="text-[11px] text-gray-400 uppercase flex items-center gap-1">
                          <Camera className="size-3.5 text-cyber-red" /> Perangkat
                        </div>
                        <div className="text-white mt-1">
                          {String(metadata.Make)} {metadata.Model ? String(metadata.Model) : ""}
                        </div>
                      </div>
                    )}
                    {metadata.DateTimeOriginal && (
                      <div className="bg-black/30 p-3 border border-cyber-border/50">
                        <div className="text-[11px] text-gray-400 uppercase">Waktu_Pengambilan</div>
                        <div className="text-white mt-1 tabular-nums">{String(metadata.DateTimeOriginal)}</div>
                      </div>
                    )}
                    {metadata.Software && (
                      <div className="bg-black/30 p-3 border border-cyber-border/50 col-span-2">
                        <div className="text-[11px] text-gray-400 uppercase">Software / OS</div>
                        <div className="text-white mt-1 break-all">{String(metadata.Software)}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {typeof metadata.latitude === "number" && typeof metadata.longitude === "number" && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="tactical-card border-cyber-red/40 bg-cyber-red/5 space-y-5"
                >
                  <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                    <ShieldCheck className="size-5 text-cyber-red" /> DATA_GPS_TERDETEKSI
                  </h3>
                  <div className="p-5 bg-black/60 border border-cyber-border space-y-4 text-center">
                    <p className="font-mono text-lg text-white tabular-nums">
                      {metadata.latitude.toFixed(6)}, {metadata.longitude.toFixed(6)}
                    </p>
                    <a
                      href={`https://www.google.com/maps?q=${metadata.latitude},${metadata.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tactical-btn w-full"
                    >
                      TAUTAN_KOORDINAT_SATELIT
                    </a>
                  </div>
                </motion.div>
              )}
            </div>

            <div className="tactical-card space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-3 text-white font-sans text-xl uppercase tracking-widest">
                  <Info className="size-5 text-cyber-red" /> LOG_EKSTRAKSI
                </h3>
                <span className="font-mono text-xs text-gray-400 tabular-nums">{metadataEntries.length} TAG</span>
              </div>
              <div className="max-h-[550px] overflow-y-auto pr-2 space-y-2.5 font-mono text-xs">
                {metadataEntries.length > 0 ? (
                  metadataEntries.map(([key, value]) => (
                    <div key={key} className="flex flex-col border-b border-cyber-border bg-black/20 p-3">
                      <span className="text-cyber-red/80 uppercase text-[11px] mb-1">{key}</span>
                      <span className="text-white break-all">
                        {typeof value === "object" ? JSON.stringify(value, null, 2) : String(value)}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-48 border border-emerald-500/20 bg-emerald-500/5 p-6 space-y-4">
                    <ShieldCheck className="size-10 text-emerald-400 opacity-70" />
                    <span className="text-emerald-400 font-bold uppercase tracking-widest text-center">
                      {metadata._empty || "ZERO_METADATA_DETECTED: FILE_CLEANSED"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
