const dns = require('dns').promises;

async function lookup(domain) {
  const results = { A: [], AAAA: [], MX: [], NS: [], TXT: [], CNAME: [] };

  await Promise.allSettled([
    dns.resolve4(domain).then(r => { results.A = r; }),
    dns.resolve6(domain).then(r => { results.AAAA = r; }),
    dns.resolveMx(domain).then(r => { results.MX = r; }),
    dns.resolveNs(domain).then(r => { results.NS = r; }),
    dns.resolveTxt(domain).then(r => { results.TXT = r.map(a => a.join('')); }),
    dns.resolveCname(domain).then(r => { results.CNAME = r; }),
  ]);

  return results;
}

module.exports = { lookup };
