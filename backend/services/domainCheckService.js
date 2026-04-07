const axios = require('axios');
const dns   = require('dns').promises;
const { parseStringPromise } = require('xml2js');

/* ─── Namecheap price list (USD/year) ─── */
const NC_PRICES = {
  com: 13.98, net: 14.98, org: 13.98, info: 4.48, biz: 13.98,
  io: 39.99,  co: 29.99,  app: 19.99, dev: 14.99, ai: 79.99,
  xyz: 2.18,  online: 4.99, site: 4.99, store: 5.99, shop: 4.99,
  tech: 9.99, club: 4.99, pro: 5.99,  me: 19.99,  us: 8.48,
  uk: 9.99,   ca: 14.99,  au: 17.99,  de: 14.99,  fr: 14.99,
  eu: 9.99,   nl: 14.99,  es: 14.99,  it: 14.99,  jp: 49.99,
  cn: 29.99,  vn: 24.99,  tv: 39.99,  cc: 24.99,  ws: 14.99,
  mobi: 14.99, name: 9.99, media: 29.99, digital: 34.99,
  agency: 29.99, studio: 34.99, design: 39.99, blog: 24.99,
  news: 29.99, email: 24.99, live: 19.99, world: 29.99,
  space: 4.99, website: 4.99, network: 29.99, solutions: 29.99,
  services: 29.99, systems: 29.99, group: 29.99, center: 29.99,
  global: 69.99, international: 49.99, company: 24.99,
};

/* ─── RDAP servers theo TLD ─── */
const RDAP_SERVERS = {
  com: 'https://rdap.verisign.com/com/v1/domain/',
  net: 'https://rdap.verisign.com/net/v1/domain/',
  org: 'https://rdap.publicinterestregistry.org/rdap/domain/',
  io:  'https://rdap.nic.io/domain/',
  co:  'https://rdap.nic.co/domain/',
  app: 'https://rdap.nic.google/domain/',
  dev: 'https://rdap.nic.google/domain/',
  ai:  'https://rdap.nic.ai/domain/',
  me:  'https://rdap.nic.me/domain/',
  tv:  'https://rdap.verisign.com/tv/v1/domain/',
  cc:  'https://rdap.verisign.com/cc/v1/domain/',
};

/* ── Signal 1: RDAP ── */
async function rdapCheck(domain) {
  const tld  = domain.split('.').slice(-1)[0].toLowerCase();
  const base = RDAP_SERVERS[tld] || 'https://rdap.org/domain/';
  try {
    const res = await axios.get(`${base}${domain}`, {
      timeout: 6000,
      validateStatus: s => s < 500,
      headers: { Accept: 'application/rdap+json, application/json' },
    });
    if (res.status === 200) return 'taken';
    if (res.status === 404) return 'maybe-available';
    return 'unknown';
  } catch (err) {
    if (err.response?.status === 404) return 'maybe-available';
    return 'unknown';
  }
}

/* ── Signal 2: DNS NS lookup ──
   Nếu domain có NS record → đã được đăng ký, dù RDAP có nói gì.
   Nếu NXDOMAIN → không có trong DNS → khả năng cao còn trống.
*/
async function dnsCheck(domain) {
  try {
    const ns = await dns.resolveNs(domain);
    if (ns && ns.length > 0) return 'taken';   // có NS → đã đăng ký
    return 'maybe-available';
  } catch (err) {
    const code = err.code;
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ESERVFAIL') {
      return 'maybe-available';
    }
    if (code === 'ENOTIMP' || code === 'EREFUSED') return 'unknown';
    return 'maybe-available';
  }
}

/* ── Signal 3: WHOIS qua whoisjsonapi (free, no key) ──
   Nếu có Registrar trong response → đã bị mua.
*/
async function whoisCheck(domain) {
  try {
    const { data } = await axios.get(
      `https://www.whoisxmlapi.com/whoisserver/WhoisService?domainName=${domain}&outputFormat=JSON`,
      { timeout: 6000, headers: { Accept: 'application/json' } }
    );
    const rec = data?.WhoisRecord;
    if (!rec) return 'unknown';
    // Nếu có registrar = đã đăng ký
    if (rec.registrarName && !rec.registrarName.toLowerCase().includes('not found')) return 'taken';
    const raw = (rec.rawText || '').toLowerCase();
    if (raw.includes('no match') || raw.includes('not found') || raw.includes('no entries')) return 'maybe-available';
    if (rec.registrarName) return 'taken';
    return 'unknown';
  } catch (_) {
    return 'unknown';
  }
}

