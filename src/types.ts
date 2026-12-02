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

export interface SocialIntelResult {
  username: string;
  github: {
    login: string;
    name?: string;
    bio?: string;
    location?: string;
    company?: string;
    blog?: string;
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
    }[];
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
  } | null;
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
  source: string;
}

export interface UrlInspectResult {
  inputUrl: string;
  finalUrl: string;
  finalHost: string;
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

