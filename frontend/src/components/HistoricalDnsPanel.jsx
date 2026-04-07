import { useState } from 'react';

function CopyBtn({ text, title = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button onClick={copy} title={title} style={{
      background: 'none', border: 'none', cursor: 'pointer',
      color: copied ? 'var(--c1)' : 'var(--text-faint)',
      fontSize: 12, padding: '2px 4px', lineHeight: 1,
      transition: 'color 0.15s',
    }}>
      {copied ? '✓' : '⎘'}
    </button>
  );
}

export default function HistoricalDnsPanel({ data }) {
  const [copied, setCopied] = useState(false);

  if (!data || !data.records || data.records.length === 0) {
    return <p className="dns-empty"><span>—</span> Không có dữ liệu lịch sử IP</p>;
  }

  const allIps = [...new Set(data.records.flatMap(r => r.ipAddresses))];

  function copyAll() {
    navigator.clipboard.writeText(allIps.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ color: 'var(--text)', fontSize: 14, fontWeight: 700, margin: 0 }}>
            Historical A Records
          </h3>
          <span className="dns-count">{data.records.length}</span>
          <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>· {allIps.length} unique IPs</span>
        </div>
        <button onClick={copyAll} style={{
          background: copied ? 'rgba(34,197,94,0.1)' : 'var(--surface2)',
          border: `1px solid ${copied ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
          borderRadius: 'var(--radius-sm)',
          color: copied ? 'var(--c1)' : 'var(--text-muted)',
          cursor: 'pointer', fontSize: 12, fontWeight: 600,
          fontFamily: 'inherit', padding: '5px 12px',
          display: 'flex', alignItems: 'center', gap: 5,
          transition: 'all 0.15s',
        }}>
          {copied ? '✓ Đã copy' : '⎘ Copy tất cả IP'}
        </button>
      </div>

      {/* Table */}
      <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
        <table className="dns-table">
          <thead>
            <tr>
              <th>IP Address</th>
              <th>Organization</th>
              <th>First Seen</th>
              <th>Last Seen</th>
              <th style={{ width: 100 }}>Duration</th>
            </tr>
          </thead>
          <tbody>
            {data.records.map((rec, i) => (
              <tr key={i}>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {rec.ipAddresses.map(ip => (
                      <div key={ip} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{
                          fontFamily: "'SF Mono','Fira Code',monospace",
                          fontSize: 12.5,
                          color: 'var(--accent)',
                        }}>{ip}</span>
                        <CopyBtn text={ip} title={`Copy ${ip}`} />
                      </div>
                    ))}
                  </div>
                </td>
                <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  {rec.organizations.length > 0 ? rec.organizations.join(', ') : '—'}
                </td>
                <td>
                  {rec.firstSeen ? (
                    <div>
                      <div style={{ fontSize: 12.5, color: 'var(--text)' }}>{rec.firstSeen}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-faint)' }}>({rec.firstSeenRelative})</div>
                    </div>
                  ) : '—'}
                </td>
                <td>
                  {rec.lastSeen ? (
                    <div>
                      <div style={{ fontSize: 12.5, color: 'var(--text)' }}>{rec.lastSeen}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-faint)' }}>({rec.lastSeenRelative})</div>
                    </div>
                  ) : '—'}
                </td>
                <td>
                  <span style={{
                    background: 'var(--surface2)',
                    border: '1px solid var(--border)',
                    borderRadius: 20,
                    fontSize: 11, fontWeight: 600,
                    padding: '2px 10px',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}>
                    {rec.duration || '—'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.pages > 1 && (
        <p style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 10, textAlign: 'right' }}>
          Trang 1 / {data.pages} · SecurityTrails API
        </p>
      )}
    </div>
  );
}
