import { CapacitorHttp, HttpOptions, HttpResponse } from "@capacitor/core";
import CryptoJS from "crypto-js";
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
  PwnedRangeResult,
  BurnerDomain,
  BurnerProvider,
  BurnerMailboxSession,
  BurnerMessageSummary,
  BurnerMessageDetail
} from "../types";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function getHeader(headers: Record<string, string> | undefined, target: string): string | null {
  if (!headers) return null;
  const lower = target.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return typeof v === "string" ? v : String(v);
    }
  }
  return null;
}

function asJson<T = any>(data: any): T | null {
  if (data === null || data === undefined) return null;
  if (typeof data === "object") return data as T;
  if (typeof data === "string") {
    try {
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  }
  return null;
}

function asText(data: any): string {
  if (typeof data === "string") return data;
  if (data === null || data === undefined) return "";
  try {
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

async function nativeRequest(options: HttpOptions): Promise<HttpResponse> {
  return CapacitorHttp.request({
    connectTimeout: 6500,
    readTimeout: 8500,
    ...options
  });
}

function sanitizeHttpUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function sanitizeDomain(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .split("?")[0]
    .split(":")[0]
    .toLowerCase();
}

function isIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d+$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

function isIpLiteral(host: string): boolean {
  return isIpv4(host) || host.includes(":");
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (isIpv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) {
    return true;
  }
  if (lower.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(lower.replace("::ffff:", ""));
  }
  return lower.includes(":");
}

interface DohAnswer {
  name: string;
  type: number;
  TTL: number;
  data: string;
}

async function dohQuery(name: string, type: string): Promise<DohAnswer[]> {
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`,
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`
  ];

  for (const url of endpoints) {
    try {
      const res = await nativeRequest({
        url,
        method: "GET",
        headers: { Accept: "application/dns-json" }
      });
      if (res.status === 200) {
        const json = asJson<{ Answer?: DohAnswer[] }>(res.data);
        if (json && Array.isArray(json.Answer)) {
          return json.Answer;
        }
        return [];
      }
    } catch {
      continue;
    }
  }
  return [];
}

async function resolvePublicDomainDoh(domain: string): Promise<string | null> {
  const answers = await dohQuery(domain, "A");
  const ips = answers.filter((a) => a.type === 1 && isIpv4(a.data)).map((a) => a.data);
  if (ips.length === 0) return null;
  for (const ip of ips) {
    if (isPrivateOrReservedIp(ip)) return null;
  }
  return ips[0];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

function extractMeta(content: string, prop: string): string | undefined {
  const regex1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i");
  const regex2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, "i");
  const match = content.match(regex1) || content.match(regex2);
  return match?.[1] ? decodeHtmlEntities(match[1]).slice(0, 220) : undefined;
}

function extractTitle(content: string): string | undefined {
  const ogTitle = extractMeta(content, "og:title");
  if (ogTitle) return ogTitle;
  const match = content.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1] ? decodeHtmlEntities(match[1]).slice(0, 120) : undefined;
}

// ==================== 1. USERNAME SCAN ====================

interface HandlePlan {
  hasSpaces: boolean;
  fullName: string;
  generalHandles: string[];
  noDotHandles: string[];
  subdomainHandles: string[];
}

function buildHandlePlan(rawInput: string): HandlePlan {
  const normalized = rawInput.trim().replace(/\s+/g, " ");
  const hasSpaces = /\s/.test(normalized);

  if (!hasSpaces) {
    const clean = normalized.replace(/^@+/, "");
    const safeSub = clean.toLowerCase().replace(/[^a-z0-9-]/g, "");
    return {
      hasSpaces: false,
      fullName: clean,
      generalHandles: [clean],
      noDotHandles: [clean],
      subdomainHandles: safeSub ? [safeSub] : []
    };
  }

  const tokens = normalized
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);

  if (tokens.length === 0) {
    return { hasSpaces: true, fullName: normalized, generalHandles: [], noDotHandles: [], subdomainHandles: [] };
  }

  const dedupe = (list: string[]) => Array.from(new Set(list.filter(Boolean)));
  return {
    hasSpaces: true,
    fullName: normalized,
    generalHandles: dedupe([tokens.join(""), tokens.join("."), tokens.join("_"), tokens.join("-")]),
    noDotHandles: dedupe([tokens.join(""), tokens.join("_"), tokens.join("-")]),
    subdomainHandles: dedupe([tokens.join(""), tokens.join("-")])
  };
}

async function nativeProbeInstagram(handle: string): Promise<UsernameScanResult> {
  const start = Date.now();
  const encoded = encodeURIComponent(handle);
  const profileUrl = `https://www.instagram.com/${encoded}/`;

  try {
    const apiRes = await nativeRequest({
      url: `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encoded}`,
      method: "GET",
      headers: {
        "User-Agent": BROWSER_UA,
        "X-IG-App-ID": "936619743392459",
        "X-Requested-With": "XMLHttpRequest",
        Referer: "https://www.instagram.com/",
        Accept: "application/json"
      }
    });
    const json = asJson<any>(apiRes.data);
    const user = json?.data?.user;
    if (apiRes.status === 200 && user?.username) {
      return {
        name: "Instagram",
        url: `https://www.instagram.com/${encodeURIComponent(user.username)}/`,
        exists: true,
        matchedHandle: user.username,
        category: "Social",
        status: 200,
        latencyMs: Date.now() - start,
        title: user.full_name ? `${user.full_name} (@${user.username})` : `@${user.username}`,
        bio: typeof user.biography === "string" && user.biography ? user.biography.slice(0, 200) : undefined,
        avatar: sanitizeHttpUrl(user.profile_pic_url_hd || user.profile_pic_url)
      };
    }
    if (apiRes.status === 404) {
      return { name: "Instagram", url: profileUrl, exists: false, category: "Social", status: 404, latencyMs: Date.now() - start };
    }
  } catch {
    // fallback below
  }

  try {
    const res = await nativeRequest({
      url: profileUrl,
      method: "GET",
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });
    const content = asText(res.data);
    const lower = content.toLowerCase();
    const ogTitle = extractMeta(content, "og:title") || extractTitle(content);
    const ogDesc = extractMeta(content, "og:description") || extractMeta(content, "description");
    const ogImg = sanitizeHttpUrl(extractMeta(content, "og:image"));

    const hasProfileMarkers =
      Boolean(ogTitle && ogTitle.toLowerCase().includes(`(@${handle.toLowerCase()})`)) ||
      Boolean(ogDesc && /followers|pengikut|posts|kiriman/i.test(ogDesc));

    if (res.status === 200 && hasProfileMarkers && !lower.includes("page not found")) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: true,
        matchedHandle: handle,
        category: "Social",
        status: res.status,
        latencyMs: Date.now() - start,
        title: ogTitle,
        bio: ogDesc,
        avatar: ogImg
      };
    }

    if (res.status === 404 || lower.includes("page not found") || lower.includes("halaman ini tidak tersedia")) {
      return { name: "Instagram", url: profileUrl, exists: false, category: "Social", status: 404, latencyMs: Date.now() - start };
    }

    if (res.url?.toLowerCase().includes("accounts/login") || res.status === 401 || res.status === 403 || res.status === 429 || lower.includes("login • instagram")) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        blocked: true,
        matchedHandle: handle,
        note: "Dibatasi login wall Instagram — verifikasi manual atau via Google",
        category: "Social",
        status: res.status,
        latencyMs: Date.now() - start
      };
    }
  } catch {
    // fall through
  }

  return {
    name: "Instagram",
    url: profileUrl,
    exists: false,
    blocked: true,
    matchedHandle: handle,
    note: "Koneksi Instagram dibatasi/timeout — cek langsung atau via Google",
    category: "Social",
    latencyMs: Date.now() - start
  };
}

async function nativeProbeGitHub(plan: HandlePlan): Promise<UsernameScanResult> {
  const start = Date.now();
  for (const handle of plan.noDotHandles.slice(0, 3)) {
    try {
      const res = await nativeRequest({
        url: `https://api.github.com/users/${encodeURIComponent(handle)}`,
        method: "GET",
        headers: { "User-Agent": "JST-OSINT-APK", Accept: "application/vnd.github+json" }
      });
      const json = asJson<any>(res.data);
      if (res.status === 200 && json?.login) {
        return {
          name: "GitHub",
          url: sanitizeHttpUrl(json.html_url) || `https://github.com/${encodeURIComponent(json.login)}`,
          exists: true,
          matchedHandle: json.login,
          category: "Developer",
          status: 200,
          latencyMs: Date.now() - start,
          title: json.name ? `${json.name} (@${json.login})` : json.login,
          bio: json.bio || `${json.public_repos ?? 0} repos • ${json.followers ?? 0} followers`,
          avatar: sanitizeHttpUrl(json.avatar_url)
        };
      }
    } catch {
      continue;
    }
  }

  if (plan.hasSpaces) {
    try {
      const sRes = await nativeRequest({
        url: `https://api.github.com/search/users?q=${encodeURIComponent(plan.fullName)}&per_page=1`,
        method: "GET",
        headers: { "User-Agent": "JST-OSINT-APK", Accept: "application/vnd.github+json" }
      });
      const topUser = asJson<any>(sRes.data)?.items?.[0];
      if (sRes.status === 200 && topUser?.login) {
        return {
          name: "GitHub",
          url: sanitizeHttpUrl(topUser.html_url) || `https://github.com/${encodeURIComponent(topUser.login)}`,
          exists: true,
          matchedHandle: topUser.login,
          note: `Cocok via pencarian nama "${plan.fullName}"`,
          category: "Developer",
          status: 200,
          latencyMs: Date.now() - start,
          title: `@${topUser.login}`,
          avatar: sanitizeHttpUrl(topUser.avatar_url)
        };
      }
    } catch {
      // ignore
    }
  }

  return {
    name: "GitHub",
    url: `https://github.com/${encodeURIComponent(plan.noDotHandles[0] || plan.fullName)}`,
    exists: false,
    category: "Developer",
    status: 404,
    latencyMs: Date.now() - start
  };
}

