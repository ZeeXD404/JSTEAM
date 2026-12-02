import axios from "axios";
import dns from "dns";
import net from "net";
import { promisify } from "util";

const lookupAll = promisify(dns.lookup);

export interface UsernameScanResult {
  name: string;
  url: string;
  exists: boolean;
  matchedHandle?: string;
  blocked?: boolean;
  note?: string;
  category?: string;
  status?: number;
  latencyMs?: number;
  title?: string;
  bio?: string;
  avatar?: string;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) {
      return true;
    }
    if (lower.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(lower.replace("::ffff:", ""));
    }
    return false;
  }
  return true;
}

export async function resolvePublicDomain(domain: string): Promise<string | null> {
  try {
    const records = await lookupAll(domain, { all: true });
    if (!Array.isArray(records) || records.length === 0) return null;
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return null;
      }
    }
    return records[0].address;
  } catch {
    return null;
  }
}

export function sanitizeHttpUrl(raw?: string | null): string | undefined {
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
    return {
      hasSpaces: true,
      fullName: normalized,
      generalHandles: [],
      noDotHandles: [],
      subdomainHandles: []
    };
  }

  const joined = tokens.join("");
  const dotted = tokens.join(".");
  const underscored = tokens.join("_");
  const dashed = tokens.join("-");

  const dedupe = (list: string[]) => Array.from(new Set(list.filter(Boolean)));

  return {
    hasSpaces: true,
    fullName: normalized,
    generalHandles: dedupe([joined, dotted, underscored, dashed]),
    noDotHandles: dedupe([joined, underscored, dashed]),
    subdomainHandles: dedupe([joined, dashed])
  };
}

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
};

