import { useState } from 'react';

function formatDate(val) {
  if (!val) return null;
  const str = Array.isArray(val) ? val[0] : String(val);
  const d = new Date(str);
  if (isNaN(d)) return str;
  return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

function Field({ label, value, fullWidth, children }) {
  return (
    <div className="whois-field" style={fullWidth ? { gridColumn: '1 / -1' } : {}}>
      <div className="label">{label}</div>
      <div className={`value ${!value && !children ? 'null' : ''}`}>
        {children || value || '—'}
      </div>
    </div>
  );
}

export default function WhoisPanel({ data, t }) {
  const [showRaw, setShowRaw] = useState(false);

  const statusValues = Array.isArray(data.status) ? data.status
    : data.status ? [data.status] : [];

  const nsValues = Array.isArray(data.nameservers) ? data.nameservers
    : data.nameservers ? [data.nameservers] : [];

  return (
    <>
      <div className="whois-grid">
        <Field label={t.domainName}        value={data.domainName} />
        <Field label={t.registrar}         value={data.registrar} />
        <Field label={t.registrarUrl}      value={data.registrarUrl} />
        <Field label={t.created}           value={formatDate(data.createdDate)} />
        <Field label={t.expires}           value={formatDate(data.expiryDate)} />
        <Field label={t.updated}           value={formatDate(data.updatedDate)} />
        <Field label={t.dnssec}            value={data.dnssec} />
        <Field label={t.registrantOrg}     value={data.registrantOrg} />
        <Field label={t.registrantCountry} value={data.registrantCountry} />

        {statusValues.length > 0 && (
          <Field label={t.status} fullWidth>
            {statusValues.map((s, i) => (
              <span key={i} className="status-badge">{String(s).split(' ')[0]}</span>
            ))}
          </Field>
        )}

        {nsValues.length > 0 && (
          <Field label={t.nameServers} fullWidth>
            {nsValues.map((ns, i) => <div key={i}>{String(ns)}</div>)}
          </Field>
        )}
      </div>

      <button className="raw-toggle" onClick={() => setShowRaw(v => !v)}>
        <span>{showRaw ? '▾' : '▸'}</span>
        {showRaw ? t.hideRaw : t.showRaw}
      </button>
      {showRaw && (
        <pre className="raw-data">{JSON.stringify(data.raw, null, 2)}</pre>
      )}
    </>
  );
}