/* ── Kết hợp 3 signal ──
   Logic:
   - Nếu BẤT KỲ signal nào nói "taken"     → TAKEN  (ưu tiên tối đa)
   - Nếu TẤT CẢ signal nói "maybe-available"→ AVAILABLE
   - Còn lại                                 → UNKNOWN
*/
async function combinedCheck(domain) {
  // Chạy RDAP + DNS song song, WHOIS chỉ khi cần
  const [rdap, dnsResult] = await Promise.all([
    rdapCheck(domain),
    dnsCheck(domain),
  ]);

  if (rdap === 'taken' || dnsResult === 'taken') return 'taken';

  // Cả 2 đều "maybe-available" → xác nhận thêm bằng WHOIS
  if (rdap === 'maybe-available' && dnsResult === 'maybe-available') {
    const whois = await whoisCheck(domain);
    if (whois === 'taken') return 'taken';
    if (whois === 'maybe-available') return 'available';
    // WHOIS unknown nhưng 2 signal kia đồng ý → tin là available
    return 'available';
  }

  // Một cái unknown, cái kia maybe-available
  if (rdap === 'maybe-available' || dnsResult === 'maybe-available') {
    return 'unknown';
  }

  return 'unknown';
}

/* ─── Namecheap API pricing ─── */
async function getNamecheapPrice(tld) {
  const apiKey   = process.env.NAMECHEAP_API_KEY;
  const apiUser  = process.env.NAMECHEAP_API_USER;
  const clientIp = process.env.NAMECHEAP_CLIENT_IP || '127.0.0.1';
  if (!apiKey || !apiUser) return null;
  try {
    const { data } = await axios.get('https://api.namecheap.com/xml.response', {
      timeout: 8000,
      params: {
        ApiUser: apiUser, ApiKey: apiKey, UserName: apiUser,
        ClientIp: clientIp,
        Command: 'namecheap.users.getPricing',
        ProductType: 'DOMAIN', ActionName: 'REGISTER',
        ProductName: tld.toLowerCase(),
      },
    });
    const parsed = await parseStringPromise(data, { explicitArray: false });
    const prices = parsed?.ApiResponse?.CommandResponse?.UserGetPricingResult?.ProductType?.ProductCategory?.Product?.Price;
    if (prices) {
      const p = Array.isArray(prices) ? prices[0] : prices;
      return parseFloat(p?.$?.YourPrice || p?.$?.RegularPrice || 0) || null;
    }
  } catch (_) {}
  return null;
}

const priceCache = new Map();

async function getPrice(tld) {
  const key = tld.toLowerCase();
  if (priceCache.has(key)) return priceCache.get(key);
  const price = (await getNamecheapPrice(key)) ?? NC_PRICES[key] ?? null;
  priceCache.set(key, price);
  return price;
}

/* ─── Parse domain list ─── */
function parseDomains(raw) {
  return raw
    .split(/[\n,;\s]+/)
    .map(d => d.trim().toLowerCase()
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split('/')[0]
    )
    .filter(d => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+$/.test(d))
    .filter((d, i, arr) => arr.indexOf(d) === i);
}

/* ─── Domain result cache (TTL = 30 phút) ─── */
const resultCache = new Map();
const CACHE_TTL = 30 * 60 * 1000;

function getCached(domain) {
  const entry = resultCache.get(domain);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) { resultCache.delete(domain); return null; }
  return entry.result;
}

function setCached(domain, result) {
  resultCache.set(domain, { result, ts: Date.now() });
}

// Compound TLDs Namecheap không hỗ trợ đăng ký
const UNSUPPORTED_COMPOUND_TLDS = [
  'ru.com', 'uk.com', 'it.com', 'za.com', 'com.de', 'de.com',
  'br.com', 'mex.com', 'gb.com', 'co.com', 'eu.com', 'cn.com',
  'jpn.com', 'jp.net', 'us.com', 'in.net', 'uk.net', 'us.org',
  'radio.fm',
];

function getCompoundTld(domain) {
  const parts = domain.split('.');
  if (parts.length >= 3) {
    const compound = parts.slice(-2).join('.');
    if (UNSUPPORTED_COMPOUND_TLDS.includes(compound)) return compound;
  }
  return null;
}

/* ─── Check one domain ─── */
async function checkOne(domain) {
  const cached = getCached(domain);
  if (cached) return cached;

  // Compound TLD không được Namecheap hỗ trợ → trả về unsupported ngay
  const compoundTld = getCompoundTld(domain);
  if (compoundTld) {
    return { domain, tld: compoundTld, status: 'unsupported', available: false, price: null, currency: 'USD', ncLink: null };
  }

  const tld = domain.split('.').slice(-1)[0].toLowerCase();

  // Timeout toàn bộ quá trình check trong 15 giây
  const checkWithTimeout = Promise.race([
    combinedCheck(domain),
    new Promise(resolve => setTimeout(() => resolve('unknown'), 15000)),
  ]);

  const [status, price] = await Promise.all([
    checkWithTimeout,
    getPrice(tld),
  ]);

  const result = {
    domain, tld, status,
    available: status === 'available',
    price: status === 'available' ? price : null,
    currency: 'USD',
    ncLink: `https://www.namecheap.com/domains/registration/results/?domain=${encodeURIComponent(domain)}`,
  };

  // Chỉ cache kết quả rõ ràng (taken/available), không cache unknown
  if (status !== 'unknown') setCached(domain, result);

  return result;
}

module.exports = { parseDomains, checkOne };
