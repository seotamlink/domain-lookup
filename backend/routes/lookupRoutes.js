const express = require('express');
const auth = require('../middleware/auth');
const { lookupLimiter } = require('../middleware/rateLimiter');
const whoisService = require('../services/whoisService');
const dnsService = require('../services/dnsService');
const reverseIpService = require('../services/reverseIpService');
const waybackService   = require('../services/waybackService');
const domainCheckService = require('../services/domainCheckService');
const historicalDnsService = require('../services/historicalDnsService');

const router = express.Router();

const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

function validateDomain(req, res, next) {
  const { domain } = req.query;
  if (!domain) return res.status(400).json({ message: 'domain parameter is required' });
  if (!DOMAIN_REGEX.test(domain) || domain.length > 253) {
    return res.status(400).json({ message: 'Invalid domain name' });
  }
  next();
}

// GET /api/lookup/whois?domain=example.com
router.get('/whois', auth, lookupLimiter, validateDomain, async (req, res) => {
  try {
    const data = await whoisService.lookup(req.query.domain);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: err.message || 'WHOIS lookup failed' });
  }
});

// GET /api/lookup/dns?domain=example.com
router.get('/dns', auth, lookupLimiter, validateDomain, async (req, res) => {
  try {
    const data = await dnsService.lookup(req.query.domain);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: err.message || 'DNS lookup failed' });
  }
});

// GET /api/lookup/historical-dns?domain=example.com
router.get('/historical-dns', auth, lookupLimiter, validateDomain, async (req, res) => {
  try {
    const data = await historicalDnsService.getHistoricalA(req.query.domain);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: err.message || 'Historical DNS lookup failed' });
  }
});

const IP_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

// GET /api/lookup/reverse-ip?ip=54.153.56.183
router.get('/reverse-ip', auth, lookupLimiter, async (req, res) => {
  const { ip } = req.query;
  if (!ip || !IP_REGEX.test(ip)) {
    return res.status(400).json({ message: 'Invalid IP address' });
  }
  try {
    const data = await reverseIpService.lookup(ip);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: err.message || 'Reverse IP lookup failed' });
  }
});

// POST /api/lookup/snapshots
router.post('/snapshots', auth, lookupLimiter, async (req, res) => {
  const { urls } = req.body;
  if (!Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ message: 'urls array is required' });
  }
  if (urls.length > 5) {
    return res.status(400).json({ message: 'Maximum 5 URLs allowed' });
  }
  try {
    const data = await waybackService.lookup(urls);
    res.json({ success: true, data });
  } catch (err) {
    res.status(502).json({ message: err.message || 'Wayback lookup failed' });
  }
});

// POST /api/lookup/domain-check  — SSE streaming, one result per chunk
router.post('/domain-check', auth, async (req, res) => {
  const { domains: raw } = req.body;
  if (!raw || typeof raw !== 'string') {
    return res.status(400).json({ message: 'domains string is required' });
  }

  const list = domainCheckService.parseDomains(raw);
  if (list.length === 0) {
    return res.status(400).json({ message: 'No valid domains found' });
  }
  if (list.length > 200) {
    return res.status(400).json({ message: 'Maximum 200 domains per request' });
  }

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  send({ type: 'start', total: list.length });

  // Check domains with concurrency 5
  const CONCURRENCY = 5;
  let i = 0;

  async function worker() {
    while (i < list.length) {
      const domain = list[i++];
      try {
        const result = await domainCheckService.checkOne(domain);
        send({ type: 'result', ...result });
      } catch {
        send({ type: 'result', domain, status: 'unknown', available: false, price: null });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  send({ type: 'done', total: list.length });
  res.end();
});

// POST /api/lookup/wayback-bulk — SSE streaming bulk Wayback CDX analysis
router.post('/wayback-bulk', auth, async (req, res) => {
  const { domains: raw } = req.body;
  if (!raw || typeof raw !== 'string')
    return res.status(400).json({ message: 'domains string is required' });

  const list = domainCheckService.parseDomains(raw);
  if (list.length === 0) return res.status(400).json({ message: 'No valid domains found' });
  if (list.length > 500) return res.status(400).json({ message: 'Maximum 500 domains per request' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  send({ type: 'start', total: list.length });

  const CONCURRENCY = 5;
  let idx = 0;
  async function worker() {
    while (idx < list.length) {
      const domain = list[idx++];
      send({ type: 'result', ...await waybackService.analyzeDomain(domain) });
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  send({ type: 'done', total: list.length });
  res.end();
});

module.exports = router;