export async function nativeScanUsername(rawUsername: string): Promise<UsernameScanResult[]> {
  const plan = buildHandlePlan(rawUsername);
  if (plan.generalHandles.length === 0) return [];

  type SiteDef = {
    name: string;
    category: string;
    handleGroup?: "general" | "noDot" | "subdomain";
    buildUrl: (e: string) => string;
    buildDisplayUrl?: (e: string) => string;
    type: "status" | "json" | "text" | "custom";
    errorText?: string;
    check?: (
      res: HttpResponse,
      content: string,
      finalUrl: string,
      handle: string
    ) => boolean | { exists: boolean; blocked?: boolean; note?: string };
  };

  const sites: SiteDef[] = [
    {
      name: "TikTok",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://www.tiktok.com/@${e}`,
      type: "custom",
      check: (res, content, finalUrl) => {
        const lower = content.toLowerCase();
        if (lower.includes("couldn't find this account") || lower.includes("page not available")) return false;
        if (res.status === 403 || res.status === 429 || finalUrl.toLowerCase().includes("login")) {
          return { exists: false, blocked: true, note: "Proteksi anti-bot TikTok" };
        }
        return res.status === 200 && (lower.includes(`"uniqueid"`) || lower.includes("followers"));
      }
    },
    {
      name: "Twitter (X)",
      category: "Social",
      handleGroup: "noDot",
      buildUrl: (e) => `https://x.com/${e}`,
      type: "custom",
      check: (res, content, finalUrl) => {
        const lower = content.toLowerCase();
        if (lower.includes("this account doesn’t exist") || lower.includes("this account doesn't exist")) return false;
        if (res.status === 403 || res.status === 429 || finalUrl.toLowerCase().includes("/i/flow/login")) {
          return { exists: false, blocked: true, note: "X/Twitter membutuhkan login" };
        }
        return res.status === 200 && !lower.includes("something went wrong");
      }
    },
    {
      name: "Facebook",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://www.facebook.com/${e}`,
      type: "custom",
      check: (res, content, finalUrl, handle) => {
        const lower = content.toLowerCase();
        if (content.includes("This page isn't available") || lower.includes("halaman ini tidak tersedia")) return false;
        if (finalUrl.toLowerCase().includes("login") || res.status === 403 || res.status === 429) {
          return { exists: false, blocked: true, note: "Dibatasi login wall Facebook" };
        }
        return res.status === 200 && lower.includes(handle.toLowerCase());
      }
    },
    {
      name: "YouTube",
      category: "Media",
      handleGroup: "general",
      buildUrl: (e) => `https://www.youtube.com/@${e}`,
      type: "custom",
      check: (res, content) => res.status === 200 && !content.includes("404 Not Found") && !content.includes("This page isn't available")
    },
    {
      name: "Telegram",
      category: "Social",
      handleGroup: "noDot",
      buildUrl: (e) => `https://t.me/${e}`,
      type: "custom",
      check: (res, content) =>
        res.status === 200 &&
        !content.includes('<meta property="og:title" content="Telegram: Contact">') &&
        (content.includes("tgme_page_title") || content.includes("tgme_page_extra"))
    },
    {
      name: "Reddit",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.reddit.com/user/${e}/about.json`,
      buildDisplayUrl: (e) => `https://www.reddit.com/user/${e}`,
      type: "json"
    },
    {
      name: "Pinterest",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.pinterest.com/${e}/`,
      type: "custom",
      check: (res, content) => res.status === 200 && !content.toLowerCase().includes("user not found") && !content.toLowerCase().includes("page not found")
    },
    { name: "Spotify", category: "Media", handleGroup: "general", buildUrl: (e) => `https://open.spotify.com/user/${e}`, type: "status" },
    { name: "SoundCloud", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://soundcloud.com/${e}`, type: "status" },
    { name: "Quora", category: "Community", handleGroup: "noDot", buildUrl: (e) => `https://www.quora.com/profile/${e}`, type: "status" },
    {
      name: "LinkedIn",
      category: "Social",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.linkedin.com/in/${e}/`,
      type: "custom",
      check: (res, _c, finalUrl) => {
        if (res.status === 999 || res.status === 403 || finalUrl.includes("authwall") || finalUrl.includes("login")) {
          return { exists: false, blocked: true, note: "Authwall LinkedIn — cek via Google Dork" };
        }
        return res.status === 200;
      }
    },
    {
      name: "Twitch",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.twitch.tv/${e}`,
      type: "custom",
      check: (res, content, _f, handle) => res.status === 200 && content.toLowerCase().includes(`"${handle.toLowerCase()}"`)
    },
    { name: "Wikipedia", category: "Community", handleGroup: "general", buildUrl: (e) => `https://en.wikipedia.org/wiki/User:${e}`, type: "status" },
    { name: "Snapchat", category: "Social", handleGroup: "general", buildUrl: (e) => `https://www.snapchat.com/add/${e}`, type: "status" },
    { name: "Behance", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://www.behance.net/${e}`, type: "status" },
    { name: "Dribbble", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://dribbble.com/${e}`, type: "status" },
    {
      name: "Linktree",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://linktr.ee/${e}`,
      type: "custom",
      check: (res, content) => res.status === 200 && !content.toLowerCase().includes("the page you’re looking for doesn’t exist")
    },
    { name: "Roblox", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://www.roblox.com/user.aspx?username=${e}`, type: "status" },
    { name: "Wattpad", category: "Community", handleGroup: "noDot", buildUrl: (e) => `https://www.wattpad.com/user/${e}`, type: "status" },
    { name: "Medium", category: "Community", handleGroup: "general", buildUrl: (e) => `https://medium.com/@${e}`, type: "custom", check: (res, c) => res.status === 200 && !c.includes("404") },
    { name: "Dev.to", category: "Developer", handleGroup: "noDot", buildUrl: (e) => `https://dev.to/${e}`, type: "status" },
    { name: "HackerNews", category: "Developer", handleGroup: "noDot", buildUrl: (e) => `https://news.ycombinator.com/user?id=${e}`, type: "text", errorText: "No such user" },
    {
      name: "WordPress",
      category: "Community",
      handleGroup: "subdomain",
      buildUrl: (e) => `https://${e}.wordpress.com/`,
      type: "custom",
      check: (res, c) => res.status === 200 && !c.toLowerCase().includes("doesn’t exist") && !c.toLowerCase().includes("doesn't exist")
    },
    { name: "Blogger", category: "Community", handleGroup: "subdomain", buildUrl: (e) => `https://${e}.blogspot.com/`, type: "status" },
    { name: "Tumblr", category: "Social", handleGroup: "subdomain", buildUrl: (e) => `https://${e}.tumblr.com/`, type: "status" },
    { name: "Tokopedia", category: "Commerce", handleGroup: "noDot", buildUrl: (e) => `https://www.tokopedia.com/${e}`, type: "status" },
    { name: "Bukalapak", category: "Commerce", handleGroup: "noDot", buildUrl: (e) => `https://www.bukalapak.com/u/${e}`, type: "status" },
    {
      name: "Kaskus",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.kaskus.co.id/profile/${e}`,
      type: "custom",
      check: (res, c) => res.status === 200 && !c.toLowerCase().includes("halaman tidak ditemukan") && !c.toLowerCase().includes("not found")
    },
    { name: "GitLab", category: "Developer", handleGroup: "noDot", buildUrl: (e) => `https://gitlab.com/${e}`, type: "status" },
    { name: "Steam", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://steamcommunity.com/id/${e}`, type: "custom", check: (res, c) => res.status === 200 && !c.includes("The specified profile could not be found") },
    { name: "MyAnimeList", category: "Community", handleGroup: "noDot", buildUrl: (e) => `https://myanimelist.net/profile/${e}`, type: "status" },
    { name: "Last.fm", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://www.last.fm/user/${e}`, type: "status" },
    { name: "DeviantArt", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://www.deviantart.com/${e}`, type: "status" },
    { name: "Vimeo", category: "Media", handleGroup: "noDot", buildUrl: (e) => `https://vimeo.com/${e}`, type: "status" },
    { name: "Patreon", category: "Commerce", handleGroup: "noDot", buildUrl: (e) => `https://www.patreon.com/${e}`, type: "status" },
    { name: "Fiverr", category: "Commerce", handleGroup: "noDot", buildUrl: (e) => `https://www.fiverr.com/${e}`, type: "status" },
    { name: "Flickr", category: "Media", handleGroup: "general", buildUrl: (e) => `https://www.flickr.com/people/${e}/`, type: "status" }
  ];

  const probeSingle = async (site: SiteDef, handle: string): Promise<UsernameScanResult> => {
    const start = Date.now();
    const encoded = encodeURIComponent(handle);
    const targetUrl = site.buildUrl(encoded);
    const displayUrl = site.buildDisplayUrl ? site.buildDisplayUrl(encoded) : targetUrl;

    try {
      const response = await nativeRequest({
        url: targetUrl,
        method: "GET",
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
        }
      });

      const latencyMs = Date.now() - start;
      const content = asText(response.data);
      const finalUrl = response.url || targetUrl;

      let exists = false;
      let blocked = false;
      let note: string | undefined;

      if (site.type === "status") {
        exists = response.status === 200;
        if (
          exists &&
          finalUrl !== targetUrl &&
          !finalUrl.toLowerCase().includes(handle.toLowerCase()) &&
          !finalUrl.toLowerCase().includes(encoded.toLowerCase())
        ) {
          exists = false;
        }
      } else if (site.type === "json") {
        const json = asJson<any>(response.data);
        exists = response.status === 200 && Boolean(json) && !json.error;
      } else if (site.type === "text") {
        exists = response.status === 200 && !content.includes(site.errorText || "");
      } else if (site.type === "custom" && site.check) {
        const checkOut = site.check(response, content, finalUrl, handle);
        if (typeof checkOut === "boolean") {
          exists = checkOut;
        } else {
          exists = checkOut.exists;
          blocked = Boolean(checkOut.blocked);
          note = checkOut.note;
        }
      }

      let title: string | undefined;
      let bio: string | undefined;
      let avatar: string | undefined;

      if (exists) {
        if (site.name === "Reddit") {
          const rd = asJson<any>(response.data)?.data;
          if (rd) {
            title = rd.subreddit?.title || rd.name;
            bio = rd.subreddit?.public_description || (typeof rd.total_karma === "number" ? `Karma: ${rd.total_karma}` : undefined);
            avatar = sanitizeHttpUrl(rd.icon_img?.split("?")[0]);
          }
        } else if (typeof response.data === "string") {
          title = extractTitle(content);
          bio = extractMeta(content, "og:description") || extractMeta(content, "description");
          avatar = sanitizeHttpUrl(extractMeta(content, "og:image"));
        }
      }

      return {
        name: site.name,
        url: displayUrl,
        exists,
        matchedHandle: handle,
        blocked,
        note,
        category: site.category,
        status: response.status,
        latencyMs,
        title,
        bio,
        avatar
      };
    } catch {
      return {
        name: site.name,
        url: displayUrl,
        exists: false,
        matchedHandle: handle,
        category: site.category,
        latencyMs: Date.now() - start
      };
    }
  };

  const scanSiteVariants = async (site: SiteDef): Promise<UsernameScanResult> => {
    const list =
      site.handleGroup === "subdomain"
        ? plan.subdomainHandles
        : site.handleGroup === "noDot"
        ? plan.noDotHandles
        : plan.generalHandles;
    const candidates = list.slice(0, plan.hasSpaces ? 3 : 1);
    let best: UsernameScanResult | null = null;
    for (const h of candidates) {
      const res = await probeSingle(site, h);
      if (res.exists) return res;
      if (!best || (res.blocked && !best.blocked)) best = res;
    }
    return best || { name: site.name, url: site.buildUrl(encodeURIComponent(plan.generalHandles[0])), exists: false, category: site.category };
  };

  const scanIgVariants = async (): Promise<UsernameScanResult> => {
    const candidates = plan.generalHandles.slice(0, plan.hasSpaces ? 3 : 1);
    let best: UsernameScanResult | null = null;
    for (const h of candidates) {
      const res = await nativeProbeInstagram(h);
      if (res.exists) return res;
      if (!best || (res.blocked && !best.blocked)) best = res;
    }
    return best!;
  };

  const [igRes, ghRes, ...others] = await Promise.all([
    scanIgVariants(),
    nativeProbeGitHub(plan),
    ...sites.map(scanSiteVariants)
  ]);

  return [igRes, ghRes, ...others];
}

// ==================== 2. IP INTELLIGENCE ====================

export async function nativeGetIPInfo(rawIp: string): Promise<IPInfo> {
  const ip = rawIp.trim();
  if (!isIpLiteral(ip)) {
    throw new Error("INVALID_IP_FORMAT");
  }
  const isPublic = !isPrivateOrReservedIp(ip);
  const encodedIp = encodeURIComponent(ip);
  const reversedPtr = isIpv4(ip) ? `${ip.split(".").reverse().join(".")}.in-addr.arpa` : "";
  const reversedDnsbl = isIpv4(ip) ? ip.split(".").reverse().join(".") : "";

  const [geoPrimary, geoFallback, ptrRes, shodanRes, dnsblRes] = await Promise.allSettled([
    nativeRequest({ url: `https://ipapi.co/${encodedIp}/json/`, method: "GET" }),
    nativeRequest({
      url: `http://ip-api.com/json/${encodedIp}?fields=status,message,continent,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,asname,reverse,mobile,proxy,hosting,query`,
      method: "GET"
    }),
    isPublic && reversedPtr ? dohQuery(reversedPtr, "PTR") : Promise.resolve([]),
    isPublic && isIpv4(ip)
      ? nativeRequest({ url: `https://internetdb.shodan.io/${encodedIp}`, method: "GET" })
      : Promise.resolve(null),
    isPublic && reversedDnsbl
      ? Promise.all([
          { zone: "zen.spamhaus.org", name: "Spamhaus ZEN" },
          { zone: "bl.spamcop.net", name: "SpamCop" },
          { zone: "b.barracudacentral.org", name: "Barracuda" }
        ].map(async (item) => {
          const ans = await dohQuery(`${reversedDnsbl}.${item.zone}`, "A");
          return { provider: item.name, listed: ans.length > 0 };
        }))
      : Promise.resolve([])
  ]);

  const pRaw = geoPrimary.status === "fulfilled" ? asJson<any>(geoPrimary.value.data) : null;
  const pData = pRaw && !pRaw.error ? pRaw : null;
  const fRaw = geoFallback.status === "fulfilled" ? asJson<any>(geoFallback.value.data) : null;
  const fData = fRaw && fRaw.status === "success" ? fRaw : null;

  if (!pData && !fData) {
    throw new Error("NODE_CONN_TIMEOUT");
  }

  const rdns: string[] = [];
  if (ptrRes.status === "fulfilled" && Array.isArray(ptrRes.value)) {
    for (const ans of ptrRes.value) {
      if (ans.data) rdns.push(String(ans.data).replace(/\.$/, ""));
    }
  }
  if (rdns.length === 0 && fData?.reverse) {
    rdns.push(fData.reverse);
  }

  const serviceMap: Record<number, string> = {
    21: "FTP",
    22: "SSH",
    25: "SMTP",
    53: "DNS",
    80: "HTTP",
    443: "HTTPS",
    3306: "MySQL",
    3389: "RDP",
    8080: "HTTP-ALT"
  };

  let openPorts: { port: number; service: string; open: boolean }[] = [];
  if (shodanRes.status === "fulfilled" && shodanRes.value && shodanRes.value.status === 200) {
    const sJson = asJson<{ ports?: number[] }>(shodanRes.value.data);
    if (sJson && Array.isArray(sJson.ports)) {
      openPorts = sJson.ports.slice(0, 12).map((port) => ({
        port,
        service: serviceMap[port] || "TCP",
        open: true
      }));
    }
  }

  return {
    ip: pData?.ip || fData?.query || ip,
    city: pData?.city || fData?.city || "",
    region: pData?.region || fData?.regionName || "",
    country_name: pData?.country_name || fData?.country || "",
    country_code: pData?.country_code || fData?.countryCode || "",
    continent: fData?.continent || "",
    latitude: pData?.latitude ?? fData?.lat ?? null,
    longitude: pData?.longitude ?? fData?.lon ?? null,
    org: pData?.org || fData?.org || fData?.isp || "",
    isp: fData?.isp || pData?.org || "",
    asn: pData?.asn || (fData?.as ? String(fData.as).split(" ")[0] : ""),
    asname: fData?.asname || fData?.as || "",
    timezone: pData?.timezone || fData?.timezone || "",
    postal: pData?.postal || fData?.zip || "",
    is_public: isPublic,
    is_proxy: Boolean(fData?.proxy),
    is_hosting: Boolean(fData?.hosting),
    is_mobile: Boolean(fData?.mobile),
    reverse_dns: rdns,
    blacklists: dnsblRes.status === "fulfilled" ? dnsblRes.value : [],
    open_ports: openPorts
  };
}

// ==================== 3. DNS & WHOIS & DOMAIN INTEL ====================

export async function nativeGetDNSRecords(rawDomain: string): Promise<DNSRecord[]> {
  const domain = sanitizeDomain(rawDomain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    throw new Error("INVALID_DOMAIN_FORMAT");
  }

  const recordTypes = ["A", "AAAA", "MX", "TXT", "NS", "CNAME"];
  const results = await Promise.all(
    recordTypes.map(async (type) => {
      const answers = await dohQuery(domain, type);
      return answers.map((ans) => ({
        type,
        value: String(ans.data).replace(/^"|"$/g, "")
      }));
    })
  );

  const flat = results.flat();
  if (flat.length === 0) {
    throw new Error("DNS_UNRESOLVABLE_OR_TIMEOUT");
  }
  return flat;
}

export async function nativeGetWhoisInfo(rawDomain: string): Promise<WhoisResult> {
  const domain = sanitizeDomain(rawDomain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    throw new Error("INVALID_DOMAIN_FORMAT");
  }

  const encoded = encodeURIComponent(domain);
  const providers = [`https://rdap.org/domain/${encoded}`];
  if (domain.endsWith(".id")) {
    providers.unshift(`https://rdap.pandi.id/rdap/domain/${encoded}`);
  }

  for (const url of providers) {
    try {
      const res = await nativeRequest({ url, method: "GET", headers: { Accept: "application/rdap+json,application/json" } });
      const json = asJson<WhoisResult>(res.data);
      if (res.status === 200 && json && Object.keys(json).length > 0) {
        return json;
      }
    } catch {
      continue;
    }
  }
  throw new Error("REGISTRY_TIMEOUT_OR_BLOCKED");
}

export async function nativeGetDomainIntel(rawDomain: string): Promise<DomainIntelResult> {
  const domain = sanitizeDomain(rawDomain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    throw new Error("INVALID_DOMAIN_FORMAT");
  }

  const resolvedIp = await resolvePublicDomainDoh(domain);
  if (!resolvedIp) {
    throw new Error("DOMAIN_UNRESOLVABLE_OR_PRIVATE");
  }

  const [httpRes, crtRes, robotsRes, secTxtRes] = await Promise.allSettled([
    nativeRequest({
      url: `https://${domain}/`,
      method: "GET",
      headers: { "User-Agent": BROWSER_UA }
    }),
    nativeRequest({
      url: `https://crt.sh/?q=${encodeURIComponent(`%.${domain}`)}&output=json`,
      method: "GET",
      readTimeout: 10000,
      headers: { Accept: "application/json" }
    }),
    nativeRequest({ url: `https://${domain}/robots.txt`, method: "GET" }),
    nativeRequest({ url: `https://${domain}/.well-known/security.txt`, method: "GET" })
  ]);

  let http: DomainIntelResult["http"] = null;
  if (httpRes.status === "fulfilled") {
    const h = httpRes.value.headers || {};
    const checklist = [
      { key: "strict-transport-security", label: "HSTS", val: getHeader(h, "strict-transport-security") },
      { key: "content-security-policy", label: "CSP", val: getHeader(h, "content-security-policy") },
      { key: "x-frame-options", label: "X-Frame-Options", val: getHeader(h, "x-frame-options") },
      { key: "x-content-type-options", label: "X-Content-Type-Options", val: getHeader(h, "x-content-type-options") },
      { key: "referrer-policy", label: "Referrer-Policy", val: getHeader(h, "referrer-policy") },
      { key: "permissions-policy", label: "Permissions-Policy", val: getHeader(h, "permissions-policy") }
    ].map((item) => ({
      key: item.key,
      label: item.label,
      present: Boolean(item.val),
      value: item.val
    }));
    const presentCount = checklist.filter((c) => c.present).length;
    http = {
      statusCode: httpRes.value.status,
      finalUrl: httpRes.value.url || `https://${domain}/`,
      server: getHeader(h, "server"),
      poweredBy: getHeader(h, "x-powered-by"),
      securityScore: Math.round((presentCount / checklist.length) * 100),
      securityHeaders: checklist
    };
  }

  let subdomains: string[] = [];
  let ssl: DomainIntelResult["ssl"] = null;
  if (crtRes.status === "fulfilled") {
    const entries = asJson<any[]>(crtRes.value.data);
    if (Array.isArray(entries)) {
      const subSet = new Set<string>();
      for (const entry of entries) {
        const nameVal = String(entry?.name_value || "");
        for (const line of nameVal.split("\n")) {
          const cleaned = line.trim().toLowerCase().replace(/^\*\./, "");
          if (cleaned && cleaned.endsWith(domain) && cleaned !== domain) {
            subSet.add(cleaned);
          }
        }
        if (subSet.size >= 100) break;
      }
      subdomains = Array.from(subSet).sort();

      const latest = entries.find((e) => e?.not_after) || entries[0];
      if (latest) {
        const validToDate = latest.not_after ? new Date(latest.not_after) : null;
        const daysRemaining =
          validToDate && !Number.isNaN(validToDate.getTime())
            ? Math.floor((validToDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            : null;
        ssl = {
          subject: String(latest.common_name || domain),
          issuer: String(latest.issuer_name || "Certificate Transparency"),
          validFrom: latest.not_before || null,
          validTo: latest.not_after || null,
          daysRemaining,
          authorized: daysRemaining !== null ? daysRemaining >= 0 : true,
          protocol: "TLS (CT Log)",
          cipher: null,
          serialNumber: latest.serial_number || null,
          sans: subdomains.slice(0, 20)
        };
      }
    }
  }

  let robotsDisallow: string[] = [];
  let sitemaps: string[] = [];
  if (robotsRes.status === "fulfilled" && robotsRes.value.status === 200) {
    const txt = asText(robotsRes.value.data);
    for (const line of txt.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (/^disallow:/i.test(trimmed)) {
        const val = trimmed.replace(/^disallow:\s*/i, "").trim();
        if (val) robotsDisallow.push(val);
      } else if (/^sitemap:/i.test(trimmed)) {
        const val = trimmed.replace(/^sitemap:\s*/i, "").trim();
        if (val) sitemaps.push(val);
      }
    }
    robotsDisallow = Array.from(new Set(robotsDisallow)).slice(0, 30);
    sitemaps = Array.from(new Set(sitemaps)).slice(0, 10);
  }

  const secBody = secTxtRes.status === "fulfilled" && secTxtRes.value.status === 200 ? asText(secTxtRes.value.data) : "";
  const securityTxt = secBody.toLowerCase().includes("contact:") ? secBody.slice(0, 1000) : null;

  return { domain, resolvedIp, ssl, http, subdomains, robotsDisallow, sitemaps, securityTxt };
}

// ==================== 4. EMAIL INTELLIGENCE ====================

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "tempmail.com",
  "temp-mail.org",
  "yopmail.com",
  "throwawaymail.com",
  "trashmail.com",
  "getnada.com",
  "sharklasers.com",
  "maildrop.cc",
  "mohmal.com",
  "dispostable.com",
  "fakeinbox.com"
]);

function detectEmailProvider(domain: string, mxHosts: string[]): string {
  const joined = [domain, ...mxHosts].join(" ").toLowerCase();
  if (joined.includes("google.com") || joined.includes("gmail.com") || joined.includes("googlemail.com")) return "Google / Gmail";
  if (joined.includes("outlook.com") || joined.includes("protection.outlook.com") || joined.includes("hotmail") || joined.includes("live.com")) {
    return "Microsoft 365 / Outlook";
  }
  if (joined.includes("yahoodns.net") || joined.includes("yahoo")) return "Yahoo Mail";
  if (joined.includes("protonmail") || joined.includes("proton.ch") || domain === "pm.me" || domain === "proton.me") return "Proton Mail";
  if (joined.includes("icloud.com") || joined.includes("me.com")) return "Apple iCloud";
  if (joined.includes("zoho")) return "Zoho Mail";
  if (joined.includes("yandex")) return "Yandex Mail";
  return mxHosts.length > 0 ? "Custom Mail Server" : "Tidak Terverifikasi";
}

export async function nativeGetEmailIntel(rawEmail: string): Promise<EmailIntelResult> {
  const email = rawEmail.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Format email tidak valid.");
  }

  const domain = email.split("@")[1].toLowerCase();
  const encodedEmail = encodeURIComponent(email);
  const emailHash = CryptoJS.MD5(email.toLowerCase()).toString();

  const [mxRes, gravatarRes, analyticsRes, checkEmailRes, githubRes, pgpRes] = await Promise.allSettled([
    dohQuery(domain, "MX"),
    nativeRequest({ url: `https://en.gravatar.com/${emailHash}.json`, method: "GET", headers: { "User-Agent": "Mozilla/5.0" } }),
    nativeRequest({
      url: `https://api.xposedornot.com/v1/breach-analytics?email=${encodedEmail}`,
      method: "GET",
      readTimeout: 12000,
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" }
    }),
    nativeRequest({
      url: `https://api.xposedornot.com/v1/check-email/${encodedEmail}`,
      method: "GET",
      readTimeout: 12000,
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" }
    }),
    nativeRequest({
      url: `https://api.github.com/search/users?q=${encodeURIComponent(`${email} in:email`)}`,
      method: "GET",
      headers: { "User-Agent": "JST-OSINT-APK", Accept: "application/vnd.github+json" }
    }),
    nativeRequest({ url: `https://keys.openpgp.org/vks/v1/by-email/${encodedEmail}`, method: "GET" })
  ]);

  const mxAnswers = mxRes.status === "fulfilled" ? mxRes.value : [];
  const parsedMx = mxAnswers
    .map((ans) => {
      const parts = String(ans.data).trim().split(/\s+/);
      const priority = parts.length > 1 ? Number(parts[0]) || 10 : 10;
      const exchange = (parts.length > 1 ? parts[1] : parts[0]).replace(/\.$/, "");
      return { priority, exchange };
    })
    .sort((a, b) => a.priority - b.priority);

  const mxRecords = parsedMx.map((m) => `${m.exchange} (prio ${m.priority})`);
  const mxHosts = parsedMx.map((m) => m.exchange);

  const gravJson = gravatarRes.status === "fulfilled" && gravatarRes.value.status === 200 ? asJson<any>(gravatarRes.value.data) : null;
  const gravatar = gravJson?.entry?.length > 0 ? gravJson.entry[0] : null;

  let breaches: string[] = [];
  let breachDetails: EmailIntelResult["breachDetails"] = [];
  let riskScore: number | null = null;
  let riskLabel: string | null = null;

  const aData = analyticsRes.status === "fulfilled" && analyticsRes.value.status === 200 ? asJson<any>(analyticsRes.value.data) : null;
  if (aData) {
    const exposedDetails = aData?.ExposedBreaches?.breaches_details;
    if (Array.isArray(exposedDetails)) {
      breachDetails = exposedDetails.map((b: any) => ({
        name: b.breach || b.domain || "Unknown",
        domain: b.domain || "",
        date: b.xposed_date || "",
        records: b.xposed_records || 0,
        dataClasses: b.xposed_data || "",
        industry: b.industry || "",
        passwordRisk: b.password_risk || "",
        details: b.details || ""
      }));
      breaches = breachDetails.map((b) => b.name);
    }
    const risk = aData?.BreachMetrics?.risk?.[0];
    if (risk) {
      riskScore = risk.risk_score ?? null;
      riskLabel = risk.risk_label ?? null;
    }
  }

  const cData = checkEmailRes.status === "fulfilled" && checkEmailRes.value.status === 200 ? asJson<any>(checkEmailRes.value.data) : null;
  if (breaches.length === 0 && cData?.breaches) {
    breaches = Array.isArray(cData.breaches) ? cData.breaches.flat() : [];
  }

  let githubProfile: EmailIntelResult["githubProfile"] = null;
  const ghJson = githubRes.status === "fulfilled" && githubRes.value.status === 200 ? asJson<any>(githubRes.value.data) : null;
  if (ghJson?.items?.length > 0) {
    const gh = ghJson.items[0];
    githubProfile = {
      login: gh.login,
      avatarUrl: sanitizeHttpUrl(gh.avatar_url),
      profileUrl: sanitizeHttpUrl(gh.html_url)
    };
  }

  const pgpKeyFound =
    pgpRes.status === "fulfilled" &&
    pgpRes.value.status === 200 &&
    asText(pgpRes.value.data).includes("BEGIN PGP PUBLIC KEY BLOCK");

  return {
    breaches,
    breachDetails,
    riskScore,
    riskLabel,
    gravatar,
    githubProfile,
    pgpKeyFound,
    validation: {
      domain,
      hasMx: mxRecords.length > 0,
      mxRecords,
      isDisposable: DISPOSABLE_DOMAINS.has(domain),
      provider: detectEmailProvider(domain, mxHosts)
    }
  };
}

// ==================== 5. SOCIAL INTELLIGENCE ====================

export async function nativeGetSocialIntel(raw: string): Promise<SocialIntelResult> {
  const username = raw.trim().replace(/^@+/, "");
  const encoded = encodeURIComponent(username);

  const [ghUserRes, ghReposRes, redditAboutRes, redditCommentsRes, hnRes, tgRes] = await Promise.allSettled([
    nativeRequest({
      url: `https://api.github.com/users/${encoded}`,
      method: "GET",
      headers: { "User-Agent": "JST-OSINT-APK", Accept: "application/vnd.github+json" }
    }),
    nativeRequest({
      url: `https://api.github.com/users/${encoded}/repos?sort=updated&per_page=5`,
      method: "GET",
      headers: { "User-Agent": "JST-OSINT-APK", Accept: "application/vnd.github+json" }
    }),
    nativeRequest({ url: `https://www.reddit.com/user/${encoded}/about.json`, method: "GET", headers: { "User-Agent": "JST-OSINT/1.0" } }),
    nativeRequest({ url: `https://www.reddit.com/user/${encoded}/comments.json?limit=5`, method: "GET", headers: { "User-Agent": "JST-OSINT/1.0" } }),
    nativeRequest({ url: `https://hacker-news.firebaseio.com/v0/user/${encoded}.json`, method: "GET" }),
    nativeRequest({ url: `https://t.me/${encoded}`, method: "GET", headers: { "User-Agent": BROWSER_UA } })
  ]);

  let github: SocialIntelResult["github"] = null;
  const ghU = ghUserRes.status === "fulfilled" && ghUserRes.value.status === 200 ? asJson<any>(ghUserRes.value.data) : null;
  if (ghU?.login) {
    const reposJson = ghReposRes.status === "fulfilled" && ghReposRes.value.status === 200 ? asJson<any[]>(ghReposRes.value.data) : [];
    const repos = Array.isArray(reposJson)
      ? reposJson.map((r) => ({
          name: r.name,
          url: sanitizeHttpUrl(r.html_url),
          description: r.description,
          stars: r.stargazers_count,
          language: r.language,
          updatedAt: r.updated_at
        }))
      : [];
    github = {
      login: ghU.login,
      name: ghU.name,
      bio: ghU.bio,
      location: ghU.location,
      company: ghU.company,
      blog: sanitizeHttpUrl(ghU.blog),
      followers: ghU.followers,
      following: ghU.following,
      publicRepos: ghU.public_repos,
      createdAt: ghU.created_at,
      avatar: sanitizeHttpUrl(ghU.avatar_url),
      url: sanitizeHttpUrl(ghU.html_url),
      repos
    };
  }

  let reddit: SocialIntelResult["reddit"] = null;
  const rd = redditAboutRes.status === "fulfilled" && redditAboutRes.value.status === 200 ? asJson<any>(redditAboutRes.value.data)?.data : null;
  if (rd?.name) {
    const cList =
      redditCommentsRes.status === "fulfilled" && redditCommentsRes.value.status === 200
        ? asJson<any>(redditCommentsRes.value.data)?.data?.children
        : [];
    const recentComments = Array.isArray(cList)
      ? cList.map((c: any) => ({
          subreddit: c.data?.subreddit,
          body: String(c.data?.body || "").slice(0, 220),
          score: c.data?.score ?? 0,
          permalink: sanitizeHttpUrl(`https://www.reddit.com${c.data?.permalink || ""}`)
        }))
      : [];
    reddit = {
      name: rd.name,
      totalKarma: rd.total_karma ?? 0,
      createdUtc: rd.created_utc,
      avatar: sanitizeHttpUrl(rd.icon_img?.split("?")[0]),
      url: `https://www.reddit.com/user/${encoded}`,
      recentComments
    };
  }

  let hackerNews: SocialIntelResult["hackerNews"] = null;
  const hn = hnRes.status === "fulfilled" && hnRes.value.status === 200 ? asJson<any>(hnRes.value.data) : null;
  if (hn?.id) {
    hackerNews = {
      id: hn.id,
      karma: hn.karma ?? 0,
      created: hn.created,
      about: hn.about ? String(hn.about).replace(/<[^>]+>/g, " ").slice(0, 260) : null,
      url: `https://news.ycombinator.com/user?id=${encoded}`
    };
  }

  let telegram: SocialIntelResult["telegram"] = null;
  if (tgRes.status === "fulfilled" && tgRes.value.status === 200) {
    const html = asText(tgRes.value.data);
    if (!html.includes('<meta property="og:title" content="Telegram: Contact">')) {
      const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
      const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i);
      if (titleMatch?.[1]) {
        telegram = {
          title: decodeHtmlEntities(titleMatch[1]),
          description: descMatch?.[1] ? decodeHtmlEntities(descMatch[1]) : "",
          url: `https://t.me/${encoded}`
        };
      }
    }
  }

  return { username, github, reddit, hackerNews, telegram };
}

// ==================== 6. DOMAIN RECON (DORKER) ====================

export async function nativeRunDomainRecon(rawDomain: string): Promise<DomainReconResult> {
  const domain = sanitizeDomain(rawDomain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    throw new Error("Target bukan format domain valid.");
  }

  const resolvedIp = await resolvePublicDomainDoh(domain);
  if (!resolvedIp) {
    throw new Error("Domain tidak dapat diresolusi atau mengarah ke alamat privat.");
  }

  const probes = [
    { path: "/robots.txt", label: "Robots.txt" },
    { path: "/sitemap.xml", label: "Sitemap XML" },
    { path: "/.well-known/security.txt", label: "Security.txt" },
    { path: "/.git/HEAD", label: "Exposed .git/HEAD" },
    { path: "/.env", label: "Exposed .env" },
    { path: "/phpinfo.php", label: "PHPInfo" },
    { path: "/wp-login.php", label: "WordPress Login" },
    { path: "/admin", label: "Admin Path" }
  ];

  const probeResults = await Promise.all(
    probes.map(async (p) => {
      try {
        const resp = await nativeRequest({
          url: `https://${domain}${p.path}`,
          method: "GET",
          headers: { "User-Agent": BROWSER_UA }
        });
        const bodyStr = asText(resp.data);
        let confirmedExposed = false;
        if (resp.status === 200) {
          if (p.path === "/.git/HEAD") confirmedExposed = bodyStr.includes("ref: refs/");
          else if (p.path === "/.env") confirmedExposed = /^[A-Z0-9_]+=/m.test(bodyStr) && !bodyStr.includes("<!DOCTYPE");
          else if (p.path === "/phpinfo.php") confirmedExposed = bodyStr.includes("PHP Version");
          else confirmedExposed = true;
        }
        return {
          path: p.path,
          label: p.label,
          status: resp.status,
          accessible: resp.status >= 200 && resp.status < 400,
          confirmedExposed
        };
      } catch {
        return { path: p.path, label: p.label, status: 0, accessible: false, confirmedExposed: false };
      }
    })
  );

  return { domain, resolvedIp, probes: probeResults };
}

// ==================== 7. NIK REGION LOOKUP ====================

export async function nativeGetNikRegion(prov: string, city: string, dist: string): Promise<NikRegionResult> {
  if (!/^\d{2}$/.test(prov) || !/^\d{2}$/.test(city) || !/^\d{2}$/.test(dist)) {
    throw new Error("Format kode wilayah NIK tidak valid.");
  }

  const kemendagriCity = `${prov}.${city}`;
  const kemendagriDist = `${prov}.${city}.${dist}`;
  const bpsCity = `${prov}${city}`;
  const bpsDistPrefix = `${prov}${city}${dist}`;

  let provName: string | null = null;
  let cityName: string | null = null;
  let distName: string | null = null;
  let source = "fallback";

  try {
    const [pRes, rRes, dRes] = await Promise.allSettled([
      nativeRequest({ url: "https://wilayah.id/api/provinces.json", method: "GET" }),
      nativeRequest({ url: `https://wilayah.id/api/regencies/${prov}.json`, method: "GET" }),
      nativeRequest({ url: `https://wilayah.id/api/districts/${kemendagriCity}.json`, method: "GET" })
    ]);

    if (pRes.status === "fulfilled" && pRes.value.status === 200) {
      const list = asJson<{ data?: any[] }>(pRes.value.data)?.data;
      const found = Array.isArray(list) ? list.find((p) => p.code === prov) : null;
      if (found?.name) provName = found.name;
    }
    if (rRes.status === "fulfilled" && rRes.value.status === 200) {
      const list = asJson<{ data?: any[] }>(rRes.value.data)?.data;
      const found = Array.isArray(list) ? list.find((r) => r.code === kemendagriCity) : null;
      if (found?.name) cityName = found.name;
    }
    if (dRes.status === "fulfilled" && dRes.value.status === 200) {
      const list = asJson<{ data?: any[] }>(dRes.value.data)?.data;
      const found = Array.isArray(list) ? list.find((d) => d.code === kemendagriDist) : null;
      if (found?.name) {
        distName = found.name;
        source = "kemendagri";
      }
    }
  } catch {
    // fallback below
  }

  if (!cityName || !distName) {
    try {
      const [eReg, eDist] = await Promise.allSettled([
        nativeRequest({ url: `https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${prov}.json`, method: "GET" }),
        nativeRequest({ url: `https://www.emsifa.com/api-wilayah-indonesia/api/districts/${bpsCity}.json`, method: "GET" })
      ]);

      if (!cityName && eReg.status === "fulfilled" && eReg.value.status === 200) {
        const list = asJson<any[]>(eReg.value.data);
        const found = Array.isArray(list) ? list.find((r) => r.id === bpsCity) : null;
        if (found?.name) cityName = found.name;
      }
      if (!distName && eDist.status === "fulfilled" && eDist.value.status === 200) {
        const list = asJson<any[]>(eDist.value.data);
        if (Array.isArray(list)) {
          const found =
            list.find((d) => d.id === bpsDistPrefix || String(d.id).startsWith(bpsDistPrefix)) ||
            list[parseInt(dist, 10) - 1];
          if (found?.name) {
            distName = found.name;
            source = source === "kemendagri" ? "kemendagri" : "emsifa";
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return { provCode: prov, cityCode: city, distCode: dist, provName, cityName, distName, source };
}

// ==================== 8. URL & PHISHING INSPECTOR ====================

export async function nativeInspectUrl(rawInput: string): Promise<UrlInspectResult> {
  const cleaned = rawInput.trim();
  if (!cleaned) throw new Error("URL target wajib diisi.");

  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  const safeInitial = sanitizeHttpUrl(withScheme);
  if (!safeInitial) throw new Error("Format URL tidak valid. Gunakan protokol HTTP atau HTTPS.");

  const initialParsed = new URL(safeInitial);
  if (initialParsed.username || initialParsed.password) {
    throw new Error("URL mengandung kredensial tersemat (@) yang tidak diizinkan.");
  }

  const hops: UrlInspectResult["hops"] = [];
  const visited = new Set<string>();
  let currentUrl = safeInitial;
  let finalHtmlTitle: string | null = null;
  let finalMetaDesc: string | null = null;
  let hasPasswordForm = false;
  let formCount = 0;
  let externalScripts: string[] = [];
  let blockedReason: string | null = null;

  for (let step = 1; step <= 10; step++) {
    if (visited.has(currentUrl)) {
      blockedReason = "Terdeteksi loop redirect berulang.";
      break;
    }
    visited.add(currentUrl);

    const parsed = new URL(currentUrl);
    if (parsed.username || parsed.password) {
      blockedReason = "Redirect menuju URL berkredensial (@) diblokir.";
      break;
    }

    let resolvedIp: string | null = null;
    if (isIpLiteral(parsed.hostname)) {
      if (isPrivateOrReservedIp(parsed.hostname)) {
        blockedReason = "Target mengarah ke alamat IP internal/privat (SSRF diblokir).";
        break;
      }
      resolvedIp = parsed.hostname;
    } else {
      resolvedIp = await resolvePublicDomainDoh(parsed.hostname);
      if (!resolvedIp) {
        blockedReason = `Domain ${parsed.hostname} tidak dapat diresolusi atau mengarah ke IP privat.`;
        break;
      }
    }

    try {
      const response = await nativeRequest({
        url: currentUrl,
        method: "GET",
        disableRedirects: true,
        responseType: "text",
        headers: { "User-Agent": BROWSER_UA }
      });

      const locationRaw = getHeader(response.headers, "location");
      hops.push({
        step,
        url: currentUrl,
        host: parsed.hostname,
        resolvedIp,
        status: response.status,
        server: getHeader(response.headers, "server"),
        location: locationRaw
      });

      if (response.status >= 300 && response.status < 400 && locationRaw) {
        try {
          const nextParsed = new URL(locationRaw, currentUrl);
          if (nextParsed.protocol !== "http:" && nextParsed.protocol !== "https:") {
            blockedReason = `Redirect ke protokol tidak didukung (${nextParsed.protocol}).`;
            break;
          }
          currentUrl = nextParsed.toString();
          continue;
        } catch {
          blockedReason = "Header redirect Location tidak valid.";
          break;
        }
      }

      const contentType = (getHeader(response.headers, "content-type") || "").toLowerCase();
      if (contentType.includes("text/html") || typeof response.data === "string") {
        const html = asText(response.data).slice(0, 250_000);
        const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
        if (titleMatch?.[1]) finalHtmlTitle = decodeHtmlEntities(titleMatch[1]);

        const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,250})["']/i);
        if (descMatch?.[1]) finalMetaDesc = decodeHtmlEntities(descMatch[1]);

        const forms = html.match(/<form\b/gi);
        formCount = forms ? forms.length : 0;
        hasPasswordForm = /<input[^>]+type=["']?password["']?/i.test(html);

        const scriptMatches = Array.from(html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi));
        const extSet = new Set<string>();
        for (const m of scriptMatches) {
          try {
            const sUrl = new URL(m[1], currentUrl);
            if (sUrl.hostname !== parsed.hostname) extSet.add(sUrl.hostname);
          } catch {
            // ignore
          }
        }
        externalScripts = Array.from(extSet).slice(0, 12);
      }
      break;
    } catch {
      blockedReason = "Gagal menghubungi host target (timeout atau TLS ditolak).";
      break;
    }
  }

  if (hops.length === 0 && blockedReason) {
    throw new Error(blockedReason);
  }

  const finalHop = hops[hops.length - 1];
  const finalParsed = new URL(finalHop ? finalHop.url : currentUrl);
  const finalHost = finalParsed.hostname.toLowerCase();

  let tlsInfo: UrlInspectResult["tls"] = null;
  if (finalParsed.protocol === "https:" && !isIpLiteral(finalHost)) {
    try {
      const crt = await nativeRequest({
        url: `https://crt.sh/?q=${encodeURIComponent(finalHost)}&output=json`,
        method: "GET",
        headers: { Accept: "application/json" }
      });
      const list = asJson<any[]>(crt.data);
      const latest = Array.isArray(list) ? list[0] : null;
      if (latest) {
        const validToDate = latest.not_after ? new Date(latest.not_after) : null;
        const daysRemaining =
          validToDate && !Number.isNaN(validToDate.getTime())
            ? Math.floor((validToDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            : null;
        tlsInfo = {
          issuer: String(latest.issuer_name || "Trusted CA"),
          subject: String(latest.common_name || finalHost),
          validFrom: latest.not_before || null,
          validTo: latest.not_after || null,
          daysRemaining,
          authorized: daysRemaining !== null ? daysRemaining >= 0 : true
        };
      }
    } catch {
      // ignore CT failure
    }
  }

  const findings: UrlInspectResult["findings"] = [];
  let riskScore = 0;

  if (finalParsed.protocol !== "https:") {
    riskScore += 20;
    findings.push({ severity: "SEDANG", label: "Koneksi Tanpa HTTPS", detail: "Tujuan akhir menggunakan HTTP tanpa enkripsi TLS." });
  } else if (tlsInfo && typeof tlsInfo.daysRemaining === "number" && tlsInfo.daysRemaining < 0) {
    riskScore += 25;
    findings.push({
      severity: "TINGGI",
      label: "Sertifikat SSL Kedaluwarsa",
      detail: `Sertifikat kedaluwarsa sejak ${Math.abs(tlsInfo.daysRemaining)} hari lalu.`
    });
  }

  if (isIpLiteral(finalHost)) {
    riskScore += 35;
    findings.push({ severity: "TINGGI", label: "Hostname Berupa Alamat IP", detail: "Tautan mengarah langsung ke alamat IP tanpa domain resmi." });
  }

  if (finalHost.includes("xn--") || /[^\x00-\x7F]/.test(finalHost)) {
    riskScore += 30;
    findings.push({
      severity: "TINGGI",
      label: "Indikasi IDN Homograph / Punycode",
      detail: "Domain memakai karakter non-ASCII atau punycode (xn--) yang kerap dipakai untuk meniru domain asli."
    });
  }

  if ((finalHost.match(/\./g) || []).length >= 4) {
    riskScore += 15;
    findings.push({ severity: "SEDANG", label: "Subdomain Berlebihan", detail: "Struktur hostname memiliki 5+ level subdomain." });
  }

  if ([".tk", ".ml", ".ga", ".cf", ".gq", ".zip", ".mov", ".top", ".click", ".xyz"].some((tld) => finalHost.endsWith(tld))) {
    riskScore += 15;
    findings.push({ severity: "SEDANG", label: "TLD Sering Disalahgunakan", detail: "Ekstensi domain kerap dipakai pada kampanye phishing." });
  }

  const officialDomains: Record<string, string[]> = {
    bca: ["bca.co.id", "klikbca.com"],
    mandiri: ["bankmandiri.co.id", "mandiri.co.id"],
    bri: ["bri.co.id"],
    bni: ["bni.co.id"],
    dana: ["dana.id"],
    ovo: ["ovo.id"],
    gopay: ["gopay.co.id", "gojek.com"],
    shopee: ["shopee.co.id", "shopee.com"],
    tokopedia: ["tokopedia.com"],
    paypal: ["paypal.com"],
    google: ["google.com", "google.co.id", "accounts.google.com"],
    microsoft: ["microsoft.com", "live.com", "office.com"],
    apple: ["apple.com", "icloud.com"],
    whatsapp: ["whatsapp.com", "wa.me"],
    telegram: ["telegram.org", "t.me"],
    instagram: ["instagram.com"],
    facebook: ["facebook.com", "fb.com"],
    dukcapil: ["kemendagri.go.id"],
    pajak: ["pajak.go.id"]
  };

  for (const [brand, allowed] of Object.entries(officialDomains)) {
    const keywordRegex = new RegExp(`(^|[.-])${brand}([.-]|$)`, "i");
    const isOfficial = allowed.some((d) => finalHost === d || finalHost.endsWith(`.${d}`));
    if (keywordRegex.test(finalHost) && !isOfficial) {
      riskScore += 35;
      findings.push({
        severity: "TINGGI",
        label: `Indikasi Peniruan Brand (${brand.toUpperCase()})`,
        detail: `Hostname menyebut "${brand}" namun bukan milik domain resmi (${allowed.join(", ")}).`
      });
      break;
    }
  }

  if (hops.length >= 3) {
    riskScore += 10;
    findings.push({ severity: "RENDAH", label: "Rantai Redirect Panjang", detail: `URL melewati ${hops.length} lompatan.` });
  }

  if (hasPasswordForm && finalParsed.protocol !== "https:") {
    riskScore += 30;
    findings.push({ severity: "TINGGI", label: "Form Password Tanpa Enkripsi", detail: "Halaman meminta password di atas HTTP." });
  } else if (hasPasswordForm && riskScore >= 20) {
    riskScore += 15;
    findings.push({ severity: "SEDANG", label: "Form Login pada Domain Berisiko", detail: "Verifikasi keaslian domain sebelum login." });
  }

  const clampedScore = Math.min(100, riskScore);
  const riskLevel = clampedScore >= 50 ? "RISIKO TINGGI" : clampedScore >= 20 ? "PERLU WASPADA" : "RENDAH / NORMAL";

  return {
    inputUrl: safeInitial,
    finalUrl: finalHop?.url || currentUrl,
    finalHost,
    resolvedIp: finalHop?.resolvedIp || null,
    redirectCount: Math.max(0, hops.length - 1),
    hops,
    tls: tlsInfo,
    page: { title: finalHtmlTitle, description: finalMetaDesc, formCount, hasPasswordForm, externalScripts },
    riskScore: clampedScore,
    riskLevel,
    findings,
    blockedReason
  };
}

// ==================== 9. CRYPTO WALLET TRACER ====================

function formatUnits(rawBigIntStr: string, decimals: number, precision = 6): string {
  try {
    const val = BigInt(rawBigIntStr);
    const divisor = BigInt(10) ** BigInt(decimals);
    const whole = val / divisor;
    const rem = val % divisor;
    if (rem === BigInt(0)) return whole.toString();
    const frac = rem.toString().padStart(decimals, "0").slice(0, precision).replace(/0+$/, "");
    return frac ? `${whole.toString()}.${frac}` : whole.toString();
  } catch {
    return "0";
  }
}

export async function nativeTraceCryptoWallet(rawAddress: string, requestedChain = "auto"): Promise<CryptoWalletResult> {
  const address = rawAddress.trim();
  if (!address) throw new Error("Alamat wallet wajib diisi.");

  const isBtc = /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[ac-hj-np-z02-9]{11,71}$/.test(address);
  const isEth = /^0x[a-fA-F0-9]{40}$/.test(address);
  const isTrx = /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  const isSol = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) && !isBtc && !isEth && !isTrx;

  let chain = requestedChain.toLowerCase();
  if (chain === "auto") {
    if (isBtc) chain = "btc";
    else if (isEth) chain = "eth";
    else if (isTrx) chain = "trx";
    else if (isSol) chain = "sol";
    else throw new Error("Format alamat wallet tidak dikenali (mendukung BTC, ETH, TRX, SOL).");
  }

  if (chain === "btc") {
    if (!isBtc) throw new Error("Format alamat Bitcoin tidak valid.");
    const [infoRes, txsRes] = await Promise.all([
      nativeRequest({ url: `https://blockstream.info/api/address/${encodeURIComponent(address)}`, method: "GET" }),
      nativeRequest({ url: `https://blockstream.info/api/address/${encodeURIComponent(address)}/txs`, method: "GET" })
    ]);
    const info = asJson<any>(infoRes.data) || {};
    const stats = info.chain_stats || {};
    const mempool = info.mempool_stats || {};
    const funded = BigInt(stats.funded_txo_sum || 0) + BigInt(mempool.funded_txo_sum || 0);
    const spent = BigInt(stats.spent_txo_sum || 0) + BigInt(mempool.spent_txo_sum || 0);
    const rawTxs = asJson<any[]>(txsRes.data);
    const txs = Array.isArray(rawTxs)
      ? rawTxs.slice(0, 10).map((tx: any) => {
          const received = (tx.vout || [])
            .filter((v: any) => v.scriptpubkey_address === address)
            .reduce((acc: number, v: any) => acc + Number(v.value || 0), 0);
          const sent = (tx.vin || [])
            .filter((v: any) => v.prevout?.scriptpubkey_address === address)
            .reduce((acc: number, v: any) => acc + Number(v.prevout?.value || 0), 0);
          const netSat = received - sent;
          return {
            hash: tx.txid,
            timestamp: tx.status?.block_time ? new Date(tx.status.block_time * 1000).toISOString() : null,
            confirmed: Boolean(tx.status?.confirmed),
            direction: netSat >= 0 ? "IN" : "OUT",
            amount: `${formatUnits(String(Math.abs(netSat)), 8, 8)} BTC`,
            explorerUrl: `https://blockstream.info/tx/${tx.txid}`
          };
        })
      : [];

    return {
      chain: "BTC",
      network: "Bitcoin Mainnet",
      address,
      walletType: address.startsWith("bc1") ? "SegWit (Bech32)" : address.startsWith("3") ? "P2SH Multisig/SegWit" : "Legacy (P2PKH)",
      balance: `${formatUnits((funded - spent).toString(), 8, 8)} BTC`,
      totalReceived: `${formatUnits(funded.toString(), 8, 8)} BTC`,
      totalSent: `${formatUnits(spent.toString(), 8, 8)} BTC`,
      txCount: Number(stats.tx_count || 0) + Number(mempool.tx_count || 0),
      tokens: [],
      recentTxs: txs,
      explorerUrl: `https://blockstream.info/address/${address}`
    };
  }

  if (chain === "eth") {
    if (!isEth) throw new Error("Format alamat Ethereum (0x...) tidak valid.");
    const [bsInfo, bsTxs, rpcBal] = await Promise.allSettled([
      nativeRequest({ url: `https://eth.blockscout.com/api/v2/addresses/${address}`, method: "GET" }),
      nativeRequest({ url: `https://eth.blockscout.com/api/v2/addresses/${address}/transactions`, method: "GET" }),
      nativeRequest({
        url: "https://ethereum-rpc.publicnode.com",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        data: { jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [address, "latest"] }
      })
    ]);

    const bsData = bsInfo.status === "fulfilled" && bsInfo.value.status === 200 ? asJson<any>(bsInfo.value.data) : null;
    const rpcHex = rpcBal.status === "fulfilled" && rpcBal.value.status === 200 ? asJson<any>(rpcBal.value.data)?.result : null;
    if (!bsData && !rpcHex) throw new Error("Node Ethereum gagal merespons.");

    const rawWei = bsData?.coin_balance || (rpcHex ? BigInt(rpcHex).toString() : "0");
    const txItemsRaw = bsTxs.status === "fulfilled" && bsTxs.value.status === 200 ? asJson<any>(bsTxs.value.data)?.items : [];
    const recentTxs = Array.isArray(txItemsRaw)
      ? txItemsRaw.slice(0, 10).map((tx: any) => ({
          hash: tx.hash,
          timestamp: tx.timestamp || null,
          confirmed: tx.status === "ok" || tx.result === "success",
          direction: tx.to?.hash?.toLowerCase() === address.toLowerCase() ? "IN" : "OUT",
          amount: `${formatUnits(String(tx.value || "0"), 18, 6)} ETH`,
          explorerUrl: `https://etherscan.io/tx/${tx.hash}`
        }))
      : [];

    return {
      chain: "ETH",
      network: "Ethereum Mainnet",
      address,
      walletType: bsData?.is_contract ? `Smart Contract${bsData?.name ? ` (${bsData.name})` : ""}` : "EOA (User Wallet)",
      ensName: bsData?.ens_domain_name || null,
      balance: `${formatUnits(String(rawWei), 18, 6)} ETH`,
      totalReceived: null,
      totalSent: null,
      txCount: Number(bsData?.transactions_count || recentTxs.length || 0),
      tokens: [],
      recentTxs,
      explorerUrl: `https://etherscan.io/address/${address}`
    };
  }

  if (chain === "trx") {
    if (!isTrx) throw new Error("Format alamat TRON (T...) tidak valid.");
    const [accRes, txRes] = await Promise.allSettled([
      nativeRequest({ url: `https://apilist.tronscanapi.com/api/accountv2?address=${encodeURIComponent(address)}`, method: "GET" }),
      nativeRequest({
        url: `https://apilist.tronscanapi.com/api/transaction?sort=-timestamp&count=true&limit=10&start=0&address=${encodeURIComponent(address)}`,
        method: "GET"
      })
    ]);
    if (accRes.status !== "fulfilled" || accRes.value.status !== 200) {
      throw new Error("API Tronscan sedang sibuk/tidak merespons.");
    }
    const acc = asJson<any>(accRes.value.data) || {};
    const txJson = txRes.status === "fulfilled" && txRes.value.status === 200 ? asJson<any>(txRes.value.data) : null;
    const tokens = Array.isArray(acc.trc20token_balances)
      ? acc.trc20token_balances.slice(0, 8).map((t: any) => ({
          symbol: t.tokenAbbr || "TOKEN",
          name: t.tokenName || "TRC20",
          balance: formatUnits(String(t.balance || "0"), Number(t.tokenDecimal || 6), 4)
        }))
      : [];
    const recentTxs = Array.isArray(txJson?.data)
      ? txJson.data.slice(0, 10).map((tx: any) => ({
          hash: tx.hash,
          timestamp: tx.timestamp ? new Date(tx.timestamp).toISOString() : null,
          confirmed: Boolean(tx.confirmed),
          direction: tx.toAddress === address ? "IN" : "OUT",
          amount: `${formatUnits(String(tx.amount || "0"), 6, 4)} ${tx.tokenInfo?.tokenAbbr || "TRX"}`,
          explorerUrl: `https://tronscan.org/#/transaction/${tx.hash}`
        }))
      : [];

    return {
      chain: "TRX",
      network: "TRON Mainnet (TRC-20)",
      address,
      walletType: acc.accountType === 2 ? "Smart Contract" : "TRON Account",
      balance: `${formatUnits(String(acc.balance || 0), 6, 4)} TRX`,
      totalReceived: null,
      totalSent: null,
      txCount: Number(acc.totalTransactionCount ?? txJson?.total ?? recentTxs.length),
      tokens,
      recentTxs,
      explorerUrl: `https://tronscan.org/#/address/${address}`
    };
  }

  if (chain === "sol") {
    if (!isSol) throw new Error("Format alamat Solana tidak valid.");
    const [balRes, sigRes, accRes] = await Promise.all([
      nativeRequest({
        url: "https://api.mainnet-beta.solana.com",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        data: { jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] }
      }),
      nativeRequest({
        url: "https://api.mainnet-beta.solana.com",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        data: { jsonrpc: "2.0", id: 2, method: "getSignaturesForAddress", params: [address, { limit: 10 }] }
      }),
      nativeRequest({
        url: "https://api.mainnet-beta.solana.com",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        data: { jsonrpc: "2.0", id: 3, method: "getAccountInfo", params: [address, { encoding: "base64" }] }
      })
    ]);

    const lamports = asJson<any>(balRes.data)?.result?.value ?? 0;
    const isExec = Boolean(asJson<any>(accRes.data)?.result?.value?.executable);
    const sigList = asJson<any>(sigRes.data)?.result;
    const txs = Array.isArray(sigList)
      ? sigList.map((s: any) => ({
          hash: s.signature,
          timestamp: s.blockTime ? new Date(s.blockTime * 1000).toISOString() : null,
          confirmed: s.err === null,
          direction: "TX",
          amount: s.err ? "FAILED" : "SUCCESS",
          explorerUrl: `https://solscan.io/tx/${s.signature}`
        }))
      : [];

    return {
      chain: "SOL",
      network: "Solana Mainnet-Beta",
      address,
      walletType: isExec ? "Program / Smart Contract" : "Solana Wallet",
      balance: `${formatUnits(String(lamports), 9, 6)} SOL`,
      totalReceived: null,
      totalSent: null,
      txCount: txs.length,
      tokens: [],
      recentTxs: txs,
      explorerUrl: `https://solscan.io/account/${address}`
    };
  }

  throw new Error("Jaringan blockchain tidak didukung.");
}

// ==================== 10. HIBP K-ANONYMITY RANGE ====================

export async function nativeFetchPwnedRange(rawPrefix: string): Promise<PwnedRangeResult> {
  const prefix = rawPrefix.trim().toUpperCase();
  if (!/^[A-F0-9]{5}$/.test(prefix)) {
    throw new Error("Prefix SHA-1 harus tepat 5 karakter hex.");
  }

  const res = await nativeRequest({
    url: `https://api.pwnedpasswords.com/range/${prefix}`,
    method: "GET",
    responseType: "text",
    headers: {
      "Add-Padding": "true",
      "User-Agent": "JST-OSINT-APK"
    }
  });

  if (res.status !== 200) {
    throw new Error("Gagal menghubungi database Pwned Passwords.");
  }

  return { prefix, rangeText: asText(res.data) };
}

// ==================== 11. BURNER EMAIL (MAIL.TM + MAIL.GW NATIVE) ====================

const NATIVE_MAIL_BASES: Record<BurnerProvider, string> = {
  "mail.tm": "https://api.mail.tm",
  "mail.gw": "https://api.mail.gw"
};

function resolveNativeMailProvider(provider?: BurnerProvider): { provider: BurnerProvider; baseUrl: string } {
  if (provider === "mail.gw") {
    return { provider: "mail.gw", baseUrl: NATIVE_MAIL_BASES["mail.gw"] };
  }
  return { provider: "mail.tm", baseUrl: NATIVE_MAIL_BASES["mail.tm"] };
}

function stripHtmlPlain(rawHtml: unknown): string {
  const joined = Array.isArray(rawHtml) ? rawHtml.join("\n") : typeof rawHtml === "string" ? rawHtml : "";
  return joined
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractCodes(subject: string, text: string): string[] {
  const matches = `${subject}\n${text}`.match(/\b\d{4,8}\b/g) || [];
  const filtered = matches.filter((m) => !(m.length === 4 && (m.startsWith("19") || m.startsWith("20"))));
  return Array.from(new Set(filtered)).slice(0, 6);
}

async function nativeFetchDomainsFromProvider(provider: BurnerProvider): Promise<BurnerDomain[]> {
  const res = await nativeRequest({
    url: `${NATIVE_MAIL_BASES[provider]}/domains`,
    method: "GET",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { Accept: "application/json" }
  });
  if (res.status !== 200) {
    throw new Error(`HTTP ${res.status} from ${provider}`);
  }
  const json = asJson<any>(res.data);
  const list = json?.["hydra:member"] ?? (Array.isArray(json) ? json : []);
  const active = Array.isArray(list)
    ? list
        .filter((d: any) => d && d.domain && d.isActive !== false)
        .map((d: any) => ({
          id: `${provider}:${String(d.id || d.domain)}`,
          domain: String(d.domain),
          isActive: Boolean(d.isActive ?? true),
          provider
        }))
    : [];
  if (active.length === 0) {
    throw new Error(`No domains from ${provider}`);
  }
  return active;
}

export async function nativeGetBurnerDomains(): Promise<BurnerDomain[]> {
  try {
    return await Promise.any([
      nativeFetchDomainsFromProvider("mail.tm"),
      nativeFetchDomainsFromProvider("mail.gw")
    ]);
  } catch {
    throw new Error("Server Mail.tm & Mail.gw sedang lambat atau tidak merespons. Coba klik Muat Domain lagi.");
  }
}

export async function nativeCreateBurnerMailbox(
  address: string,
  password: string,
  requestedProvider?: BurnerProvider
): Promise<BurnerMailboxSession> {
  const { provider, baseUrl } = resolveNativeMailProvider(requestedProvider);
  const cleanAddr = address.trim().toLowerCase();
  const accRes = await nativeRequest({
    url: `${baseUrl}/accounts`,
    method: "POST",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    data: { address: cleanAddr, password }
  });

  if (accRes.status === 422) {
    throw new Error("Alamat email sudah dipakai atau domain tidak tersedia. Coba varian alias lain.");
  }
  if (accRes.status === 429) {
    throw new Error(`Terlalu banyak permintaan ke ${provider}. Tunggu beberapa detik.`);
  }
  if (accRes.status < 200 || accRes.status >= 300) {
    throw new Error(`Gagal membuat burner mailbox di ${provider}.`);
  }

  const accJson = asJson<any>(accRes.data) || {};
  const tokenRes = await nativeRequest({
    url: `${baseUrl}/token`,
    method: "POST",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    data: { address: cleanAddr, password }
  });
  const tokenJson = asJson<any>(tokenRes.data) || {};
  if (tokenRes.status !== 200 || !tokenJson.token) {
    throw new Error("Mailbox dibuat tetapi gagal mengambil token sesi.");
  }

  return {
    accountId: String(accJson.id || tokenJson.id || ""),
    address: String(accJson.address || cleanAddr),
    password,
    token: String(tokenJson.token),
    provider,
    createdAt: new Date().toISOString()
  };
}

export async function nativeFetchBurnerMessages(
  token: string,
  requestedProvider?: BurnerProvider
): Promise<BurnerMessageSummary[]> {
  const { baseUrl } = resolveNativeMailProvider(requestedProvider);
  const res = await nativeRequest({
    url: `${baseUrl}/messages?page=1`,
    method: "GET",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
  });
  if (res.status === 401) {
    throw new Error("Sesi mailbox kedaluwarsa atau telah dihapus.");
  }
  if (res.status !== 200) {
    throw new Error("Gagal memuat kotak masuk burner email.");
  }
  const json = asJson<any>(res.data);
  const list = json?.["hydra:member"] ?? (Array.isArray(json) ? json : []);
  return Array.isArray(list)
    ? list.map((m: any) => ({
        id: String(m.id || ""),
        fromAddress: String(m.from?.address || ""),
        fromName: String(m.from?.name || m.from?.address || "Unknown"),
        subject: String(m.subject || "(Tanpa Subjek)"),
        intro: String(m.intro || ""),
        seen: Boolean(m.seen),
        hasAttachments: Boolean(m.hasAttachments),
        createdAt: String(m.createdAt || "")
      }))
    : [];
}

export async function nativeFetchBurnerMessageDetail(
  token: string,
  messageId: string,
  requestedProvider?: BurnerProvider
): Promise<BurnerMessageDetail> {
  const { baseUrl } = resolveNativeMailProvider(requestedProvider);
  const res = await nativeRequest({
    url: `${baseUrl}/messages/${encodeURIComponent(messageId)}`,
    method: "GET",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
  });
  if (res.status !== 200) {
    throw new Error("Gagal memuat detail pesan.");
  }
  const m = asJson<any>(res.data) || {};
  const subject = String(m.subject || "(Tanpa Subjek)");
  const plain = typeof m.text === "string" && m.text.trim() ? m.text.trim() : stripHtmlPlain(m.html);
  const toList = Array.isArray(m.to) ? m.to.map((t: any) => t?.address).filter(Boolean).join(", ") : "";
  return {
    id: String(m.id || messageId),
    fromAddress: String(m.from?.address || ""),
    fromName: String(m.from?.name || m.from?.address || "Unknown"),
    toAddress: toList,
    subject,
    text: plain || "(Isi pesan kosong)",
    createdAt: String(m.createdAt || ""),
    detectedCodes: extractCodes(subject, plain)
  };
}

export async function nativeBurnMailbox(
  accountId: string,
  token: string,
  requestedProvider?: BurnerProvider
): Promise<void> {
  const { baseUrl } = resolveNativeMailProvider(requestedProvider);
  const res = await nativeRequest({
    url: `${baseUrl}/accounts/${encodeURIComponent(accountId)}`,
    method: "DELETE",
    connectTimeout: 10000,
    readTimeout: 12000,
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error("Gagal menghapus akun burner dari server email.");
  }
}


