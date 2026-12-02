var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// api/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => index_default
});
module.exports = __toCommonJS(index_exports);
var import_express = __toESM(require("express"), 1);
var import_path2 = __toESM(require("path"), 1);
var import_axios2 = __toESM(require("axios"), 1);
var import_dns2 = __toESM(require("dns"), 1);
var import_net2 = __toESM(require("net"), 1);
var import_tls = __toESM(require("tls"), 1);
var import_cors = __toESM(require("cors"), 1);
var import_util2 = require("util");
var import_crypto = __toESM(require("crypto"), 1);

// api/whatsapp.ts
var import_whatsapp_web = __toESM(require("whatsapp-web.js"), 1);
var import_qrcode = __toESM(require("qrcode"), 1);

// api/osint.ts
var import_axios = __toESM(require("axios"), 1);
var import_dns = __toESM(require("dns"), 1);
var import_net = __toESM(require("net"), 1);
var import_util = require("util");
var lookupAll = (0, import_util.promisify)(import_dns.default.lookup);
function isPrivateOrReservedIp(ip) {
  if (import_net.default.isIPv4(ip)) {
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
  if (import_net.default.isIPv6(ip)) {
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
async function resolvePublicDomain(domain) {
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
function sanitizeHttpUrl(raw) {
  if (!raw || typeof raw !== "string") return void 0;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return void 0;
  }
  return void 0;
}
function decodeHtmlEntities(str) {
  return str.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").trim();
}
function extractMeta(content, prop) {
  const regex1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i");
  const regex2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, "i");
  const match = content.match(regex1) || content.match(regex2);
  return match?.[1] ? decodeHtmlEntities(match[1]).slice(0, 220) : void 0;
}
function extractTitle(content) {
  const ogTitle = extractMeta(content, "og:title");
  if (ogTitle) return ogTitle;
  const match = content.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1] ? decodeHtmlEntities(match[1]).slice(0, 120) : void 0;
}
function buildHandlePlan(rawInput) {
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
  const tokens = normalized.toLowerCase().split(/\s+/).map((t) => t.replace(/[^a-z0-9]/g, "")).filter(Boolean);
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
  const dedupe = (list) => Array.from(new Set(list.filter(Boolean)));
  return {
    hasSpaces: true,
    fullName: normalized,
    generalHandles: dedupe([joined, dotted, underscored, dashed]),
    noDotHandles: dedupe([joined, underscored, dashed]),
    subdomainHandles: dedupe([joined, dashed])
  };
}
var BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
};
async function probeInstagramHandle(handle) {
  const start = Date.now();
  const encoded = encodeURIComponent(handle);
  const profileUrl = `https://www.instagram.com/${encoded}/`;
  try {
    const apiRes = await import_axios.default.get(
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
        bio: typeof user.biography === "string" && user.biography ? user.biography.slice(0, 200) : void 0,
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
  }
  try {
    const res = await import_axios.default.get(profileUrl, {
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
    const hasProfileMarkers = Boolean(ogTitle && ogTitle.toLowerCase().includes(`(@${handle.toLowerCase()})`)) || Boolean(ogDesc && /followers|pengikut|posts|kiriman/i.test(ogDesc));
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
    if (res.status === 404 || lower.includes("page not found") || lower.includes("halaman ini tidak tersedia") || lower.includes("sorry, this page isn't available")) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        category: "Social",
        status: res.status === 200 ? 404 : res.status,
        latencyMs: Date.now() - start
      };
    }
    const isLoginWalled = finalUrl.toLowerCase().includes("accounts/login") || res.status === 401 || res.status === 403 || res.status === 429 || res.status === 302 || lower.includes("login \u2022 instagram");
    if (isLoginWalled) {
      return {
        name: "Instagram",
        url: profileUrl,
        exists: false,
        blocked: true,
        matchedHandle: handle,
        note: "Dibatasi login wall Instagram dari IP server \u2014 verifikasi manual atau via Google",
        category: "Social",
        status: res.status,
        latencyMs: Date.now() - start
      };
    }
  } catch {
  }
  return {
    name: "Instagram",
    url: profileUrl,
    exists: false,
    blocked: true,
    matchedHandle: handle,
    note: "Koneksi Instagram dibatasi/timeout \u2014 cek langsung atau via Google",
    category: "Social",
    latencyMs: Date.now() - start
  };
}
async function probeGitHub(plan) {
  const start = Date.now();
  for (const handle of plan.noDotHandles.slice(0, 3)) {
    try {
      const res = await import_axios.default.get(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
        timeout: 6e3,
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
          bio: res.data.bio || `${res.data.public_repos ?? 0} repos \u2022 ${res.data.followers ?? 0} followers`,
          avatar: sanitizeHttpUrl(res.data.avatar_url)
        };
      }
    } catch {
    }
  }
  if (plan.hasSpaces) {
    try {
      const searchRes = await import_axios.default.get(
        `https://api.github.com/search/users?q=${encodeURIComponent(plan.fullName)}&per_page=1`,
        {
          timeout: 6e3,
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
async function scanUsernameSites(rawUsername) {
  const plan = buildHandlePlan(rawUsername);
  if (plan.generalHandles.length === 0) return [];
  const sites = [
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
        if (lower.includes("this account doesn\u2019t exist") || lower.includes("this account doesn't exist")) {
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
      check: (res, content) => res.status === 200 && !content.includes("404 Not Found") && !content.includes("This page isn't available")
    },
    {
      name: "Telegram",
      category: "Social",
      handleGroup: "noDot",
      buildUrl: (e) => `https://t.me/${e}`,
      type: "custom",
      check: (res, content) => res.status === 200 && !content.includes('<meta property="og:title" content="Telegram: Contact">') && (content.includes("tgme_page_title") || content.includes("tgme_page_extra"))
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
          return { exists: false, blocked: true, note: "Authwall LinkedIn \u2014 cek via Google Dork" };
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
      check: (res, content, _finalUrl, handle) => res.status === 200 && content.toLowerCase().includes(`"${handle.toLowerCase()}"`)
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
      check: (res, content) => res.status === 200 && !content.toLowerCase().includes("the page you\u2019re looking for doesn\u2019t exist")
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
      check: (res, content) => res.status === 200 && !content.toLowerCase().includes("doesn\u2019t exist") && !content.toLowerCase().includes("doesn't exist")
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
      check: (res, content) => res.status === 200 && !content.includes("The specified profile could not be found")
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
  const probeSingle = async (site, handle) => {
    const start = Date.now();
    const encoded = encodeURIComponent(handle);
    const targetUrl = site.buildUrl(encoded, handle);
    const displayUrl = site.buildDisplayUrl ? site.buildDisplayUrl(encoded, handle) : targetUrl;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8500);
      const response = await import_axios.default.get(targetUrl, {
        signal: controller.signal,
        headers: BROWSER_HEADERS,
        maxRedirects: 5,
        validateStatus: (status) => status < 500 || status === 999
      });
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - start;
      let exists = false;
      let blocked = false;
      let note;
      const content = typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
      const finalUrl = response.request?.res?.responseUrl ? response.request.res.responseUrl.toString() : targetUrl;
      if (site.type === "status") {
        exists = response.status === 200;
        if (exists && finalUrl !== targetUrl && !finalUrl.toLowerCase().includes(handle.toLowerCase()) && !finalUrl.toLowerCase().includes(encoded.toLowerCase())) {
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
      let title;
      let bio;
      let avatar;
      if (exists) {
        if (site.name === "Reddit" && response.data?.data) {
          const rd = response.data.data;
          title = rd.subreddit?.title || rd.name;
          bio = rd.subreddit?.public_description || (typeof rd.total_karma === "number" ? `Karma: ${rd.total_karma}` : void 0);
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
  const scanSiteWithVariants = async (site) => {
    const candidates = site.handleGroup === "subdomain" ? plan.subdomainHandles : site.handleGroup === "noDot" ? plan.noDotHandles : plan.generalHandles;
    const toCheck = candidates.slice(0, plan.hasSpaces ? 3 : 1);
    let lastResult = null;
    for (const handle of toCheck) {
      const res = await probeSingle(site, handle);
      if (res.exists) return res;
      if (!lastResult || res.blocked && !lastResult.blocked) {
        lastResult = res;
      }
    }
    return lastResult || {
      name: site.name,
      url: site.buildUrl(encodeURIComponent(plan.generalHandles[0]), plan.generalHandles[0]),
      exists: false,
      category: site.category
    };
  };
  const scanInstagramVariants = async () => {
    const candidates = plan.generalHandles.slice(0, plan.hasSpaces ? 3 : 1);
    let lastRes = null;
    for (const handle of candidates) {
      const res = await probeInstagramHandle(handle);
      if (res.exists) return res;
      if (!lastRes || res.blocked && !lastRes.blocked) {
        lastRes = res;
      }
    }
    return lastRes;
  };
  const [instagramRes, githubRes, ...otherResults] = await Promise.all([
    scanInstagramVariants(),
    probeGitHub(plan),
    ...sites.map(scanSiteWithVariants)
  ]);
  return [instagramRes, githubRes, ...otherResults];
}

// api/whatsapp.ts
var { Client, LocalAuth } = import_whatsapp_web.default;
var qrCodeDataUrl = null;
var botStatus = "DISCONNECTED";
var botError = null;
var client = null;
var initWhatsApp = () => {
  if (client) return;
  botStatus = "INITIALIZING";
  botError = null;
  const instance = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-accelerated-2d-canvas",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu"
      ]
    }
  });
  client = instance;
  instance.on("qr", async (qr) => {
    console.log("[WhatsApp] QR Code received.");
    botStatus = "QR_READY";
    botError = null;
    qrCodeDataUrl = await import_qrcode.default.toDataURL(qr);
  });
  instance.on("ready", () => {
    console.log("[WhatsApp] Bot is READY!");
    botStatus = "READY";
    botError = null;
    qrCodeDataUrl = null;
  });
  instance.on("authenticated", () => {
    console.log("[WhatsApp] Authenticated successfully!");
    botStatus = "AUTHENTICATED";
    botError = null;
  });
  instance.on("auth_failure", (msg) => {
    console.error("[WhatsApp] Authentication failure", msg);
    botStatus = "ERROR";
    botError = "Authentication Failure: " + msg;
  });
  instance.on("disconnected", (reason) => {
    console.log("[WhatsApp] Client was logged out", reason);
    botStatus = "DISCONNECTED";
    botError = null;
    qrCodeDataUrl = null;
    if (client === instance) {
      client = null;
    }
    instance.destroy().catch(() => {
    });
  });
  instance.on("message", async (msg) => {
    const body = (msg.body || "").trim();
    if (!body.toLowerCase().startsWith("!osint")) return;
    const username = body.slice(6).trim();
    const chat = await msg.getChat();
    if (!username) {
      await msg.reply("\u26A0\uFE0F Gunakan format: *!osint <username>*\nContoh: !osint anonym_jkt48");
      return;
    }
    const readDelay = Math.floor(Math.random() * 1500) + 1500;
    await new Promise((resolve) => setTimeout(resolve, readDelay));
    await chat.sendStateTyping();
    const typingDelay = Math.floor(Math.random() * 2e3) + 2e3;
    await new Promise((resolve) => setTimeout(resolve, typingDelay));
    try {
      await chat.sendMessage(
        `\u23F3 Mencari jejak digital untuk username: *${username}*...
Harap tunggu sebentar, proses memakan waktu 10-15 detik. (Anti-Ban Delay Active)`
      );
      const results = await scanUsernameSites(username);
      const found = results.filter((r) => r.exists);
      await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 2e3) + 2500));
      await chat.sendStateTyping();
      await new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 1500) + 1500));
      let replyText = `\u{1F3AF} *OSINT Report untuk: ${username}*

`;
      if (found.length > 0) {
        replyText += `\u2705 Ditemukan di ${found.length} situs:
`;
        found.forEach((site) => {
          replyText += `- ${site.name}: ${site.url}
`;
        });
      } else {
        replyText += `\u274C Tidak ditemukan di platform utama.`;
      }
      replyText += `

_Powered by JST-OSINT_`;
      await msg.reply(replyText);
    } catch (error) {
      console.error("[WhatsApp] OSINT error:", error);
      await chat.sendStateTyping();
      await msg.reply(`\u274C Terjadi kesalahan saat melakukan pencarian.`);
    }
  });
  instance.initialize().catch((err) => {
    console.error("[WhatsApp] Initialization failed:", err);
    botStatus = "ERROR";
    botError = err instanceof Error ? err.message : String(err);
    if (client === instance) {
      client = null;
    }
    instance.destroy().catch(() => {
    });
  });
};
var getBotStatus = () => {
  return { status: botStatus, qr: qrCodeDataUrl, error: botError };
};
var resetBot = async () => {
  botStatus = "DISCONNECTED";
  botError = null;
  qrCodeDataUrl = null;
  const activeClient = client;
  client = null;
  if (activeClient) {
    await activeClient.destroy().catch(() => {
    });
  }
};

// api/telegram.ts
var import_node_telegram_bot_api = __toESM(require("node-telegram-bot-api"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);
var bot = null;
var botStatus2 = "DISCONNECTED";
var botError2 = null;
var botUsername = null;
var initInProgress = false;
var TOKEN_FILE = import_path.default.join(process.cwd(), ".telegram_token");
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function stopCurrentBot() {
  if (!bot) return;
  const activeBot = bot;
  bot = null;
  try {
    await activeBot.stopPolling({ cancel: true, reason: "Bot stopped or restarted" });
  } catch (err) {
    console.error("[Telegram] Error stopping polling:", err);
  }
  activeBot.removeAllListeners();
}
var initTelegramBot = async (token) => {
  if (initInProgress) {
    return { success: false, error: "Inisialisasi bot sedang berlangsung, coba sesaat lagi." };
  }
  initInProgress = true;
  try {
    await stopCurrentBot();
    let finalToken = (token || process.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!finalToken && import_fs.default.existsSync(TOKEN_FILE)) {
      try {
        finalToken = import_fs.default.readFileSync(TOKEN_FILE, "utf-8").trim();
      } catch (err) {
        console.error("[Telegram] Failed to read token file", err);
      }
    }
    if (!finalToken) {
      botStatus2 = "DISCONNECTED";
      botError2 = null;
      botUsername = null;
      return { success: false, error: "Token bot belum dikonfigurasi." };
    }
    const instance = new import_node_telegram_bot_api.default(finalToken, { polling: { autoStart: false } });
    instance.on("error", (error) => {
      console.error("[Telegram] Bot error:", error);
    });
    instance.on("polling_error", async (error) => {
      const msg = error?.message || String(error);
      console.error("[Telegram] Polling error:", msg);
      if (msg.includes("401") || msg.includes("404") || msg.toLowerCase().includes("unauthorized")) {
        botStatus2 = "ERROR";
        botError2 = "Token bot tidak valid atau telah dicabut (401/404).";
        botUsername = null;
        if (bot === instance) {
          await stopCurrentBot();
        }
      }
    });
    const sendMenu = async (chatId) => {
      const menuMessage = `\u{1F6E1}\uFE0F <b>JST-OSINT Telegram Bot</b> \u{1F6E1}\uFE0F

Selamat datang di layanan <b>JakartaSecTeam OSINT Bot</b>.

<b>Perintah yang tersedia:</b>
\u2022 /osint &lt;username&gt; \u2014 Lacak jejak digital username
\u2022 /ping \u2014 Cek status server &amp; bot
\u2022 /menu \u2014 Tampilkan menu perintah ini

Contoh: <code>/osint anonym_jkt48</code>`;
      try {
        await instance.sendMessage(chatId, menuMessage, { parse_mode: "HTML" });
      } catch (err) {
        console.error("[Telegram] Failed to send menu:", err);
      }
    };
    instance.onText(/^\/start(?:@\w+)?(?:\s|$)/i, async (msg) => {
      await sendMenu(msg.chat.id);
    });
    instance.onText(/^\/(?:help|menu)(?:@\w+)?(?:\s|$)/i, async (msg) => {
      await sendMenu(msg.chat.id);
    });
    instance.onText(/^\/ping(?:@\w+)?(?:\s|$)/i, async (msg) => {
      try {
        await instance.sendMessage(msg.chat.id, "\u2705 Server JST-OSINT Online dan Siap!");
      } catch (err) {
        console.error("[Telegram] Failed to send ping reply:", err);
      }
    });
    instance.onText(/^\/osint(?:@\w+)?(?:\s+(.*))?$/is, async (msg, match) => {
      const chatId = msg.chat.id;
      const username = match?.[1]?.trim() || "";
      if (!username) {
        try {
          await instance.sendMessage(
            chatId,
            "\u26A0\uFE0F Mohon masukkan username target.\nContoh: <code>/osint anonym_jkt48</code>",
            { parse_mode: "HTML" }
          );
        } catch (err) {
          console.error("[Telegram] Failed to send usage prompt:", err);
        }
        return;
      }
      try {
        await instance.sendMessage(
          chatId,
          `\u23F3 Mencari jejak digital untuk username: <b>${escapeHtml(username)}</b>...
Mohon tunggu 10-15 detik.`,
          { parse_mode: "HTML" }
        );
      } catch (err) {
        console.error("[Telegram] Failed to send searching status:", err);
      }
      try {
        const results = await scanUsernameSites(username);
        const found = results.filter((r) => r.exists);
        let replyText = `\u{1F3AF} <b>OSINT Report untuk: ${escapeHtml(username)}</b>

`;
        if (found.length > 0) {
          replyText += `\u2705 Ditemukan di <b>${found.length}</b> dari ${results.length} situs:
`;
          for (const site of found) {
            const line = `\u2022 <a href="${escapeHtml(site.url)}">${escapeHtml(site.name)}</a>
`;
            if (replyText.length + line.length > 3900) {
              replyText += `...dan lainnya.
`;
              break;
            }
            replyText += line;
          }
        } else {
          replyText += `\u274C Tidak ditemukan di platform utama.`;
        }
        replyText += `
<i>Powered by JST-OSINT</i>`;
        await instance.sendMessage(chatId, replyText, {
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true }
        });
      } catch (error) {
        console.error("[Telegram] OSINT scan error:", error);
        try {
          await instance.sendMessage(chatId, "\u274C Terjadi kesalahan saat melakukan pemindaian OSINT.");
        } catch (sendErr) {
          console.error("[Telegram] Failed to send error message:", sendErr);
        }
      }
    });
    const me = await instance.getMe();
    await instance.deleteWebhook({ drop_pending_updates: false }).catch(() => {
    });
    bot = instance;
    botUsername = me.username ?? null;
    botStatus2 = "RUNNING";
    botError2 = null;
    await instance.startPolling();
    instance.setMyCommands([
      { command: "start", description: "Tampilkan menu utama bot" },
      { command: "osint", description: "Lacak jejak digital username" },
      { command: "ping", description: "Cek status server OSINT" },
      { command: "menu", description: "Tampilkan daftar perintah" }
    ]).catch(() => {
    });
    try {
      import_fs.default.writeFileSync(TOKEN_FILE, finalToken);
    } catch (err) {
      console.error("[Telegram] Failed to write token file", err);
    }
    console.log(`[Telegram] Bot @${botUsername ?? "unknown"} initialized and polling.`);
    return { success: true, botUsername };
  } catch (error) {
    console.error("[Telegram] Initialization failed:", error);
    const errMsg = error?.message || String(error);
    botStatus2 = "ERROR";
    botError2 = errMsg.includes("401") ? "Token bot tidak valid (401 Unauthorized)." : errMsg;
    botUsername = null;
    await stopCurrentBot();
    return { success: false, error: botError2 };
  } finally {
    initInProgress = false;
  }
};
var getTelegramBotStatus = () => {
  return { status: botStatus2, error: botError2, username: botUsername };
};
var resetTelegramBot = async () => {
  botStatus2 = "DISCONNECTED";
  botError2 = null;
  botUsername = null;
  await stopCurrentBot();
  if (import_fs.default.existsSync(TOKEN_FILE)) {
    try {
      import_fs.default.unlinkSync(TOKEN_FILE);
    } catch (err) {
      console.error("[Telegram] Failed to delete token file", err);
    }
  }
};

// api/index.ts
var app = (0, import_express.default)();
var PORT = Number(process.env.PORT) || 3e3;
var resolveMxAsync = (0, import_util2.promisify)(import_dns2.default.resolveMx);
var reverseDnsAsync = (0, import_util2.promisify)(import_dns2.default.reverse);
var resolve4Async = (0, import_util2.promisify)(import_dns2.default.resolve4);
app.use(import_express.default.json());
app.use(
  (0, import_cors.default)({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use((req, _res, next) => {
  console.log(`[DEBUG] Backend received: ${req.method} ${req.url}`);
  next();
});
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.get("/api/whatsapp/status", (_req, res) => {
  res.json(getBotStatus());
});
app.post("/api/whatsapp/start", (_req, res) => {
  initWhatsApp();
  res.json({ success: true, message: "WhatsApp bot initializing..." });
});
app.post("/api/whatsapp/reset", async (_req, res) => {
  await resetBot();
  res.json({ success: true, message: "WhatsApp bot stopped/reset." });
});
app.get("/api/telegram/status", (_req, res) => {
  res.json(getTelegramBotStatus());
});
app.post("/api/telegram/start", async (req, res) => {
  const { token } = req.body ?? {};
  if (!token || typeof token !== "string" || !token.trim()) {
    return res.status(400).json({ success: false, error: "Token bot wajib diisi." });
  }
  const result = await initTelegramBot(token);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error || "Gagal memulai bot Telegram." });
  }
  res.json({
    success: true,
    message: "Telegram bot active.",
    botUsername: result.botUsername
  });
});
app.post("/api/telegram/reset", async (_req, res) => {
  await resetTelegramBot();
  res.json({ success: true, message: "Telegram bot stopped/reset." });
});
function sanitizeDomain(raw) {
  return raw.trim().replace(/^https?:\/\//i, "").split("/")[0].split("?")[0].split(":")[0].toLowerCase();
}
function probePort(ip, port, timeoutMs = 1200) {
  const serviceMap = {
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
  return new Promise((resolve) => {
    const socket = new import_net2.default.Socket();
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ port, service: serviceMap[port] || "TCP", open });
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, ip);
  });
}
async function checkDnsBlacklists(ip) {
  if (!import_net2.default.isIPv4(ip) || isPrivateOrReservedIp(ip)) return [];
  const reversed = ip.split(".").reverse().join(".");
  const zones = [
    { zone: "zen.spamhaus.org", name: "Spamhaus ZEN" },
    { zone: "bl.spamcop.net", name: "SpamCop" },
    { zone: "b.barracudacentral.org", name: "Barracuda" }
  ];
  return Promise.all(
    zones.map(async (item) => {
      try {
        const result = await Promise.race([
          resolve4Async(`${reversed}.${item.zone}`),
          new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2e3))
        ]);
        return { provider: item.name, listed: Array.isArray(result) && result.length > 0 };
      } catch {
        return { provider: item.name, listed: false };
      }
    })
  );
}
app.post("/api/osint/username", async (req, res) => {
  const { username } = req.body ?? {};
  if (!username || typeof username !== "string" || !username.trim()) {
    return res.status(400).json({ error: "Username is required" });
  }
  const results = await scanUsernameSites(username);
  res.json(results);
});
app.get("/api/osint/ip/:ip", async (req, res) => {
  const ip = req.params.ip.trim();
  if (!import_net2.default.isIP(ip)) {
    return res.status(400).json({ error: "INVALID_IP_FORMAT" });
  }
  const isPublic = !isPrivateOrReservedIp(ip);
  const encodedIp = encodeURIComponent(ip);
  try {
    const [geoPrimary, geoFallback, reverseDns, blacklists, openPorts] = await Promise.allSettled([
      import_axios2.default.get(`https://ipapi.co/${encodedIp}/json/`, { timeout: 5e3 }),
      import_axios2.default.get(
        `http://ip-api.com/json/${encodedIp}?fields=status,message,continent,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,asname,reverse,mobile,proxy,hosting,query`,
        { timeout: 4e3 }
      ),
      isPublic ? reverseDnsAsync(ip) : Promise.resolve([]),
      isPublic ? checkDnsBlacklists(ip) : Promise.resolve([]),
      isPublic ? Promise.all([21, 22, 25, 53, 80, 443, 3306, 3389, 8080].map((p) => probePort(ip, p))) : Promise.resolve([])
    ]);
    const pData = geoPrimary.status === "fulfilled" && !geoPrimary.value.data?.error ? geoPrimary.value.data : null;
    const fData = geoFallback.status === "fulfilled" && geoFallback.value.data?.status === "success" ? geoFallback.value.data : null;
    if (!pData && !fData) {
      return res.status(502).json({ error: "NODE_CONN_TIMEOUT" });
    }
    const rdns = reverseDns.status === "fulfilled" && Array.isArray(reverseDns.value) ? reverseDns.value : [];
    if (rdns.length === 0 && fData?.reverse) {
      rdns.push(fData.reverse);
    }
    res.json({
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
      blacklists: blacklists.status === "fulfilled" ? blacklists.value : [],
      open_ports: openPorts.status === "fulfilled" ? openPorts.value : []
    });
  } catch {
    res.status(500).json({ error: "NODE_CONN_TIMEOUT" });
  }
});
app.get("/api/osint/dns/:domain", async (req, res) => {
  const domain = sanitizeDomain(req.params.domain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return res.status(400).json({ error: "INVALID_DOMAIN_FORMAT" });
  }
  try {
    const types = [
      "resolve4",
      "resolve6",
      "resolveMx",
      "resolveTxt",
      "resolveNs",
      "resolveCname"
    ];
    const results = await Promise.all(
      types.map(async (type) => {
        try {
          const resolver = (0, import_util2.promisify)(import_dns2.default[type]);
          const data = await resolver(domain);
          const typeLabel = type.replace("resolve", "").toUpperCase();
          if (Array.isArray(data)) {
            return data.map((val) => ({
              type: typeLabel === "4" ? "A" : typeLabel === "6" ? "AAAA" : typeLabel,
              value: typeof val === "string" ? val : JSON.stringify(val)
            }));
          }
          return [];
        } catch {
          return [];
        }
      })
    );
    const flatResults = results.flat();
    if (flatResults.length === 0) {
      const lookup = (0, import_util2.promisify)(import_dns2.default.lookup);
      const { address } = await lookup(domain);
      return res.json([{ type: "A", value: address }]);
    }
    res.json(flatResults);
  } catch {
    res.status(500).json({ error: "DNS_UNRESOLVABLE_OR_TIMEOUT" });
  }
});
app.get("/api/osint/whois/:domain", async (req, res) => {
  const domain = sanitizeDomain(req.params.domain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return res.status(400).json({ error: "INVALID_DOMAIN_FORMAT" });
  }
  const encodedDomain = encodeURIComponent(domain);
  const providers = [
    `https://rdap.org/domain/${encodedDomain}`,
    `https://whoisjs.com/api/v1/whois?domain=${encodedDomain}`
  ];
  for (const url of providers) {
    try {
      const response = await import_axios2.default.get(url, { timeout: 15e3 });
      if (response.data && Object.keys(response.data).length > 0) {
        return res.json(response.data);
      }
    } catch {
      continue;
    }
  }
  res.status(500).json({ error: "REGISTRY_TIMEOUT_OR_BLOCKED" });
});
function inspectTlsCertificate(domain, resolvedIp) {
  return new Promise((resolve) => {
    const socket = import_tls.default.connect(
      {
        host: resolvedIp,
        port: 443,
        servername: domain,
        rejectUnauthorized: false
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(true);
          const protocol = socket.getProtocol();
          const cipher = socket.getCipher();
          if (!cert || Object.keys(cert).length === 0) {
            socket.end();
            return resolve(null);
          }
          const validToDate = cert.valid_to ? new Date(cert.valid_to) : null;
          const daysRemaining = validToDate && !Number.isNaN(validToDate.getTime()) ? Math.floor((validToDate.getTime() - Date.now()) / (1e3 * 60 * 60 * 24)) : null;
          const sans = cert.subjectaltname ? cert.subjectaltname.split(",").map((s) => s.trim().replace(/^DNS:/i, "")).slice(0, 30) : [];
          socket.end();
          resolve({
            subject: cert.subject?.CN || domain,
            issuer: cert.issuer?.O || cert.issuer?.CN || "Unknown",
            validFrom: cert.valid_from || null,
            validTo: cert.valid_to || null,
            daysRemaining,
            authorized: socket.authorized,
            protocol: protocol || null,
            cipher: cipher?.name || null,
            serialNumber: cert.serialNumber || null,
            sans
          });
        } catch {
          socket.destroy();
          resolve(null);
        }
      }
    );
    socket.setTimeout(5e3);
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
    socket.on("error", () => {
      socket.destroy();
      resolve(null);
    });
  });
}
app.get("/api/osint/domain-intel/:domain", async (req, res) => {
  const domain = sanitizeDomain(req.params.domain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return res.status(400).json({ error: "INVALID_DOMAIN_FORMAT" });
  }
  const resolvedIp = await resolvePublicDomain(domain);
  if (!resolvedIp) {
    return res.status(400).json({ error: "DOMAIN_UNRESOLVABLE_OR_PRIVATE" });
  }
  const [sslRes, httpRes, crtRes, robotsRes, secTxtRes] = await Promise.allSettled([
    inspectTlsCertificate(domain, resolvedIp),
    import_axios2.default.get(`https://${domain}/`, {
      timeout: 6e3,
      maxRedirects: 3,
      validateStatus: () => true,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; JST-OSINT/1.0)" }
    }),
    import_axios2.default.get(`https://crt.sh/?q=${encodeURIComponent(`%.${domain}`)}&output=json`, {
      timeout: 8e3,
      headers: { Accept: "application/json" }
    }),
    import_axios2.default.get(`https://${domain}/robots.txt`, { timeout: 4e3, validateStatus: () => true }),
    import_axios2.default.get(`https://${domain}/.well-known/security.txt`, { timeout: 4e3, validateStatus: () => true })
  ]);
  let httpInfo = null;
  if (httpRes.status === "fulfilled") {
    const headers = httpRes.value.headers || {};
    const headerChecklist = [
      { key: "strict-transport-security", label: "HSTS", present: Boolean(headers["strict-transport-security"]), value: headers["strict-transport-security"] || null },
      { key: "content-security-policy", label: "CSP", present: Boolean(headers["content-security-policy"]), value: headers["content-security-policy"] || null },
      { key: "x-frame-options", label: "X-Frame-Options", present: Boolean(headers["x-frame-options"]), value: headers["x-frame-options"] || null },
      { key: "x-content-type-options", label: "X-Content-Type-Options", present: Boolean(headers["x-content-type-options"]), value: headers["x-content-type-options"] || null },
      { key: "referrer-policy", label: "Referrer-Policy", present: Boolean(headers["referrer-policy"]), value: headers["referrer-policy"] || null },
      { key: "permissions-policy", label: "Permissions-Policy", present: Boolean(headers["permissions-policy"]), value: headers["permissions-policy"] || null }
    ];
    const presentCount = headerChecklist.filter((h) => h.present).length;
    httpInfo = {
      statusCode: httpRes.value.status,
      finalUrl: httpRes.value.request?.res?.responseUrl || `https://${domain}/`,
      server: headers["server"] || null,
      poweredBy: headers["x-powered-by"] || null,
      securityScore: Math.round(presentCount / headerChecklist.length * 100),
      securityHeaders: headerChecklist
    };
  }
  let subdomains = [];
  if (crtRes.status === "fulfilled" && Array.isArray(crtRes.value.data)) {
    const subSet = /* @__PURE__ */ new Set();
    for (const entry of crtRes.value.data) {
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
  }
  let robotsDisallow = [];
  let sitemaps = [];
  if (robotsRes.status === "fulfilled" && robotsRes.value.status === 200 && typeof robotsRes.value.data === "string") {
    const lines = robotsRes.value.data.split(/\r?\n/);
    for (const line of lines) {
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
  const securityTxt = secTxtRes.status === "fulfilled" && secTxtRes.value.status === 200 && typeof secTxtRes.value.data === "string" && secTxtRes.value.data.toLowerCase().includes("contact:") ? secTxtRes.value.data.slice(0, 1e3) : null;
  res.json({
    domain,
    resolvedIp,
    ssl: sslRes.status === "fulfilled" ? sslRes.value : null,
    http: httpInfo,
    subdomains,
    robotsDisallow,
    sitemaps,
    securityTxt
  });
});
var DISPOSABLE_DOMAINS = /* @__PURE__ */ new Set([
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
function detectEmailProvider(domain, mxHosts) {
  const joined = [domain, ...mxHosts].join(" ").toLowerCase();
  if (joined.includes("google.com") || joined.includes("gmail.com") || joined.includes("googlemail.com")) return "Google / Gmail";
  if (joined.includes("outlook.com") || joined.includes("protection.outlook.com") || joined.includes("hotmail") || joined.includes("live.com")) return "Microsoft 365 / Outlook";
  if (joined.includes("yahoodns.net") || joined.includes("yahoo")) return "Yahoo Mail";
  if (joined.includes("protonmail") || joined.includes("proton.ch") || domain === "pm.me" || domain === "proton.me") return "Proton Mail";
  if (joined.includes("icloud.com") || joined.includes("me.com")) return "Apple iCloud";
  if (joined.includes("zoho")) return "Zoho Mail";
  if (joined.includes("yandex")) return "Yandex Mail";
  return mxHosts.length > 0 ? "Custom Mail Server" : "Tidak Terverifikasi";
}
app.get("/api/osint/email/:email", async (req, res) => {
  const email = req.params.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Format email tidak valid." });
  }
  const domain = email.split("@")[1].toLowerCase();
  const encodedEmail = encodeURIComponent(email);
  const emailHash = import_crypto.default.createHash("md5").update(email.toLowerCase()).digest("hex");
  const [mxRes, gravatarRes, analyticsRes, checkEmailRes, githubRes, pgpRes] = await Promise.allSettled([
    resolveMxAsync(domain),
    import_axios2.default.get(`https://en.gravatar.com/${emailHash}.json`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      timeout: 5e3
    }),
    import_axios2.default.get(`https://api.xposedornot.com/v1/breach-analytics?email=${encodedEmail}`, {
      timeout: 12e3,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36",
        Accept: "application/json"
      }
    }),
    import_axios2.default.get(`https://api.xposedornot.com/v1/check-email/${encodedEmail}`, {
      timeout: 12e3,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/123.0.0.0 Safari/537.36",
        Accept: "application/json"
      }
    }),
    import_axios2.default.get(`https://api.github.com/search/users?q=${encodeURIComponent(`${email} in:email`)}`, {
      timeout: 5e3,
      headers: { "User-Agent": "JST-OSINT", Accept: "application/vnd.github+json" }
    }),
    import_axios2.default.get(`https://keys.openpgp.org/vks/v1/by-email/${encodedEmail}`, {
      timeout: 4e3,
      validateStatus: (s) => s < 500
    })
  ]);
  const mxRecords = mxRes.status === "fulfilled" && Array.isArray(mxRes.value) ? mxRes.value.sort((a, b) => a.priority - b.priority).map((m) => `${m.exchange} (prio ${m.priority})`) : [];
  const mxHosts = mxRes.status === "fulfilled" && Array.isArray(mxRes.value) ? mxRes.value.map((m) => m.exchange) : [];
  const gravatar = gravatarRes.status === "fulfilled" && gravatarRes.value.data?.entry?.length > 0 ? gravatarRes.value.data.entry[0] : null;
  let breaches = [];
  let breachDetails = [];
  let riskScore = null;
  let riskLabel = null;
  if (analyticsRes.status === "fulfilled" && analyticsRes.value.data) {
    const aData = analyticsRes.value.data;
    const exposedDetails = aData?.ExposedBreaches?.breaches_details;
    if (Array.isArray(exposedDetails)) {
      breachDetails = exposedDetails.map((b) => ({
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
  if (breaches.length === 0 && checkEmailRes.status === "fulfilled" && checkEmailRes.value.data?.breaches) {
    breaches = Array.isArray(checkEmailRes.value.data.breaches) ? checkEmailRes.value.data.breaches.flat() : [];
  }
  let githubProfile = null;
  if (githubRes.status === "fulfilled" && githubRes.value.data?.items?.length > 0) {
    const gh = githubRes.value.data.items[0];
    githubProfile = {
      login: gh.login,
      avatarUrl: sanitizeHttpUrl(gh.avatar_url),
      profileUrl: sanitizeHttpUrl(gh.html_url)
    };
  }
  const pgpKeyFound = pgpRes.status === "fulfilled" && pgpRes.value.status === 200 && typeof pgpRes.value.data === "string" && pgpRes.value.data.includes("BEGIN PGP PUBLIC KEY BLOCK");
  res.json({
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
  });
});
app.post("/api/osint/social", async (req, res) => {
  const raw = req.body?.username;
  if (!raw || typeof raw !== "string" || !raw.trim()) {
    return res.status(400).json({ error: "Username is required" });
  }
  const username = raw.trim().replace(/^@+/, "");
  const encoded = encodeURIComponent(username);
  const [ghUserRes, ghReposRes, redditAboutRes, redditCommentsRes, hnRes, tgRes] = await Promise.allSettled([
    import_axios2.default.get(`https://api.github.com/users/${encoded}`, {
      timeout: 5e3,
      headers: { "User-Agent": "JST-OSINT", Accept: "application/vnd.github+json" }
    }),
    import_axios2.default.get(`https://api.github.com/users/${encoded}/repos?sort=updated&per_page=5`, {
      timeout: 5e3,
      headers: { "User-Agent": "JST-OSINT", Accept: "application/vnd.github+json" }
    }),
    import_axios2.default.get(`https://www.reddit.com/user/${encoded}/about.json`, {
      timeout: 5e3,
      headers: { "User-Agent": "JST-OSINT/1.0" }
    }),
    import_axios2.default.get(`https://www.reddit.com/user/${encoded}/comments.json?limit=5`, {
      timeout: 5e3,
      headers: { "User-Agent": "JST-OSINT/1.0" }
    }),
    import_axios2.default.get(`https://hacker-news.firebaseio.com/v0/user/${encoded}.json`, { timeout: 5e3 }),
    import_axios2.default.get(`https://t.me/${encoded}`, {
      timeout: 5e3,
      headers: { "User-Agent": "Mozilla/5.0" }
    })
  ]);
  let github = null;
  if (ghUserRes.status === "fulfilled" && ghUserRes.value.data?.login) {
    const u = ghUserRes.value.data;
    const repos = ghReposRes.status === "fulfilled" && Array.isArray(ghReposRes.value.data) ? ghReposRes.value.data.map((r) => ({
      name: r.name,
      url: sanitizeHttpUrl(r.html_url),
      description: r.description,
      stars: r.stargazers_count,
      language: r.language,
      updatedAt: r.updated_at
    })) : [];
    github = {
      login: u.login,
      name: u.name,
      bio: u.bio,
      location: u.location,
      company: u.company,
      blog: sanitizeHttpUrl(u.blog),
      followers: u.followers,
      following: u.following,
      publicRepos: u.public_repos,
      createdAt: u.created_at,
      avatar: sanitizeHttpUrl(u.avatar_url),
      url: sanitizeHttpUrl(u.html_url),
      repos
    };
  }
  let reddit = null;
  if (redditAboutRes.status === "fulfilled" && redditAboutRes.value.data?.data?.name) {
    const rd = redditAboutRes.value.data.data;
    const comments = redditCommentsRes.status === "fulfilled" && Array.isArray(redditCommentsRes.value.data?.data?.children) ? redditCommentsRes.value.data.data.children.map((c) => ({
      subreddit: c.data?.subreddit,
      body: String(c.data?.body || "").slice(0, 220),
      score: c.data?.score ?? 0,
      permalink: sanitizeHttpUrl(`https://www.reddit.com${c.data?.permalink || ""}`)
    })) : [];
    reddit = {
      name: rd.name,
      totalKarma: rd.total_karma ?? 0,
      createdUtc: rd.created_utc,
      avatar: sanitizeHttpUrl(rd.icon_img?.split("?")[0]),
      url: `https://www.reddit.com/user/${encoded}`,
      recentComments: comments
    };
  }
  let hackerNews = null;
  if (hnRes.status === "fulfilled" && hnRes.value.data?.id) {
    const hn = hnRes.value.data;
    hackerNews = {
      id: hn.id,
      karma: hn.karma ?? 0,
      created: hn.created,
      about: hn.about ? String(hn.about).replace(/<[^>]+>/g, " ").slice(0, 260) : null,
      url: `https://news.ycombinator.com/user?id=${encoded}`
    };
  }
  let telegram = null;
  if (tgRes.status === "fulfilled" && typeof tgRes.value.data === "string" && !tgRes.value.data.includes('<meta property="og:title" content="Telegram: Contact">')) {
    const html = tgRes.value.data;
    const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
    const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i);
    if (titleMatch?.[1]) {
      telegram = {
        title: titleMatch[1],
        description: descMatch?.[1] || "",
        url: `https://t.me/${encoded}`
      };
    }
  }
  res.json({ username, github, reddit, hackerNews, telegram });
});
app.post("/api/osint/recon", async (req, res) => {
  const rawDomain = req.body?.domain;
  if (!rawDomain || typeof rawDomain !== "string") {
    return res.status(400).json({ error: "Domain target is required" });
  }
  const domain = sanitizeDomain(rawDomain);
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return res.status(400).json({ error: "Target bukan format domain valid." });
  }
  const resolvedIp = await resolvePublicDomain(domain);
  if (!resolvedIp) {
    return res.status(400).json({ error: "Domain tidak dapat diresolusi atau mengarah ke alamat privat." });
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
        const resp = await import_axios2.default.get(`https://${domain}${p.path}`, {
          timeout: 4500,
          maxRedirects: 2,
          validateStatus: () => true,
          headers: { "User-Agent": "Mozilla/5.0 (compatible; JST-OSINT/1.0)" }
        });
        const bodyStr = typeof resp.data === "string" ? resp.data : "";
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
  res.json({ domain, resolvedIp, probes: probeResults });
});
app.get("/api/osint/nik-region/:prov/:city/:dist", async (req, res) => {
  const { prov, city, dist } = req.params;
  if (!/^\d{2}$/.test(prov) || !/^\d{2}$/.test(city) || !/^\d{2}$/.test(dist)) {
    return res.status(400).json({ error: "Format kode wilayah NIK tidak valid." });
  }
  const kemendagriCity = `${prov}.${city}`;
  const kemendagriDist = `${prov}.${city}.${dist}`;
  const bpsCity = `${prov}${city}`;
  const bpsDistPrefix = `${prov}${city}${dist}`;
  let provName = null;
  let cityName = null;
  let distName = null;
  let source = "fallback";
  try {
    const [pRes, rRes, dRes] = await Promise.allSettled([
      import_axios2.default.get("https://wilayah.id/api/provinces.json", { timeout: 5e3 }),
      import_axios2.default.get(`https://wilayah.id/api/regencies/${prov}.json`, { timeout: 5e3 }),
      import_axios2.default.get(`https://wilayah.id/api/districts/${kemendagriCity}.json`, { timeout: 5e3 })
    ]);
    if (pRes.status === "fulfilled" && Array.isArray(pRes.value.data?.data)) {
      const foundProv = pRes.value.data.data.find((p) => p.code === prov);
      if (foundProv?.name) provName = foundProv.name;
    }
    if (rRes.status === "fulfilled" && Array.isArray(rRes.value.data?.data)) {
      const foundCity = rRes.value.data.data.find((r) => r.code === kemendagriCity);
      if (foundCity?.name) cityName = foundCity.name;
    }
    if (dRes.status === "fulfilled" && Array.isArray(dRes.value.data?.data)) {
      const foundDist = dRes.value.data.data.find((d) => d.code === kemendagriDist);
      if (foundDist?.name) {
        distName = foundDist.name;
        source = "kemendagri";
      }
    }
  } catch {
  }
  if (!cityName || !distName) {
    try {
      const [eReg, eDist] = await Promise.allSettled([
        import_axios2.default.get(`https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${prov}.json`, { timeout: 5e3 }),
        import_axios2.default.get(`https://www.emsifa.com/api-wilayah-indonesia/api/districts/${bpsCity}.json`, { timeout: 5e3 })
      ]);
      if (!cityName && eReg.status === "fulfilled" && Array.isArray(eReg.value.data)) {
        const foundCity = eReg.value.data.find((r) => r.id === bpsCity);
        if (foundCity?.name) cityName = foundCity.name;
      }
      if (!distName && eDist.status === "fulfilled" && Array.isArray(eDist.value.data)) {
        const list = eDist.value.data;
        const foundDist = list.find((d) => d.id === bpsDistPrefix || d.id.startsWith(bpsDistPrefix)) || list[parseInt(dist, 10) - 1];
        if (foundDist?.name) {
          distName = foundDist.name;
          source = source === "kemendagri" ? "kemendagri" : "emsifa";
        }
      }
    } catch {
    }
  }
  res.json({
    provCode: prov,
    cityCode: city,
    distCode: dist,
    provName,
    cityName,
    distName,
    source
  });
});
function inspectTlsCert(hostname) {
  return new Promise((resolve) => {
    const socket = import_tls.default.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false, timeout: 4e3 },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const authorized = socket.authorized;
          socket.end();
          if (!cert || Object.keys(cert).length === 0) {
            resolve(null);
            return;
          }
          const validToDate = cert.valid_to ? new Date(cert.valid_to) : null;
          const daysRemaining = validToDate && !Number.isNaN(validToDate.getTime()) ? Math.floor((validToDate.getTime() - Date.now()) / (1e3 * 60 * 60 * 24)) : null;
          resolve({
            issuer: String(cert.issuer?.O || cert.issuer?.CN || "Unknown"),
            subject: String(cert.subject?.CN || hostname),
            validFrom: cert.valid_from || null,
            validTo: cert.valid_to || null,
            daysRemaining,
            authorized
          });
        } catch {
          socket.destroy();
          resolve(null);
        }
      }
    );
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
    socket.on("error", () => {
      socket.destroy();
      resolve(null);
    });
  });
}
app.post("/api/osint/url-inspect", async (req, res) => {
  const rawInput = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!rawInput) {
    return res.status(400).json({ error: "URL target wajib diisi." });
  }
  const withScheme = /^https?:\/\//i.test(rawInput) ? rawInput : `https://${rawInput}`;
  const safeInitial = sanitizeHttpUrl(withScheme);
  if (!safeInitial) {
    return res.status(400).json({ error: "Format URL tidak valid. Gunakan protokol HTTP atau HTTPS." });
  }
  const initialParsed = new URL(safeInitial);
  if (initialParsed.username || initialParsed.password) {
    return res.status(400).json({ error: "URL mengandung kredensial tersemat (@) yang tidak diizinkan." });
  }
  const hops = [];
  const visited = /* @__PURE__ */ new Set();
  let currentUrl = safeInitial;
  let finalHtmlTitle = null;
  let finalMetaDesc = null;
  let hasPasswordForm = false;
  let formCount = 0;
  let externalScripts = [];
  let blockedReason = null;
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
    let resolvedIp = null;
    if (import_net2.default.isIP(parsed.hostname)) {
      if (isPrivateOrReservedIp(parsed.hostname)) {
        blockedReason = "Target mengarah ke alamat IP internal/privat (SSRF diblokir).";
        break;
      }
      resolvedIp = parsed.hostname;
    } else {
      resolvedIp = await resolvePublicDomain(parsed.hostname);
      if (!resolvedIp) {
        blockedReason = `Domain ${parsed.hostname} tidak dapat diresolusi atau mengarah ke IP privat.`;
        break;
      }
    }
    try {
      const response = await import_axios2.default.get(currentUrl, {
        maxRedirects: 0,
        timeout: 5500,
        maxContentLength: 512 * 1024,
        maxBodyLength: 512 * 1024,
        validateStatus: () => true,
        responseType: "text",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; JST-URLInspector/1.0)"
        }
      });
      const locationRaw = typeof response.headers?.location === "string" ? response.headers.location : null;
      hops.push({
        step,
        url: currentUrl,
        host: parsed.hostname,
        resolvedIp,
        status: response.status,
        server: typeof response.headers?.server === "string" ? response.headers.server : null,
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
      const contentType = String(response.headers?.["content-type"] || "").toLowerCase();
      if (contentType.includes("text/html") && typeof response.data === "string") {
        const html = response.data.slice(0, 25e4);
        const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
        if (titleMatch?.[1]) finalHtmlTitle = titleMatch[1].trim();
        const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,250})["']/i);
        if (descMatch?.[1]) finalMetaDesc = descMatch[1].trim();
        const forms = html.match(/<form\b/gi);
        formCount = forms ? forms.length : 0;
        hasPasswordForm = /<input[^>]+type=["']?password["']?/i.test(html);
        const scriptMatches = Array.from(html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi));
        const extSet = /* @__PURE__ */ new Set();
        for (const m of scriptMatches) {
          try {
            const sUrl = new URL(m[1], currentUrl);
            if (sUrl.hostname !== parsed.hostname) {
              extSet.add(sUrl.hostname);
            }
          } catch {
          }
        }
        externalScripts = Array.from(extSet).slice(0, 12);
      }
      break;
    } catch (err) {
      blockedReason = err?.code === "ECONNABORTED" ? "Koneksi timeout saat menghubungi target." : "Gagal menghubungi host target.";
      break;
    }
  }
  if (hops.length === 0 && blockedReason) {
    return res.status(400).json({ error: blockedReason });
  }
  const finalHop = hops[hops.length - 1];
  const finalParsed = new URL(finalHop ? finalHop.url : currentUrl);
  const finalHost = finalParsed.hostname.toLowerCase();
  const tlsInfo = finalParsed.protocol === "https:" ? await inspectTlsCert(finalHost) : null;
  const findings = [];
  let riskScore = 0;
  if (finalParsed.protocol !== "https:") {
    riskScore += 20;
    findings.push({
      severity: "SEDANG",
      label: "Koneksi Tanpa HTTPS",
      detail: "Tujuan akhir menggunakan HTTP tanpa enkripsi TLS."
    });
  } else if (tlsInfo && !tlsInfo.authorized) {
    riskScore += 25;
    findings.push({
      severity: "TINGGI",
      label: "Sertifikat TLS Tidak Terpercaya",
      detail: "Sertifikat SSL gagal validasi otoritas atau sudah kedaluwarsa."
    });
  } else if (tlsInfo && typeof tlsInfo.daysRemaining === "number" && tlsInfo.daysRemaining < 0) {
    riskScore += 25;
    findings.push({
      severity: "TINGGI",
      label: "Sertifikat SSL Kedaluwarsa",
      detail: `Sertifikat kedaluwarsa sejak ${Math.abs(tlsInfo.daysRemaining)} hari lalu.`
    });
  }
  if (import_net2.default.isIP(finalHost)) {
    riskScore += 35;
    findings.push({
      severity: "TINGGI",
      label: "Hostname Berupa Alamat IP",
      detail: "Tautan mengarah langsung ke alamat IP tanpa nama domain resmi."
    });
  }
  if (finalHost.includes("xn--") || /[^\x00-\x7F]/.test(finalHost)) {
    riskScore += 30;
    findings.push({
      severity: "TINGGI",
      label: "Indikasi IDN Homograph / Punycode",
      detail: "Domain menggunakan karakter non-ASCII atau punycode (xn--) yang kerap dipakai untuk meniru domain asli."
    });
  }
  const dotCount = (finalHost.match(/\./g) || []).length;
  if (dotCount >= 4) {
    riskScore += 15;
    findings.push({
      severity: "SEDANG",
      label: "Subdomain Berlebihan",
      detail: `Struktur hostname memiliki ${dotCount + 1} level subdomain.`
    });
  }
  const riskyTlds = [".tk", ".ml", ".ga", ".cf", ".gq", ".zip", ".mov", ".top", ".click", ".xyz"];
  if (riskyTlds.some((tld) => finalHost.endsWith(tld))) {
    riskScore += 15;
    findings.push({
      severity: "SEDANG",
      label: "TLD Sering Disalahgunakan",
      detail: "Ekstensi domain termasuk kategori yang sering dipakai dalam kampanye phishing."
    });
  }
  const officialDomains = {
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
        detail: `Hostname menyebut kata "${brand}" namun bukan milik domain resmi (${allowed.join(", ")}).`
      });
      break;
    }
  }
  if (hops.length >= 3) {
    riskScore += 10;
    findings.push({
      severity: "RENDAH",
      label: "Rantai Redirect Panjang",
      detail: `URL melewati ${hops.length} lompatan sebelum mencapai tujuan akhir.`
    });
  }
  if (hasPasswordForm && finalParsed.protocol !== "https:") {
    riskScore += 30;
    findings.push({
      severity: "TINGGI",
      label: "Form Password Tanpa Enkripsi",
      detail: "Halaman meminta input kata sandi di atas koneksi HTTP tidak terenkripsi."
    });
  } else if (hasPasswordForm && riskScore >= 20) {
    riskScore += 15;
    findings.push({
      severity: "SEDANG",
      label: "Form Login Terdeteksi pada Domain Berisiko",
      detail: "Halaman memiliki kolom input password yang perlu diverifikasi keasliannya."
    });
  }
  const clampedScore = Math.min(100, riskScore);
  const riskLevel = clampedScore >= 50 ? "RISIKO TINGGI" : clampedScore >= 20 ? "PERLU WASPADA" : "RENDAH / NORMAL";
  res.json({
    inputUrl: safeInitial,
    finalUrl: finalHop?.url || currentUrl,
    finalHost,
    resolvedIp: finalHop?.resolvedIp || null,
    redirectCount: Math.max(0, hops.length - 1),
    hops,
    tls: tlsInfo,
    page: {
      title: finalHtmlTitle,
      description: finalMetaDesc,
      formCount,
      hasPasswordForm,
      externalScripts
    },
    riskScore: clampedScore,
    riskLevel,
    findings,
    blockedReason
  });
});
function formatUnits(rawBigIntStr, decimals, precision = 6) {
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
app.post("/api/osint/crypto", async (req, res) => {
  const address = typeof req.body?.address === "string" ? req.body.address.trim() : "";
  const requestedChain = typeof req.body?.chain === "string" ? req.body.chain.toLowerCase() : "auto";
  if (!address) {
    return res.status(400).json({ error: "Alamat wallet wajib diisi." });
  }
  const isBtc = /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[ac-hj-np-z02-9]{11,71}$/.test(address);
  const isEth = /^0x[a-fA-F0-9]{40}$/.test(address);
  const isTrx = /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  const isSol = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) && !isBtc && !isEth && !isTrx;
  let chain = requestedChain;
  if (chain === "auto") {
    if (isBtc) chain = "btc";
    else if (isEth) chain = "eth";
    else if (isTrx) chain = "trx";
    else if (isSol) chain = "sol";
    else {
      return res.status(400).json({ error: "Format alamat wallet tidak dikenali (mendukung BTC, ETH, TRX, SOL)." });
    }
  }
  try {
    if (chain === "btc") {
      if (!isBtc) return res.status(400).json({ error: "Format alamat Bitcoin tidak valid." });
      const [infoRes, txsRes] = await Promise.all([
        import_axios2.default.get(`https://blockstream.info/api/address/${encodeURIComponent(address)}`, { timeout: 7e3 }),
        import_axios2.default.get(`https://blockstream.info/api/address/${encodeURIComponent(address)}/txs`, { timeout: 7e3 })
      ]);
      const stats = infoRes.data?.chain_stats || {};
      const mempool = infoRes.data?.mempool_stats || {};
      const funded = BigInt(stats.funded_txo_sum || 0) + BigInt(mempool.funded_txo_sum || 0);
      const spent = BigInt(stats.spent_txo_sum || 0) + BigInt(mempool.spent_txo_sum || 0);
      const balanceSat = funded - spent;
      const txs = Array.isArray(txsRes.data) ? txsRes.data.slice(0, 10).map((tx) => {
        const received = (tx.vout || []).filter((v) => v.scriptpubkey_address === address).reduce((acc, v) => acc + Number(v.value || 0), 0);
        const sent = (tx.vin || []).filter((v) => v.prevout?.scriptpubkey_address === address).reduce((acc, v) => acc + Number(v.prevout?.value || 0), 0);
        const netSat = received - sent;
        return {
          hash: tx.txid,
          timestamp: tx.status?.block_time ? new Date(tx.status.block_time * 1e3).toISOString() : null,
          confirmed: Boolean(tx.status?.confirmed),
          direction: netSat >= 0 ? "IN" : "OUT",
          amount: `${formatUnits(String(Math.abs(netSat)), 8, 8)} BTC`,
          explorerUrl: `https://blockstream.info/tx/${tx.txid}`
        };
      }) : [];
      return res.json({
        chain: "BTC",
        network: "Bitcoin Mainnet",
        address,
        walletType: address.startsWith("bc1") ? "SegWit (Bech32)" : address.startsWith("3") ? "P2SH Multisig/SegWit" : "Legacy (P2PKH)",
        balance: `${formatUnits(balanceSat.toString(), 8, 8)} BTC`,
        totalReceived: `${formatUnits(funded.toString(), 8, 8)} BTC`,
        totalSent: `${formatUnits(spent.toString(), 8, 8)} BTC`,
        txCount: Number(stats.tx_count || 0) + Number(mempool.tx_count || 0),
        tokens: [],
        recentTxs: txs,
        explorerUrl: `https://blockstream.info/address/${address}`
      });
    }
    if (chain === "eth") {
      if (!isEth) return res.status(400).json({ error: "Format alamat Ethereum (0x...) tidak valid." });
      const [blockscoutInfo, blockscoutTxs, rpcBal] = await Promise.allSettled([
        import_axios2.default.get(`https://eth.blockscout.com/api/v2/addresses/${address}`, { timeout: 6500 }),
        import_axios2.default.get(`https://eth.blockscout.com/api/v2/addresses/${address}/transactions`, { timeout: 6500 }),
        import_axios2.default.post(
          "https://ethereum-rpc.publicnode.com",
          { jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [address, "latest"] },
          { timeout: 5e3 }
        )
      ]);
      const bsData = blockscoutInfo.status === "fulfilled" ? blockscoutInfo.value.data : null;
      const rpcWeiHex = rpcBal.status === "fulfilled" ? rpcBal.value.data?.result : null;
      const rawWei = bsData?.coin_balance || (rpcWeiHex ? BigInt(rpcWeiHex).toString() : "0");
      if (!bsData && !rpcWeiHex) {
        return res.status(502).json({ error: "Node Ethereum gagal merespons." });
      }
      const txItems = blockscoutTxs.status === "fulfilled" && Array.isArray(blockscoutTxs.value.data?.items) ? blockscoutTxs.value.data.items.slice(0, 10).map((tx) => ({
        hash: tx.hash,
        timestamp: tx.timestamp || null,
        confirmed: tx.status === "ok" || tx.result === "success",
        direction: tx.to?.hash?.toLowerCase() === address.toLowerCase() ? "IN" : "OUT",
        amount: `${formatUnits(String(tx.value || "0"), 18, 6)} ETH`,
        explorerUrl: `https://etherscan.io/tx/${tx.hash}`
      })) : [];
      return res.json({
        chain: "ETH",
        network: "Ethereum Mainnet",
        address,
        walletType: bsData?.is_contract ? `Smart Contract${bsData?.name ? ` (${bsData.name})` : ""}` : "EOA (User Wallet)",
        ensName: bsData?.ens_domain_name || null,
        balance: `${formatUnits(String(rawWei), 18, 6)} ETH`,
        totalReceived: null,
        totalSent: null,
        txCount: Number(bsData?.transactions_count || txItems.length || 0),
        tokens: [],
        recentTxs: txItems,
        explorerUrl: `https://etherscan.io/address/${address}`
      });
    }
    if (chain === "trx") {
      if (!isTrx) return res.status(400).json({ error: "Format alamat TRON (T...) tidak valid." });
      const [accRes, txRes] = await Promise.allSettled([
        import_axios2.default.get(`https://apilist.tronscanapi.com/api/accountv2?address=${encodeURIComponent(address)}`, { timeout: 6500 }),
        import_axios2.default.get(
          `https://apilist.tronscanapi.com/api/transaction?sort=-timestamp&count=true&limit=10&start=0&address=${encodeURIComponent(address)}`,
          { timeout: 6500 }
        )
      ]);
      if (accRes.status !== "fulfilled") {
        return res.status(502).json({ error: "API Tronscan sedang sibuk/tidak merespons." });
      }
      const acc = accRes.value.data || {};
      const trc20Tokens = Array.isArray(acc.trc20token_balances) ? acc.trc20token_balances.slice(0, 8).map((t) => ({
        symbol: t.tokenAbbr || "TOKEN",
        name: t.tokenName || "TRC20",
        balance: formatUnits(String(t.balance || "0"), Number(t.tokenDecimal || 6), 4)
      })) : [];
      const txs = txRes.status === "fulfilled" && Array.isArray(txRes.value.data?.data) ? txRes.value.data.data.slice(0, 10).map((tx) => ({
        hash: tx.hash,
        timestamp: tx.timestamp ? new Date(tx.timestamp).toISOString() : null,
        confirmed: Boolean(tx.confirmed),
        direction: tx.toAddress === address ? "IN" : "OUT",
        amount: `${formatUnits(String(tx.amount || "0"), 6, 4)} ${tx.tokenInfo?.tokenAbbr || "TRX"}`,
        explorerUrl: `https://tronscan.org/#/transaction/${tx.hash}`
      })) : [];
      return res.json({
        chain: "TRX",
        network: "TRON Mainnet (TRC-20)",
        address,
        walletType: acc.accountType === 2 ? "Smart Contract" : "TRON Account",
        balance: `${formatUnits(String(acc.balance || 0), 6, 4)} TRX`,
        totalReceived: null,
        totalSent: null,
        txCount: Number(
          acc.totalTransactionCount ?? (txRes.status === "fulfilled" ? txRes.value.data?.total ?? txs.length : txs.length)
        ),
        tokens: trc20Tokens,
        recentTxs: txs,
        explorerUrl: `https://tronscan.org/#/address/${address}`
      });
    }
    if (chain === "sol") {
      if (!isSol) return res.status(400).json({ error: "Format alamat Solana tidak valid." });
      const [balRes, sigRes, accInfoRes] = await Promise.all([
        import_axios2.default.post(
          "https://api.mainnet-beta.solana.com",
          { jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] },
          { timeout: 6500 }
        ),
        import_axios2.default.post(
          "https://api.mainnet-beta.solana.com",
          { jsonrpc: "2.0", id: 2, method: "getSignaturesForAddress", params: [address, { limit: 10 }] },
          { timeout: 6500 }
        ),
        import_axios2.default.post(
          "https://api.mainnet-beta.solana.com",
          { jsonrpc: "2.0", id: 3, method: "getAccountInfo", params: [address, { encoding: "base64" }] },
          { timeout: 6500 }
        )
      ]);
      const lamports = balRes.data?.result?.value ?? 0;
      const isExecutable = Boolean(accInfoRes.data?.result?.value?.executable);
      const sigList = Array.isArray(sigRes.data?.result) ? sigRes.data.result : [];
      const txs = sigList.map((s) => ({
        hash: s.signature,
        timestamp: s.blockTime ? new Date(s.blockTime * 1e3).toISOString() : null,
        confirmed: s.err === null,
        direction: "TX",
        amount: s.err ? "FAILED" : "SUCCESS",
        explorerUrl: `https://solscan.io/tx/${s.signature}`
      }));
      return res.json({
        chain: "SOL",
        network: "Solana Mainnet-Beta",
        address,
        walletType: isExecutable ? "Program / Smart Contract" : "Solana Wallet",
        balance: `${formatUnits(String(lamports), 9, 6)} SOL`,
        totalReceived: null,
        totalSent: null,
        txCount: sigList.length,
        tokens: [],
        recentTxs: txs,
        explorerUrl: `https://solscan.io/account/${address}`
      });
    }
    return res.status(400).json({ error: "Jaringan blockchain tidak didukung." });
  } catch (err) {
    console.error("Crypto tracer error:", err?.message || err);
    return res.status(502).json({ error: "Gagal mengambil data blockchain publik (timeout atau rate limit)." });
  }
});
app.get("/api/osint/pwned-range/:prefix", async (req, res) => {
  const prefix = (req.params.prefix || "").trim().toUpperCase();
  if (!/^[A-F0-9]{5}$/.test(prefix)) {
    return res.status(400).json({ error: "Prefix SHA-1 harus tepat 5 karakter hex." });
  }
  try {
    const response = await import_axios2.default.get(`https://api.pwnedpasswords.com/range/${prefix}`, {
      timeout: 6e3,
      responseType: "text",
      headers: {
        "Add-Padding": "true",
        "User-Agent": "JST-OSINT-Suite"
      }
    });
    res.json({ prefix, rangeText: response.data });
  } catch {
    res.status(502).json({ error: "Gagal menghubungi database Pwned Passwords." });
  }
});
async function startServer() {
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await import("vite");
    const viteServer = await vite.createServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = import_path2.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(import_path2.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    void initTelegramBot();
  });
}
if (!process.env.VERCEL) {
  startServer();
}
var index_default = app;
//# sourceMappingURL=server.cjs.map
