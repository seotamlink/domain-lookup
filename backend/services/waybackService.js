const axios = require('axios');

const WAYBACK_CDX          = 'http://web.archive.org/cdx/search/cdx';
const WAYBACK_AVAILABILITY = 'https://archive.org/wayback/available';

function extractHostname(input) {
  const raw = input.trim();
  const withProto = raw.startsWith('http') ? raw : 'https://' + raw;
  try {
    return new URL(withProto).hostname.replace(/^www\./, '');
  } catch {
    return raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  }
}

function getStatusMeta(code) {
  const c = parseInt(code);
  if (!c || isNaN(c))       return { label: 'Unknown',         color: 'gray',   icon: '?' };
  if (c >= 200 && c < 300)  return { label: `${c} OK`,         color: 'green',  icon: '✓' };
  if (c === 301)             return { label: '301 Moved',       color: 'yellow', icon: '↗' };
  if (c === 302)             return { label: '302 Found',       color: 'yellow', icon: '↗' };
  if (c >= 300 && c < 400)  return { label: `${c} Redirect`,   color: 'yellow', icon: '↗' };
  if (c === 404)             return { label: '404 Not Found',   color: 'red',    icon: '✕' };
  if (c >= 400 && c < 500)  return { label: `${c} Error`,      color: 'red',    icon: '✕' };
  if (c >= 500)              return { label: `${c} Server Err`, color: 'orange', icon: '!' };
  return { label: String(code), color: 'gray', icon: '?' };
}

function formatDate(ts) {
  if (!ts || ts.length < 12) return ts || '';
  return `${ts.slice(0,4)}-${ts.slice(4,6)}-${ts.slice(6,8)} ${ts.slice(8,10)}:${ts.slice(10,12)}`;
}

function buildThumbnailUrl(timestamp, hostname) {
  return `https://web.archive.org/web/${timestamp}im_/https://${hostname}/`;
}

function buildArchiveUrl(timestamp, hostname) {
  return `https://web.archive.org/web/${timestamp}/https://${hostname}/`;
}

// Resolve redirect target từ Wayback headers
async function resolveRedirectTarget(timestamp, originalUrl, hostname) {
  // Cách 1: GET raw response lấy x-archive-orig-location
  try {
    const rawUrl = `https://web.archive.org/web/${timestamp}id_/${originalUrl}`;
    const res = await axios({
      method: 'GET',
      url: rawUrl,
      maxRedirects: 0,
      timeout: 10000,
      validateStatus: () => true,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DomainLookup/1.0)' }
    });

    const location =
      res.headers['x-archive-orig-location'] ||
      res.headers['x-archive-orig-Location'] ||
      res.headers['location'];

    if (location && location.trim()) {
      let targetUrl = location.trim();
      if (targetUrl.startsWith('/')) targetUrl = `https://${hostname}${targetUrl}`;
      else if (!targetUrl.startsWith('http')) targetUrl = `https://${hostname}/${targetUrl}`;
      try {
        const targetHostname = new URL(targetUrl).hostname.replace(/^www\./, '');
        return targetHostname || null;
      } catch {
        return location.length < 100 ? location : null;
      }
    }
  } catch (err) {
    console.log(`Redirect resolve (1) failed for ${hostname}: ${err.message}`);
  }

  // Cách 2: CDX tìm snapshot tiếp theo
  try {
    const res = await axios.get(WAYBACK_CDX, {
      params: {
        url: originalUrl, output: 'json', limit: 3,
        from: timestamp, filter: 'statuscode:200',
        fl: 'timestamp,original,statuscode'
      },
      timeout: 8000
    });
    const rows = Array.isArray(res.data) ? res.data : [];
    const dataRows = rows[0]?.[0] === 'urlkey' ? rows.slice(1) : rows;
    if (dataRows.length > 0) {
      const targetUrl = dataRows[0][1]; // 'original' field at index 1 after header strip
      if (targetUrl) {
        try {
          const h = new URL(targetUrl.startsWith('http') ? targetUrl : 'https://' + targetUrl)
            .hostname.replace(/^www\./, '');
          if (h !== hostname) return h;
        } catch {}
      }
    }
  } catch {}

  return null;
}

