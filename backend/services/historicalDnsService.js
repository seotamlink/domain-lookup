const axios = require('axios');

const ST_BASE = 'https://api.securitytrails.com/v1';

// Support multiple keys — rotate on quota error (429)
function getApiKeys() {
  const multi = process.env.SECURITYTRAILS_API_KEYS;
  if (multi) return multi.split(',').map(k => k.trim()).filter(Boolean);
  const single = process.env.SECURITYTRAILS_API_KEY;
  return single ? [single] : [];
}

// Calculate duration between two YYYY-MM-DD strings
function duration(first, last) {
  if (!first || !last) return null;
  const d1 = new Date(first);
  const d2 = new Date(last);
  const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
  if (diffDays < 1) return '< 1 day';
  if (diffDays < 30) return `${diffDays} day${diffDays > 1 ? 's' : ''}`;
  const months = Math.round(diffDays / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''}`;
  const years = Math.round(diffDays / 365);
  return `${years} year${years > 1 ? 's' : ''}`;
}

function relativeDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.round((now - d) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'today';
  if (diffDays < 30) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  const months = Math.round(diffDays / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
  const years = (diffDays / 365).toFixed(1);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}

async function getHistoricalA(domain) {
  const keys = getApiKeys();
  if (keys.length === 0) throw new Error('SECURITYTRAILS_API_KEYS not configured');

  let lastErr;
  for (const apiKey of keys) {
    try {
      const { data } = await axios.get(`${ST_BASE}/history/${domain}/dns/a`, {
        headers: { APIKEY: apiKey, Accept: 'application/json' },
        timeout: 15000,
        validateStatus: s => s < 500,
      });

      if (data.status === 429 || data.message?.includes('quota')) {
        lastErr = new Error(`Key quota exceeded`);
        continue; // try next key
      }

      const records = (data.records || []).map(rec => ({
        ipAddresses: rec.values?.map(v => v.ip) || [],
        organizations: rec.organizations || [],
        firstSeen: rec.first_seen || null,
        lastSeen: rec.last_seen || null,
        firstSeenRelative: relativeDate(rec.first_seen),
        lastSeenRelative: relativeDate(rec.last_seen),
        duration: duration(rec.first_seen, rec.last_seen),
      }));

      return { domain, records, pages: data.pages || 1 };
    } catch (err) {
      if (err.response?.status === 429) {
        lastErr = new Error('Quota exceeded, tried all keys');
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error('All API keys failed');
}

module.exports = { getHistoricalA };
