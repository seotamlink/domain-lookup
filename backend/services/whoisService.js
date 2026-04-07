const whoiser = require('whoiser');

async function lookup(domain) {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('WHOIS lookup timed out')), 10000)
  );

  const query = whoiser(domain, { follow: 1, timeout: 9000 });
  const raw = await Promise.race([query, timeout]);

  // whoiser returns an object keyed by WHOIS server
  const firstKey = Object.keys(raw)[0];
  if (!firstKey) throw new Error('No WHOIS data returned');

  const data = raw[firstKey];

  // Normalise common field names across TLDs
  const get = (...keys) => {
    for (const k of keys) {
      const val = data[k];
      if (val && val !== 'REDACTED FOR PRIVACY') return val;
    }
    return null;
  };

  return {
    domainName:   get('Domain Name', 'domain name'),
    registrar:    get('Registrar', 'Registrar Name'),
    registrarUrl: get('Registrar URL'),
    createdDate:  get('Creation Date', 'Created Date', 'Domain Registration Date'),
    expiryDate:   get('Registry Expiry Date', 'Expiration Date', 'Domain Expiration Date', 'Registrar Registration Expiration Date'),
    updatedDate:  get('Updated Date', 'Last Updated On'),
    status:       get('Domain Status'),
    nameservers:  get('Name Server'),
    dnssec:       get('DNSSEC'),
    registrantOrg: get('Registrant Organization'),
    registrantCountry: get('Registrant Country'),
    raw: data,
  };
}

module.exports = { lookup };
