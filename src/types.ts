export type UsernameProofLevel =
  | "API_CONFIRMED"
  | "MARKER_VERIFIED"
  | "HTML_MATCH"
  | "STATUS_STRICT"
  | "LOGIN_WALL"
  | "NOT_FOUND";

export interface ProfilePivotData {
  emails: string[];
  urls: string[];
  handles: string[];
  realName?: string;
  location?: string;
}

export interface UsernameScanOptions {
  mode?: "standard" | "deep";
  categories?: string[];
}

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
  confidence?: number;
  proofLevel?: UsernameProofLevel;
  pivots?: ProfilePivotData;
}

export interface IPBlacklistEntry {
  provider: string;
  listed: boolean;
}

export interface IPPortEntry {
  port: number;
  service: string;
  open: boolean;
}

export interface IPInfo {
  ip: string;
  city: string;
  region: string;
  country_name: string;
  country_code?: string;
  continent?: string;
  latitude: number | null;
  longitude: number | null;
  org: string;
  isp?: string;
  asn?: string;
  asname?: string;
  timezone: string;
  postal?: string;
  is_public?: boolean;
  is_proxy?: boolean;
  is_hosting?: boolean;
  is_mobile?: boolean;
  is_tor?: boolean;
  cloud_provider?: string | null;
  geo_source?: string;
  reverse_dns?: string[];
  blacklists?: IPBlacklistEntry[];
  open_ports?: IPPortEntry[];
  [key: string]: any;
}

export interface DNSRecord {
  type: string;
  value?: string;
  address?: string;
  exchange?: string;
  priority?: number;
  [key: string]: any;
}

export interface WhoisResult {
  [key: string]: any;
}

export interface DomainIntelResult {
  domain: string;
  resolvedIp: string;
  resolvedIpInfo?: {
    country_code?: string;
    country_name?: string;
    city?: string;
    asn?: string;
    org?: string;
    cloud_provider?: string | null;
    is_tor?: boolean;
  } | null;
  ssl: {
    subject: string;
    issuer: string;
    validFrom: string | null;
    validTo: string | null;
    daysRemaining: number | null;
    authorized: boolean;
    protocol: string | null;
    cipher: string | null;
    serialNumber: string | null;
    sans: string[];
  } | null;
  http: {
    statusCode: number;
    finalUrl: string;
    server: string | null;
    poweredBy: string | null;
    securityScore: number;
    securityHeaders: {
      key: string;
      label: string;
      present: boolean;
      value: string | null;
    }[];
  } | null;
  subdomains: string[];
  robotsDisallow: string[];
  sitemaps: string[];
  securityTxt: string | null;
}

export interface EmailIntelResult {
  breaches: string[];
  breachDetails?: {
    name: string;
    domain: string;
    date: string;
    records: number;
    dataClasses: string;
    industry: string;
    passwordRisk: string;
    details: string;
  }[];
  riskScore?: number | null;
  riskLabel?: string | null;
  gravatar?: any;
  githubProfile?: {
    login: string;
    avatarUrl?: string;
    profileUrl?: string;
  } | null;
  pgpKeyFound?: boolean;
  validation?: {
    domain: string;
    hasMx: boolean;
    mxRecords: string[];
    isDisposable: boolean;
    provider: string;
  };
}

export interface GitHubCommitLeak {
  email: string;
  authorName: string;
  repo: string;
  isNoReply: boolean;
}

export interface SocialKeybaseProof {
  proofType: string;
  nametag: string;
  serviceUrl?: string;
  humanUrl?: string;
}

export interface SocialWaybackRecord {
  platform: string;
  targetUrl: string;
  snapshotsCount: number;
  firstTimestamp?: string;
  lastTimestamp?: string;
  archiveUrl?: string;
}

export interface SocialBehavioralProfile {
  combinedHourlyUtc: number[];
  sampleCount: number;
  peakWindowUtc: string | null;
  estimatedTimezone: string | null;
  confidenceNote: string;
  discoveredEmails: string[];
  discoveredDomains: string[];
  discoveredAliases: string[];
  crossLinks: {
    source: string;
    targetType: string;
    targetValue: string;
    url?: string;
    verified: boolean;
  }[];
}

