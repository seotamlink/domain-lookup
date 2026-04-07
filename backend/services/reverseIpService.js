const axios = require('axios');

// Ordered longest-first so compound TLDs match before simple ones
const KNOWN_SUFFIXES = [
  'it.com', 'ru.com', 'za.com', 'com.de', 'radio.fm',
  'uk.com', 'jp.net', 'us.com', 'in.net', 'uk.net',
  'de.com', 'br.com', 'mex.com', 'gb.com', 'co.com',
  'eu.com', 'cn.com', 'jpn.com', 'us.org',
  'io', 'vn', 'com',
];

function extractSuffix(domain) {
  const d = domain.toLowerCase();
  for (const s of KNOWN_SUFFIXES) {
    if (d === s || d.endsWith('.' + s)) return s;
  }
  return d.split('.').slice(-1)[0]; // fallback: last label
}

function isTrend(d) { return !!extractSuffix(d) && KNOWN_SUFFIXES.includes(extractSuffix(d)); }

const DOMAIN_RE = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
function isValidDomain(d) { return d && DOMAIN_RE.test(d) && d.length <= 253; }

function uniq(arr) {
  const seen = new Set();
  const out = [];
  for (const d of arr) {
    const k = d.toLowerCase().trim();
    if (k && !seen.has(k)) { seen.add(k); out.push(k); }
  }
  return out;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const BROWSER = { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' };

/* ─────────────────────────────────────────────
   SOURCE 1 · HackerTarget  (≤500, text/plain)
───────────────────────────────────────────── */
async function fromHackerTarget(ip) {
  try {
    const { data } = await axios.get(
      `https://api.hackertarget.com/reverseiplookup/?q=${ip}`,
      { timeout: 12000, responseType: 'text' }
    );
    const t = String(data).trim();
    if (t.startsWith('error') || t.includes('No DNS') || t.includes('API count')) return [];
    return t.split('\n').map(d => d.trim()).filter(isValidDomain);
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 2 · RapidDNS  (HTML parse, up to 5000+)
───────────────────────────────────────────── */
async function fromRapidDNS(ip) {
  try {
    const { data } = await axios.get(
      `https://rapiddns.io/sameip/${ip}?full=1`,
      { timeout: 20000, responseType: 'text', headers: { ...BROWSER, Referer: 'https://rapiddns.io/' } }
    );
    const html = String(data);
    // grab all <td> text; domain cells come first in each row
    const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    const out = [];
    for (const row of rows) {
      const cells = [...row[1].matchAll(/<td[^>]*>([^<]+)<\/td>/gi)];
      if (cells.length > 0) {
        const candidate = cells[0][1].trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
        if (isValidDomain(candidate)) out.push(candidate);
      }
    }
    return out;
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 3 · YouGetSignal  (paginated JSON, ≤1000)
───────────────────────────────────────────── */
async function fromYouGetSignal(ip) {
  const domains = [];
  const post = (page) => axios.post(
    'https://domains.yougetsignal.com/domains.php',
    new URLSearchParams({ remoteAddress: ip, currentPage: String(page), pageSize: '100' }),
    {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: 'https://www.yougetsignal.com/tools/web-sites-on-web-server/',
        'X-Requested-With': 'XMLHttpRequest',
        ...BROWSER,
      },
    }
  );
  try {
    const res1 = await post(1);
    const j = res1.data;
    if (j.status !== 'Success' || !Array.isArray(j.domainArray)) return [];
    j.domainArray.forEach(([d]) => { if (isValidDomain(d)) domains.push(d); });

    const totalPages = Math.min(Math.ceil(parseInt(j.totalRecordCount || '0', 10) / 100), 10);
    if (totalPages > 1) {
      const rest = await Promise.allSettled(
        Array.from({ length: totalPages - 1 }, (_, i) => post(i + 2))
      );
      for (const r of rest) {
        if (r.status === 'fulfilled' && Array.isArray(r.value.data?.domainArray))
          r.value.data.domainArray.forEach(([d]) => { if (isValidDomain(d)) domains.push(d); });
      }
    }
  } catch { /* ignore */ }
  return domains;
}

/* ─────────────────────────────────────────────
   SOURCE 4 · Shodan InternetDB  (free JSON, PTR+SNI)
───────────────────────────────────────────── */
async function fromShodan(ip) {
  try {
    const { data } = await axios.get(`https://internetdb.shodan.io/${ip}`, { timeout: 8000 });
    return Array.isArray(data.hostnames) ? data.hostnames.filter(isValidDomain) : [];
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 5 · urlscan.io  (free JSON, up to 10 000/req, paginated)
───────────────────────────────────────────── */
async function fromUrlscan(ip) {
  const domains = new Set();
  try {
    let searchAfter = null;
    for (let i = 0; i < 5; i++) {          // up to 50 000 scan records
      const params = new URLSearchParams({ q: `ip:${ip}`, size: '10000', fields: 'page.domain' });
      if (searchAfter) params.set('search_after', searchAfter);

      const { data } = await axios.get(
        `https://urlscan.io/api/v1/search/?${params}`,
        { timeout: 25000, headers: { Accept: 'application/json', ...BROWSER } }
      );
      if (!Array.isArray(data.results) || data.results.length === 0) break;

      for (const r of data.results) {
        const d = r.page?.domain;
        if (d && isValidDomain(d)) domains.add(d.toLowerCase());
      }

      if (data.results.length < 10000) break;
      const last = data.results[data.results.length - 1];
      searchAfter = last?.sort ? last.sort.join(',') : null;
      if (!searchAfter) break;
    }
  } catch { /* ignore */ }
  return [...domains];
}

/* ─────────────────────────────────────────────
   SOURCE 6 · ViewDNS.info  (HTML scrape, ~500)
───────────────────────────────────────────── */
async function fromViewDNS(ip) {
  try {
    const { data } = await axios.get(
      `https://viewdns.info/reverseip/?host=${ip}`,
      { timeout: 12000, responseType: 'text', headers: { ...BROWSER, Referer: 'https://viewdns.info/' } }
    );
    return [...String(data).matchAll(/<td[^>]*>([a-z0-9][a-z0-9.-]{1,251}[a-z0-9])<\/td>/gi)]
      .map(m => m[1].toLowerCase())
      .filter(isValidDomain);
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 7 · OTX AlienVault  (free JSON, passive DNS, paginated)
   endpoint: /api/v1/indicators/IPv4/{ip}/passive_dns
───────────────────────────────────────────── */
async function fromOTX(ip) {
  const domains = new Set();
  try {
    let page = 1;
    while (page <= 5) {                       // cap at 5 pages × 500 = 2500
      const { data } = await axios.get(
        `https://otx.alienvault.com/api/v1/indicators/IPv4/${ip}/passive_dns`,
        { timeout: 12000, params: { limit: 500, page }, headers: { Accept: 'application/json' } }
      );
      const list = data?.passive_dns ?? [];
      if (list.length === 0) break;
      for (const r of list) {
        const h = (r.hostname || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
        if (isValidDomain(h)) domains.add(h);
      }
      if (!data.has_next) break;
      page++;
    }
  } catch { /* ignore */ }
  return [...domains];
}

/* ─────────────────────────────────────────────
   SOURCE 8 · Robtex Free API  (JSON, active+passive DNS)
   endpoint: https://freeapi.robtex.com/ipquery/{ip}
───────────────────────────────────────────── */
async function fromRobtex(ip) {
  try {
    const { data } = await axios.get(
      `https://freeapi.robtex.com/ipquery/${ip}`,
      { timeout: 10000, headers: { Accept: 'application/json' } }
    );
    const out = [];
    for (const key of ['act', 'pas']) {
      if (Array.isArray(data[key])) {
        for (const r of data[key]) {
          const d = (r.o || '').toLowerCase().replace(/\.$/, '');
          if (isValidDomain(d)) out.push(d);
        }
      }
    }
    return out;
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 9 · ThreatCrowd  (free JSON, resolutions)
   endpoint: https://www.threatcrowd.org/searchApi/v2/ip/report/
───────────────────────────────────────────── */
async function fromThreatCrowd(ip) {
  try {
    const { data } = await axios.get(
      `https://www.threatcrowd.org/searchApi/v2/ip/report/`,
      { timeout: 10000, params: { ip }, headers: { Accept: 'application/json' } }
    );
    if (data?.response_code !== '1' || !Array.isArray(data.resolutions)) return [];
    return data.resolutions
      .map(r => (r.domain || '').toLowerCase().replace(/\.$/, ''))
      .filter(isValidDomain);
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 10 · DNSlytics  (HTML scrape)
   endpoint: https://dnslytics.com/reverse-ip/{ip}
───────────────────────────────────────────── */
async function fromDNSlytics(ip) {
  try {
    const { data } = await axios.get(
      `https://dnslytics.com/reverse-ip/${ip}`,
      { timeout: 15000, responseType: 'text', headers: { ...BROWSER, Referer: 'https://dnslytics.com/' } }
    );
    const html = String(data);
    // Domains appear as links: <a href="/domain/example.com">example.com</a>
    const matches = [...html.matchAll(/href="\/domain\/([^"]+)"/gi)];
    return matches.map(m => m[1].toLowerCase().trim()).filter(isValidDomain);
  } catch { return []; }
}

/* ─────────────────────────────────────────────
   SOURCE 11 · Netcraft  (HTML scrape, search by IP)
───────────────────────────────────────────── */
async function fromNetcraft(ip) {
  try {
    const { data } = await axios.get(
      `https://searchdns.netcraft.com/`,
      {
        timeout: 15000,
        responseType: 'text',
        params: { restriction: 'site+contains', host: ip, lookup: 'ip' },
        headers: { ...BROWSER, Referer: 'https://searchdns.netcraft.com/' },
      }
    );
    const html = String(data);
    // Domain links: <a href="https://toolbar.netcraft.com/site_report?url=http://example.com">example.com</a>
    const matches = [...html.matchAll(/site_report\?url=https?:\/\/([^"&\/\s]+)/gi)];
    return matches.map(m => m[1].toLowerCase()).filter(isValidDomain);
  } catch { return []; }
}

/* ─── Helper: giới hạn thời gian mỗi source ─── */
function withTimeout(promise, ms, label) {
  const timer = new Promise(resolve => setTimeout(() => {
    console.warn(`[reverseIP] ${label} timed out after ${ms}ms`);
    resolve([]);
  }, ms));
  return Promise.race([promise, timer]);
}

/* ─── Helper: retry 1 lần nếu source trả về [] ─── */
async function withRetry(fn, label) {
  const result = await fn();
  if (result.length > 0) return result;
  console.log(`[reverseIP] ${label} returned 0, retrying...`);
  return fn();
}

/* ═══════════════════════════════════════
   MAIN LOOKUP
═══════════════════════════════════════ */
async function lookup(ip) {
  // IP info
  let ipInfo = {};
  try {
    const { data } = await axios.get(
      `http://ip-api.com/json/${ip}?fields=status,country,regionName,city,isp,org,as`,
      { timeout: 5000 }
    );
    if (data.status === 'success')
      ipInfo = { country: data.country, region: data.regionName, city: data.city, isp: data.isp, org: data.org, as: data.as };
  } catch { /* ignore */ }

  // Fire all 11 sources in parallel, mỗi source có timeout riêng
  const [ht, rd, ygs, sh, us, vd, otx, rb, tc, dl, nc] = await Promise.all([
    withTimeout(fromHackerTarget(ip),  15000, 'HackerTarget'),
    withTimeout(fromRapidDNS(ip),      25000, 'RapidDNS'),
    withTimeout(fromYouGetSignal(ip),  15000, 'YouGetSignal'),
    withTimeout(fromShodan(ip),        10000, 'Shodan'),
    withTimeout(fromUrlscan(ip),       30000, 'urlscan'),
    withTimeout(fromViewDNS(ip),       15000, 'ViewDNS'),
    withTimeout(fromOTX(ip),           15000, 'OTX'),
    withTimeout(fromRobtex(ip),        12000, 'Robtex'),
    withTimeout(withRetry(() => fromThreatCrowd(ip), 'ThreatCrowd'), 20000, 'ThreatCrowd'),
    withTimeout(withRetry(() => fromDNSlytics(ip),   'DNSlytics'),   20000, 'DNSlytics'),
    withTimeout(withRetry(() => fromNetcraft(ip),    'Netcraft'),    20000, 'Netcraft'),
  ]);

  // Merge & deduplicate
  const merged = uniq([...ht, ...rd, ...ygs, ...sh, ...us, ...vd, ...otx, ...rb, ...tc, ...dl, ...nc])
    .filter(isValidDomain);

  // Tag
  const tagged = merged.map(domain => {
    const suffix = extractSuffix(domain);
    return { domain, suffix, trend: KNOWN_SUFFIXES.includes(suffix) };
  });

  tagged.sort((a, b) => {
    if (b.trend !== a.trend) return b.trend - a.trend;
    return a.domain.localeCompare(b.domain);
  });

  // TLD summary — count by suffix, ordered by KNOWN_SUFFIXES priority then count
  const tldMap = {};
  for (const { suffix } of tagged) tldMap[suffix] = (tldMap[suffix] || 0) + 1;
  const tlds = Object.entries(tldMap)
    .sort((a, b) => {
      const ai = KNOWN_SUFFIXES.indexOf(a[0]);
      const bi = KNOWN_SUFFIXES.indexOf(b[0]);
      if (ai !== -1 && bi === -1) return -1;
      if (bi !== -1 && ai === -1) return 1;
      return b[1] - a[1];
    })
    .map(([tld, count]) => ({ tld, count }));

  const sources = {
    hackertarget:  ht.length,
    rapiddns:      rd.length,
    yougetsignal:  ygs.length,
    shodan:        sh.length,
    urlscan:       us.length,
    viewdns:       vd.length,
    otx:           otx.length,
    robtex:        rb.length,
    threatcrowd:   tc.length,
    dnslytics:     dl.length,
    netcraft:      nc.length,
  };

  return { ip, ipInfo, total: tagged.length, domains: tagged, tlds, sources };
}

module.exports = { lookup };