function parseCDXRows(rawRows, hostname) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return [];
  const rows = rawRows[0]?.[0] === 'urlkey' ? rawRows.slice(1) : rawRows;

  return rows
    .filter(row => {
      if (!row || row.length < 5) return false;
      const [, , , mimetype, statuscode] = row;
      if (mimetype && !mimetype.includes('text/html')) return false;
      const c = parseInt(statuscode);
      return c && !isNaN(c);
    })
    .map(row => {
      const [, timestamp, original, mimetype, statuscode, digest, length] = row;
      const status = getStatusMeta(statuscode);
      const isRedirect = parseInt(statuscode) >= 300 && parseInt(statuscode) < 400;
      return {
        timestamp,
        date: formatDate(timestamp),
        originalUrl: original,
        hostname,
        statuscode,
        statusLabel: status.label,
        statusColor: status.color,
        statusIcon:  status.icon,
        isRedirect,
        mimetype: mimetype || null,
        digest: digest || '',
        length: parseInt(length) || 0,
        thumbnailUrl: buildThumbnailUrl(timestamp, hostname),
        archiveUrl:   buildArchiveUrl(timestamp, hostname),
        redirectTarget: null,
      };
    });
}

async function lookup(urls) {
  const results = await Promise.allSettled(
    urls.map(async (rawUrl) => {
      const hostname = extractHostname(rawUrl);
      try {
        const [cdxRes, availRes] = await Promise.allSettled([
          axios.get(WAYBACK_CDX, {
            params: {
              url: hostname + '/',
              output: 'json',
              limit: -20,
              fl: 'urlkey,timestamp,original,mimetype,statuscode,digest,length',
              collapse: 'timestamp:8',
              filter: 'mimetype:text/html',
            },
            timeout: 15000
          }),
          axios.get(WAYBACK_AVAILABILITY, {
            params: { url: hostname },
            timeout: 10000
          })
        ]);

        const rawCDX   = cdxRes.status   === 'fulfilled' ? cdxRes.value.data   : [];
        const availData = availRes.status === 'fulfilled' ? availRes.value.data : {};

        let snapshots = parseCDXRows(rawCDX, hostname);

        // Resolve redirect targets (tối đa 5)
        const redirectSnaps = snapshots.filter(s => s.isRedirect).slice(0, 5);
        if (redirectSnaps.length > 0) {
          const resolved = await Promise.allSettled(
            redirectSnaps.map(s => resolveRedirectTarget(s.timestamp, s.originalUrl, s.hostname))
          );
          resolved.forEach((r, i) => {
            const snap = snapshots.find(s => s.timestamp === redirectSnaps[i].timestamp);
            if (snap) snap.redirectTarget = r.status === 'fulfilled' ? r.value : null;
          });
        }

        const latest = availData?.archived_snapshots?.closest;

        return {
          url: rawUrl,
          hostname,
          snapshots,
          totalFound: snapshots.length,
          latestSnapshot: latest ? {
            timestamp: latest.timestamp,
            date: formatDate(latest.timestamp),
            archiveUrl: buildArchiveUrl(latest.timestamp, hostname),
            status: latest.status,
            available: latest.available
          } : null,
          error: null
        };

      } catch (err) {
        return { url: rawUrl, hostname, snapshots: [], totalFound: 0, latestSnapshot: null, error: err.message };
      }
    })
  );

  return results.map((r, i) => {
    if (r.status === 'fulfilled') return r.value;
    return { url: urls[i], hostname: extractHostname(urls[i]), snapshots: [], totalFound: 0, error: r.reason?.message || 'Failed' };
  });
}

// ── Bulk CDX analysis (used by /wayback-bulk SSE route) ──
const CDX_BULK = 'http://web.archive.org/cdx/search/cdx';

function fmtDate(ts) {
  return ts ? `${ts.slice(0,4)}-${ts.slice(4,6)}-${ts.slice(6,8)}` : null;
}

async function analyzeDomain(domain) {
  try {
    const { data } = await axios.get(CDX_BULK, {
      params: { url: domain, output: 'json', fl: 'timestamp,statuscode', collapse: 'digest', limit: 100000 },
      timeout: 20000,
    });
    if (!Array.isArray(data) || data.length < 2) {
      return { domain, hasHistory: false, firstSnapshot: null, lastSnapshot: null, totalSnapshots: 0, hasRedirect: false };
    }
    const rows = data[0][0] === 'timestamp' ? data.slice(1) : data;
    const timestamps = rows.map(r => r[0]);
    const hasRedirect = rows.some(r => { const s = parseInt(r[1]); return s >= 300 && s < 400; });
    return {
      domain, hasHistory: true,
      firstSnapshot: fmtDate(timestamps[0]),
      lastSnapshot:  fmtDate(timestamps[timestamps.length - 1]),
      totalSnapshots: timestamps.length,
      hasRedirect,
      archiveUrl: `https://web.archive.org/web/*/${domain}`,
    };
  } catch {
    return { domain, hasHistory: false, firstSnapshot: null, lastSnapshot: null, totalSnapshots: 0, hasRedirect: false };
  }
}

module.exports = { lookup, analyzeDomain };