export interface SocialIntelResult {
  username: string;
  github: {
    login: string;
    name?: string;
    bio?: string;
    location?: string;
    company?: string;
    blog?: string;
    twitterUsername?: string;
    followers: number;
    following: number;
    publicRepos: number;
    createdAt: string;
    avatar?: string;
    url?: string;
    repos: {
      name: string;
      url?: string;
      description?: string;
      stars: number;
      language?: string;
      updatedAt: string;
    }[];
    orgs?: { login: string; avatar?: string; url: string }[];
    sshKeysCount?: number;
    gpgKeysCount?: number;
    leakedCommitEmails?: GitHubCommitLeak[];
    hourlyUtc?: number[];
    recentEventCount?: number;
  } | null;
  reddit: {
    name: string;
    totalKarma: number;
    createdUtc: number;
    avatar?: string;
    url: string;
    recentComments: {
      subreddit: string;
      body: string;
      score: number;
      permalink?: string;
      createdUtc?: number;
    }[];
    topSubreddits?: { name: string; count: number }[];
    hourlyUtc?: number[];
  } | null;
  hackerNews: {
    id: string;
    karma: number;
    created: number;
    about?: string | null;
    url: string;
  } | null;
  telegram: {
    title: string;
    description: string;
    url: string;
    avatar?: string;
  } | null;
  keybase?: {
    username: string;
    fullName?: string;
    bio?: string;
    location?: string;
    avatar?: string;
    url: string;
    proofs: SocialKeybaseProof[];
    pgpFingerprints: string[];
    btcAddresses: string[];
  } | null;
  gitlab?: {
    id: number;
    username: string;
    name: string;
    state: string;
    avatar?: string;
    url: string;
    bio?: string;
    location?: string;
    organization?: string;
  } | null;
  devto?: {
    username: string;
    name: string;
    summary?: string;
    avatar?: string;
    url: string;
    githubUsername?: string;
    twitterUsername?: string;
    websiteUrl?: string;
    joinedAt?: string;
    articles: { title: string; url: string; publishedAt: string; reactions: number }[];
  } | null;
  linktree?: {
    username: string;
    title?: string;
    description?: string;
    avatar?: string;
    url: string;
    links: { title: string; url: string }[];
  } | null;
  mastodon?: {
    acct: string;
    displayName: string;
    url: string;
    note?: string;
    avatar?: string;
    followersCount: number;
    statusesCount: number;
    fields: { name: string; valueUrl?: string; verifiedAt?: string | null }[];
  } | null;
  wayback?: SocialWaybackRecord[];
  behavioralProfile?: SocialBehavioralProfile;
  sourcesStatus?: { source: string; status: "ok" | "rate_limited" | "blocked"; detail?: string }[];
}

export interface DomainReconResult {
  domain: string;
  resolvedIp: string;
  probes: {
    path: string;
    label: string;
    status: number;
    accessible: boolean;
    confirmedExposed: boolean;
  }[];
}

export interface NikRegionResult {
  provCode: string;
  cityCode: string;
  distCode: string;
  provName: string | null;
  cityName: string | null;
  distName: string | null;
  villages?: string[];
  source: string;
}

export interface UrlInspectResult {
  inputUrl: string;
  finalUrl: string;
  finalHost: string;
  registrableDomain?: string | null;
  resolvedIp: string | null;
  redirectCount: number;
  hops: {
    step: number;
    url: string;
    host: string;
    resolvedIp: string | null;
    status: number;
    server: string | null;
    location: string | null;
  }[];
  tls: {
    issuer: string;
    subject: string;
    validFrom: string | null;
    validTo: string | null;
    daysRemaining: number | null;
    authorized: boolean;
  } | null;
  page: {
    title: string | null;
    description: string | null;
    formCount: number;
    hasPasswordForm: boolean;
    externalScripts: string[];
  };
  riskScore: number;
  riskLevel: string;
  findings: {
    severity: "TINGGI" | "SEDANG" | "RENDAH";
    label: string;
    detail: string;
  }[];
  blockedReason: string | null;
}

