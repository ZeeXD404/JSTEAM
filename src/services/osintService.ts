import axios from "axios";
import { Capacitor } from "@capacitor/core";
import {
  UsernameScanResult,
  IPInfo,
  DNSRecord,
  WhoisResult,
  DomainIntelResult,
  EmailIntelResult,
  SocialIntelResult,
  DomainReconResult,
  NikRegionResult,
  UrlInspectResult,
  CryptoWalletResult,
  PwnedRangeResult
} from "../types";

const PRODUCTION_API_URL = import.meta.env.VITE_API_URL || "https://jsteam-production-8f09.up.railway.app";

export const getApiBaseUrl = () => {
  if (Capacitor.isNativePlatform()) {
    return PRODUCTION_API_URL;
  }
  return "";
};

export const scanUsername = async (username: string): Promise<UsernameScanResult[]> => {
  const response = await axios.post(`${getApiBaseUrl()}/api/osint/username`, { username });
  return response.data;
};

export const getIPInfo = async (ip: string): Promise<IPInfo> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/ip/${encodeURIComponent(ip.trim())}`);
  return response.data;
};

export const getDNSRecords = async (domain: string): Promise<DNSRecord[]> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/dns/${encodeURIComponent(domain.trim())}`);
  return response.data;
};

export const getWhoisInfo = async (domain: string): Promise<WhoisResult> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/whois/${encodeURIComponent(domain.trim())}`);
  return response.data;
};

export const getDomainIntel = async (domain: string): Promise<DomainIntelResult> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/domain-intel/${encodeURIComponent(domain.trim())}`);
  return response.data;
};

export const getEmailIntel = async (email: string): Promise<EmailIntelResult> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/email/${encodeURIComponent(email.trim())}`);
  return response.data;
};

export const getSocialIntel = async (username: string): Promise<SocialIntelResult> => {
  const response = await axios.post(`${getApiBaseUrl()}/api/osint/social`, { username });
  return response.data;
};

export const runDomainRecon = async (domain: string): Promise<DomainReconResult> => {
  const response = await axios.post(`${getApiBaseUrl()}/api/osint/recon`, { domain });
  return response.data;
};

export const getNikRegion = async (prov: string, city: string, dist: string): Promise<NikRegionResult> => {
  const response = await axios.get(
    `${getApiBaseUrl()}/api/osint/nik-region/${encodeURIComponent(prov)}/${encodeURIComponent(city)}/${encodeURIComponent(dist)}`
  );
  return response.data;
};

export const inspectUrl = async (url: string): Promise<UrlInspectResult> => {
  const response = await axios.post(`${getApiBaseUrl()}/api/osint/url-inspect`, { url });
  return response.data;
};

export const traceCryptoWallet = async (address: string, chain: string = "auto"): Promise<CryptoWalletResult> => {
  const response = await axios.post(`${getApiBaseUrl()}/api/osint/crypto`, { address, chain });
  return response.data;
};

export const fetchPwnedRange = async (prefix5: string): Promise<PwnedRangeResult> => {
  const response = await axios.get(`${getApiBaseUrl()}/api/osint/pwned-range/${encodeURIComponent(prefix5)}`);
  return response.data;
};

export function downloadExportFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
