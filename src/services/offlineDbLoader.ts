import { MmdbReader, ipToBytes } from "../shared/mmdbReader";
import { IpIntelLists, lookupOfflineIp, OfflineIpMatch } from "../shared/ipIntelligenceDb";

export interface KemendagriDataset {
  p: Record<string, string>;
  r: Record<string, string>;
  d: Record<string, string>;
  v?: Record<string, string[]>;
}

let cityV4Promise: Promise<MmdbReader | null> | null = null;
let cityV6Promise: Promise<MmdbReader | null> | null = null;
let asnPromise: Promise<MmdbReader | null> | null = null;
let ipListsPromise: Promise<{ lists: IpIntelLists; torSet: Set<string> } | null> | null = null;
let kemendagriPromise: Promise<KemendagriDataset | null> | null = null;

async function fetchUint8Array(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export function loadCityV4Mmdb(): Promise<MmdbReader | null> {
  if (!cityV4Promise) {
    cityV4Promise = fetchUint8Array("/assets/db/geolite2-city-ipv4.mmdb").then((bytes) =>
      bytes ? new MmdbReader(bytes) : null
    );
  }
  return cityV4Promise;
}

export function loadCityV6Mmdb(): Promise<MmdbReader | null> {
  if (!cityV6Promise) {
    cityV6Promise = fetchUint8Array("/assets/db/geolite2-city-ipv6.mmdb").then((bytes) =>
      bytes ? new MmdbReader(bytes) : null
    );
  }
  return cityV6Promise;
}

export function loadAsnMmdb(): Promise<MmdbReader | null> {
  if (!asnPromise) {
    asnPromise = fetchUint8Array("/assets/db/asn.mmdb").then((bytes) => (bytes ? new MmdbReader(bytes) : null));
  }
  return asnPromise;
}

export function loadIpIntelLists(): Promise<{ lists: IpIntelLists; torSet: Set<string> } | null> {
  if (!ipListsPromise) {
    ipListsPromise = fetch("/assets/db/ip-intel-lists.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IpIntelLists | null) => {
        if (!data) return null;
        const torSet = new Set((data.torExits || []).map((x) => x.toLowerCase()));
        return { lists: data, torSet };
      })
      .catch(() => null);
  }
  return ipListsPromise;
}

export async function lookupOfflineIpClient(ip: string): Promise<OfflineIpMatch | null> {
  const parsed = ipToBytes(ip);
  if (!parsed) return null;

  const [cityReader, asnReader, listsBundle] = await Promise.all([
    parsed.version === 4 ? loadCityV4Mmdb() : loadCityV6Mmdb(),
    loadAsnMmdb(),
    loadIpIntelLists()
  ]);

  return lookupOfflineIp(ip, {
    cityV4Reader: parsed.version === 4 ? cityReader : null,
    cityV6Reader: parsed.version === 6 ? cityReader : null,
    asnReader,
    lists: listsBundle?.lists ?? null,
    torSet: listsBundle?.torSet
  });
}

export function loadKemendagriDataset(): Promise<KemendagriDataset | null> {
  if (!kemendagriPromise) {
    kemendagriPromise = fetch("/assets/db/kemendagri-wilayah.json")
      .then((res) => (res.ok ? (res.json() as Promise<KemendagriDataset>) : null))
      .catch(() => null);
  }
  return kemendagriPromise;
}