export interface CryptoWalletResult {
  chain: "BTC" | "ETH" | "TRX" | "SOL";
  network: string;
  address: string;
  walletType: string;
  ensName?: string | null;
  balance: string;
  totalReceived: string | null;
  totalSent: string | null;
  txCount: number;
  tokens: {
    symbol: string;
    name: string;
    balance: string;
  }[];
  recentTxs: {
    hash: string;
    timestamp: string | null;
    confirmed: boolean;
    direction: string;
    amount: string;
    explorerUrl: string;
  }[];
  explorerUrl: string;
}

export interface PwnedRangeResult {
  prefix: string;
  rangeText: string;
}

export type BurnerProvider = "mail.tm" | "mail.gw";

export interface BurnerDomain {
  id: string;
  domain: string;
  isActive: boolean;
  provider?: BurnerProvider;
}

export interface BurnerMailboxSession {
  accountId: string;
  address: string;
  password: string;
  token: string;
  provider?: BurnerProvider;
  createdAt: string;
}

export interface BurnerMessageSummary {
  id: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  intro: string;
  seen: boolean;
  hasAttachments: boolean;
  createdAt: string;
}

export interface BurnerMessageDetail {
  id: string;
  fromAddress: string;
  fromName: string;
  toAddress: string;
  subject: string;
  text: string;
  createdAt: string;
  detectedCodes: string[];
}

export interface OpsecChecklistState {
  dedicatedBrowserProfile: boolean;
  vpnExitMatchedRegion: boolean;
  timezoneAligned: boolean;
  localeKeyboardAligned: boolean;
  activeHoursDisciplined: boolean;
  avatarMetadataStripped: boolean;
  avatarHashShifted: boolean;
  uniqueEmailIsolated: boolean;
  uniquePasswordStored: boolean;
  totp2faEnabled: boolean;
  zeroCrossPosting: boolean;
  noPersonalRecoveryLinks: boolean;
}

export interface SockPuppetPersona {
  id: string;
  codename: string;
  fullName: string;
  firstName: string;
  lastName: string;
  gender: "Pria" | "Wanita";
  age: number;
  birthDate: string;
  regionLabel: string;
  country: string;
  city: string;
  postalArea: string;
  timezone: string;
  utcOffset: string;
  locale: string;
  keyboardLayout: string;
  activeWindow: string;
  suggestedUserAgent: string;
  profession: string;
  workplaceContext: string;
  interests: string[];
  toneStyle: string;
  bio: string;
  backstoryNote: string;
  usernameCandidates: string[];
  burnerEmail?: string;
  burnerPassword?: string;
  vaultPassword?: string;
  totpSecret?: string;
  assignedPlatforms: string[];
  opsecChecklist: OpsecChecklistState;
  createdAt: string;
}

export interface DiscoveredPdfDoc {
  title: string;
  url: string;
  source: string;
  sizeBytes?: number;
  pageCount?: number;
  author?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  emails: string[];
  phones: string[];
  handles: string[];
  textPreview?: string;
  verifiedPdf: boolean;
}

export interface WebDossierHit {
  title: string;
  url: string;
  source: string;
  type: "web" | "pdf" | "profile";
  snippet?: string;
  publishedAt?: string;
  crawled: boolean;
  emails: string[];
  phones: string[];
  handles: string[];
  pdfLinks: string[];
}

export interface WebDossierResult {
  target: string;
  hits: WebDossierHit[];
  discoveredPdfs: DiscoveredPdfDoc[];
  extractedIntel: {
    emails: string[];
    phones: string[];
    handles: string[];
    domains: string[];
  };
  sourcesQueried: { name: string; count: number; status: "ok" | "error" }[];
}