async function probeInstagramHandle(handle: string): Promise<UsernameScanResult> {
  const start = Date.now();
  const encoded = encodeURIComponent(handle);
  const profileUrl = `https://www.instagram.com/${encoded}/`;

  // 1. Try Instagram Web Profile Info API
  try {
    const apiRes = await axios.get(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encoded}`,
      {
        timeout: 6500,
        validateStatus: () => true,
        headers: {
          "User-Agent": BROWSER_HEADERS["User-Agent"],
          "X-IG-App-ID": "936619743392459",
          "X-Requested-With": "XMLHttpRequest",
          Referer: "https://www.instagram.com/",
          Accept: "application/json"
        }
      }
    );

    const user = apiRes.data?.data?.user;
    if (apiRes.status === 200 && user && user.username) {
      return {
        name: "Instagram",
        url: `https://www.instagram.com/${encodeURIComponent(user.username)}/`,
        exists: true,
        matchedHandle: user.username,
        category: "Social",
        status: apiRes.status,
        latencyMs: Date.now() - start,
        title: user.full_name ? `${user.full_name} (@${user.username})` : `@${user.username}`,
        bio: typeof user.biography === "string" && user.biography ? user.biography.slice(0, 200) : undefined,
        avatar: sanitizeHttpUrl(user.profile_pic_url_hd || user.profile_pic_url)
      };
    }

    if (apiRes.status === 404) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        category: "Social",
        status: 404,
        latencyMs: Date.now() - start
      };
    }
  } catch {
    // Fallback to OpenGraph profile probe
  }

  // 2. Fallback: Profile HTML OpenGraph check
  try {
    const res = await axios.get(profileUrl, {
      timeout: 6500,
      maxRedirects: 4,
      validateStatus: () => true,
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });

    const content = typeof res.data === "string" ? res.data : "";
    const lower = content.toLowerCase();
    const finalUrl = res.request?.res?.responseUrl ? String(res.request.res.responseUrl) : profileUrl;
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

    if (
      res.status === 404 ||
      lower.includes("page not found") ||
      lower.includes("halaman ini tidak tersedia") ||
      lower.includes("sorry, this page isn't available")
    ) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        category: "Social",
        status: res.status === 200 ? 404 : res.status,
        latencyMs: Date.now() - start
      };
    }

    const isLoginWalled =
      finalUrl.toLowerCase().includes("accounts/login") ||
      res.status === 401 ||
      res.status === 403 ||
      res.status === 429 ||
      res.status === 302 ||
      lower.includes("login • instagram");

    if (isLoginWalled) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        blocked: true,
        matchedHandle: handle,
        note: "Dibatasi login wall Instagram dari IP server — verifikasi manual atau via Google",
        category: "Social",
        status: res.status,
        latencyMs: Date.now() - start
      };
    }
  } catch {
    // Fall through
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

async function probeGitHub(plan: HandlePlan): Promise<UsernameScanResult> {
  const start = Date.now();
  // 1. Check direct handle variants via GitHub REST API
  for (const handle of plan.noDotHandles.slice(0, 3)) {
    try {
      const res = await axios.get(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
        timeout: 6000,
        validateStatus: () => true,
        headers: {
          "User-Agent": "JST-OSINT-Scanner",
          Accept: "application/vnd.github+json"
        }
      });
      if (res.status === 200 && res.data?.login) {
        return {
          name: "GitHub",
          url: sanitizeHttpUrl(res.data.html_url) || `https://github.com/${encodeURIComponent(res.data.login)}`,
          exists: true,
          matchedHandle: res.data.login,
          category: "Developer",
          status: 200,
          latencyMs: Date.now() - start,
          title: res.data.name ? `${res.data.name} (@${res.data.login})` : res.data.login,
          bio: res.data.bio || `${res.data.public_repos ?? 0} repos • ${res.data.followers ?? 0} followers`,
          avatar: sanitizeHttpUrl(res.data.avatar_url)
        };
      }
    } catch {
      // continue
    }
  }

  // 2. If user searched a full name with spaces, search GitHub users by full name!
  if (plan.hasSpaces) {
    try {
      const searchRes = await axios.get(
        `https://api.github.com/search/users?q=${encodeURIComponent(plan.fullName)}&per_page=1`,
        {
          timeout: 6000,
          validateStatus: () => true,
          headers: {
            "User-Agent": "JST-OSINT-Scanner",
            Accept: "application/vnd.github+json"
          }
        }
      );
      const topUser = searchRes.data?.items?.[0];
      if (searchRes.status === 200 && topUser?.login) {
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

  const fallbackHandle = plan.noDotHandles[0] || plan.fullName;
  return {
    name: "GitHub",
    url: `https://github.com/${encodeURIComponent(fallbackHandle)}`,
    exists: false,
    category: "Developer",
    status: 404,
    latencyMs: Date.now() - start
  };
}

interface SiteDefinition {
  name: string;
  category: string;
  handleGroup?: "general" | "noDot" | "subdomain";
  buildUrl: (encoded: string, rawHandle: string) => string;
  buildDisplayUrl?: (encoded: string, rawHandle: string) => string;
  type: "status" | "json" | "text" | "custom";
  errorText?: string;
  check?: (
    res: any,
    content: string,
    finalUrl: string,
    handle: string
  ) => boolean | { exists: boolean; blocked?: boolean; note?: string };
}

export async function scanUsernameSites(rawUsername: string): Promise<UsernameScanResult[]> {
  const plan = buildHandlePlan(rawUsername);
  if (plan.generalHandles.length === 0) return [];

  const sites: SiteDefinition[] = [
    {
      name: "TikTok",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://www.tiktok.com/@${e}`,
      type: "custom",
      check: (res, content, finalUrl) => {
        const lower = content.toLowerCase();
        if (lower.includes("couldn't find this account") || lower.includes("page not available")) {
          return false;
        }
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
        if (lower.includes("this account doesn’t exist") || lower.includes("this account doesn't exist")) {
          return false;
        }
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
        if (content.includes("This page isn't available") || lower.includes("halaman ini tidak tersedia")) {
          return false;
        }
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
      check: (res, content) =>
        res.status === 200 &&
        !content.includes("404 Not Found") &&
        !content.includes("This page isn't available")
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
      check: (res, content) =>
        res.status === 200 &&
        !content.toLowerCase().includes("user not found") &&
        !content.toLowerCase().includes("page not found")
    },
    {
      name: "Spotify",
      category: "Media",
      handleGroup: "general",
      buildUrl: (e) => `https://open.spotify.com/user/${e}`,
      type: "status"
    },
    {
      name: "SoundCloud",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://soundcloud.com/${e}`,
      type: "status"
    },
    {
      name: "Quora",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.quora.com/profile/${e}`,
      type: "status"
    },
    {
      name: "LinkedIn",
      category: "Social",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.linkedin.com/in/${e}/`,
      type: "custom",
      check: (res, _content, finalUrl) => {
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
      check: (res, content, _finalUrl, handle) =>
        res.status === 200 && content.toLowerCase().includes(`"${handle.toLowerCase()}"`)
    },
    {
      name: "Wikipedia",
      category: "Community",
      handleGroup: "general",
      buildUrl: (e) => `https://en.wikipedia.org/wiki/User:${e}`,
      type: "status"
    },
    {
      name: "Snapchat",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://www.snapchat.com/add/${e}`,
      type: "status"
    },
    {
      name: "Behance",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.behance.net/${e}`,
      type: "status"
    },
    {
      name: "Dribbble",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://dribbble.com/${e}`,
      type: "status"
    },
    {
      name: "Linktree",
      category: "Social",
      handleGroup: "general",
      buildUrl: (e) => `https://linktr.ee/${e}`,
      type: "custom",
      check: (res, content) =>
        res.status === 200 && !content.toLowerCase().includes("the page you’re looking for doesn’t exist")
    },
    {
      name: "Roblox",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.roblox.com/user.aspx?username=${e}`,
      type: "status"
    },
    {
      name: "Wattpad",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.wattpad.com/user/${e}`,
      type: "status"
    },
    {
      name: "Medium",
      category: "Community",
      handleGroup: "general",
      buildUrl: (e) => `https://medium.com/@${e}`,
      type: "custom",
      check: (res, content) => res.status === 200 && !content.includes("404")
    },
    {
      name: "Dev.to",
      category: "Developer",
      handleGroup: "noDot",
      buildUrl: (e) => `https://dev.to/${e}`,
      type: "status"
    },
    {
      name: "HackerNews",
      category: "Developer",
      handleGroup: "noDot",
      buildUrl: (e) => `https://news.ycombinator.com/user?id=${e}`,
      type: "text",
      errorText: "No such user"
    },
    {
      name: "WordPress",
      category: "Community",
      handleGroup: "subdomain",
      buildUrl: (e) => `https://${e}.wordpress.com/`,
      type: "custom",
      check: (res, content) =>
        res.status === 200 && !content.toLowerCase().includes("doesn’t exist") && !content.toLowerCase().includes("doesn't exist")
    },
    {
      name: "Blogger",
      category: "Community",
      handleGroup: "subdomain",
      buildUrl: (e) => `https://${e}.blogspot.com/`,
      type: "status"
    },
    {
      name: "Tumblr",
      category: "Social",
      handleGroup: "subdomain",
      buildUrl: (e) => `https://${e}.tumblr.com/`,
      type: "status"
    },
    {
      name: "Tokopedia",
      category: "Commerce",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.tokopedia.com/${e}`,
      type: "status"
    },
    {
      name: "Bukalapak",
      category: "Commerce",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.bukalapak.com/u/${e}`,
      type: "status"
    },
    {
      name: "Kaskus",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.kaskus.co.id/profile/${e}`,
      type: "custom",
      check: (res, content) => {
        const lower = content.toLowerCase();
        return res.status === 200 && !lower.includes("halaman tidak ditemukan") && !lower.includes("not found");
      }
    },
    {
      name: "GitLab",
      category: "Developer",
      handleGroup: "noDot",
      buildUrl: (e) => `https://gitlab.com/${e}`,
      type: "status"
    },
    {
      name: "Steam",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://steamcommunity.com/id/${e}`,
      type: "custom",
      check: (res, content) =>
        res.status === 200 && !content.includes("The specified profile could not be found")
    },
    {
      name: "MyAnimeList",
      category: "Community",
      handleGroup: "noDot",
      buildUrl: (e) => `https://myanimelist.net/profile/${e}`,
      type: "status"
    },
    {
      name: "Last.fm",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.last.fm/user/${e}`,
      type: "status"
    },
    {
      name: "DeviantArt",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.deviantart.com/${e}`,
      type: "status"
    },
    {
      name: "Vimeo",
      category: "Media",
      handleGroup: "noDot",
      buildUrl: (e) => `https://vimeo.com/${e}`,
      type: "status"
    },
    {
      name: "Patreon",
      category: "Commerce",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.patreon.com/${e}`,
      type: "status"
    },
    {
      name: "Fiverr",
      category: "Commerce",
      handleGroup: "noDot",
      buildUrl: (e) => `https://www.fiverr.com/${e}`,
      type: "status"
    },
    {
      name: "Flickr",
      category: "Media",
      handleGroup: "general",
      buildUrl: (e) => `https://www.flickr.com/people/${e}/`,
      type: "status"
    }
  ];

  const probeSingle = async (site: SiteDefinition, handle: string): Promise<UsernameScanResult> => {
    const start = Date.now();
    const encoded = encodeURIComponent(handle);
    const targetUrl = site.buildUrl(encoded, handle);
    const displayUrl = site.buildDisplayUrl ? site.buildDisplayUrl(encoded, handle) : targetUrl;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8500);

      const response = await axios.get(targetUrl, {
        signal: controller.signal,
        headers: BROWSER_HEADERS,
        maxRedirects: 5,
        validateStatus: (status) => status < 500 || status === 999
      });
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - start;

      let exists = false;
      let blocked = false;
      let note: string | undefined;

      const content = typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
      const finalUrl = response.request?.res?.responseUrl ? response.request.res.responseUrl.toString() : targetUrl;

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
        exists = response.status === 200 && !response.data?.error;
      } else if (site.type === "text") {
        exists = response.status === 200 && !content.includes(site.errorText || "");
      } else if (site.type === "custom" && site.check) {
        const resCheck = site.check(response, content, finalUrl, handle);
        if (typeof resCheck === "boolean") {
          exists = resCheck;
        } else {
          exists = resCheck.exists;
          blocked = Boolean(resCheck.blocked);
          note = resCheck.note;
        }
      }

      let title: string | undefined;
      let bio: string | undefined;
      let avatar: string | undefined;

      if (exists) {
        if (site.name === "Reddit" && response.data?.data) {
          const rd = response.data.data;
          title = rd.subreddit?.title || rd.name;
          bio = rd.subreddit?.public_description || (typeof rd.total_karma === "number" ? `Karma: ${rd.total_karma}` : undefined);
          avatar = sanitizeHttpUrl(rd.icon_img?.split("?")[0]);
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

  const scanSiteWithVariants = async (site: SiteDefinition): Promise<UsernameScanResult> => {
    const candidates =
      site.handleGroup === "subdomain"
        ? plan.subdomainHandles
        : site.handleGroup === "noDot"
        ? plan.noDotHandles
        : plan.generalHandles;

    const toCheck = candidates.slice(0, plan.hasSpaces ? 3 : 1);
    let lastResult: UsernameScanResult | null = null;

    for (const handle of toCheck) {
      const res = await probeSingle(site, handle);
      if (res.exists) return res;
      if (!lastResult || (res.blocked && !lastResult.blocked)) {
        lastResult = res;
      }
    }

    return (
      lastResult || {
        name: site.name,
        url: site.buildUrl(encodeURIComponent(plan.generalHandles[0]), plan.generalHandles[0]),
        exists: false,
        category: site.category
      }
    );
  };

  const scanInstagramVariants = async (): Promise<UsernameScanResult> => {
    const candidates = plan.generalHandles.slice(0, plan.hasSpaces ? 3 : 1);
    let lastRes: UsernameScanResult | null = null;
    for (const handle of candidates) {
      const res = await probeInstagramHandle(handle);
      if (res.exists) return res;
      if (!lastRes || (res.blocked && !lastRes.blocked)) {
        lastRes = res;
      }
    }
    return lastRes!;
  };

  const [instagramRes, githubRes, ...otherResults] = await Promise.all([
    scanInstagramVariants(),
    probeGitHub(plan),
    ...sites.map(scanSiteWithVariants)
  ]);

  return [instagramRes, githubRes, ...otherResults];
}
