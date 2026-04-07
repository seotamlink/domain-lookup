import { useState, useMemo } from 'react';

const PAGE_SIZE = 100;

function IpInfoCard({ label, value }) {
  return (
    <div className="whois-field">
      <div className="label">{label}</div>
      <div className={`value ${!value ? 'null' : ''}`}>{value || '—'}</div>
    </div>
  );
}

export default function ReverseIpPanel({ data, t }) {
  const { ip, ipInfo, total, domains = [], tlds = [], sources } = data;

  const [search, setSearch] = useState('');
  const [activeTld, setActiveTld] = useState('');
  const [trendOnly, setTrendOnly] = useState(false);
  const [page, setPage] = useState(1);

  const trendCount = useMemo(() => domains.filter(d => d.trend).length, [domains]);

  // Filtered list
  const filtered = useMemo(() => {
    let list = domains;
    if (trendOnly) list = list.filter(d => d.trend);
    if (activeTld) list = list.filter(d => d.suffix === activeTld);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(d => d.domain.includes(q));
    }
    return list;
  }, [domains, activeTld, search, trendOnly]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleSearch(e) {
    setSearch(e.target.value);
    setPage(1);
  }

  function handleTld(tld) {
    setActiveTld(prev => prev === tld ? '' : tld);
    setPage(1);
  }

  function handleTrendToggle() {
    setTrendOnly(v => !v);
    setActiveTld('');
    setPage(1);
  }

  function exportCSV() {
    const rows = ['#,Domain,TLD,Trend'];
    filtered.forEach((d, i) => {
      rows.push(`${i + 1},${d.domain},${d.suffix},${d.trend ? 'yes' : 'no'}`);
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reverse-ip-${ip}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyAll() {
    navigator.clipboard.writeText(filtered.map(d => d.domain).join('\n'));
  }

  // All TLD chips from results
  const topTlds = tlds;

  return (
    <>
      {/* IP Info */}
      <div style={{ marginBottom: 24 }}>
        <div className="dns-section-header" style={{ marginBottom: 12 }}>
          <h3 style={{ color: 'var(--text)', fontSize: 14, fontWeight: 700, textTransform: 'none', letterSpacing: 0 }}>
            {t.ipInfo}
          </h3>
          <span className="domain-badge">{ip}</span>
        </div>
        <div className="whois-grid">
          <IpInfoCard label={t.hostingProvider} value={ipInfo.isp} />
          <IpInfoCard label={t.organization}    value={ipInfo.org} />
          <IpInfoCard label={t.country}         value={ipInfo.country} />
          <IpInfoCard label={t.region}          value={ipInfo.region} />
          <IpInfoCard label={t.city}            value={ipInfo.city} />
          <IpInfoCard label={t.asNumber}        value={ipInfo.as} />
        </div>
      </div>

      {/* Source stats */}
      {sources && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
          {[
            { label: 'HackerTarget', count: sources.hackertarget },
            { label: 'RapidDNS',     count: sources.rapiddns },
            { label: 'YouGetSignal', count: sources.yougetsignal },
            { label: 'Shodan',       count: sources.shodan },
            { label: 'urlscan.io',   count: sources.urlscan },
            { label: 'ViewDNS',      count: sources.viewdns },
            { label: 'OTX',          count: sources.otx },
            { label: 'Robtex',       count: sources.robtex },
            { label: 'ThreatCrowd',  count: sources.threatcrowd },
            { label: 'DNSlytics',    count: sources.dnslytics },
            { label: 'Netcraft',     count: sources.netcraft },
          ].map(s => (
            <span key={s.label} style={{
              background: 'var(--surface2)',
              border: '1px solid var(--border)',
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 600,
              padding: '3px 11px',
              color: 'var(--text-muted)',
            }}>
              {s.label}: <span style={{ color: 'var(--accent)' }}>{s.count}</span>
            </span>
          ))}
          <span style={{
            background: 'var(--accent-grad-soft)',
            border: '1px solid rgba(79,110,247,0.2)',
            borderRadius: 20,
            fontSize: 11,
            fontWeight: 700,
            padding: '3px 11px',
            color: 'var(--accent)',
          }}>
            Total unique: {total}
          </span>
        </div>
      )}

      {/* Domain list header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ color: 'var(--text)', fontSize: 14, fontWeight: 700 }}>
            {t.domainList}
          </h3>
          <span className="dns-count">
            {filtered.length !== total ? `${filtered.length} / ${total}` : total}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={copyAll} className="raw-toggle" style={{ margin: 0, padding: '6px 12px' }}>
            📋 Copy
          </button>
          <button onClick={exportCSV} className="raw-toggle" style={{ margin: 0, padding: '6px 12px' }}>
            ⬇ CSV
          </button>
        </div>
      </div>

      {total === 0 ? (
        <p className="dns-empty"><span>—</span> {t.noDomainsFound}</p>
      ) : (
        <>
          {/* Search */}
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <span style={{
              position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
              color: 'var(--text-faint)', fontSize: 14, pointerEvents: 'none',
            }}>🔍</span>
            <input
              type="text"
              placeholder="Filter domains..."
              value={search}
              onChange={handleSearch}
              style={{
                width: '100%',
                background: 'var(--surface2)',
                border: '1.5px solid var(--border)',
                borderRadius: 'var(--radius)',
                color: 'var(--text)',
                fontSize: 13,
                fontFamily: 'inherit',
                padding: '9px 12px 9px 36px',
                outline: 'none',
                transition: 'border-color 0.2s, box-shadow 0.2s',
              }}
              onFocus={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-light)'; }}
              onBlur={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
            />
            {search && (
              <button onClick={() => { setSearch(''); setPage(1); }} style={{
                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-muted)', fontSize: 16, lineHeight: 1,
              }}>×</button>
            )}
          </div>

          {/* Trend + TLD filter chips */}
          {topTlds.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {/* Trend filter button */}
              {trendCount > 0 && (
                <button
                  onClick={handleTrendToggle}
                  style={{
                    background: trendOnly ? 'rgba(245,158,11,0.18)' : 'var(--surface2)',
                    border: trendOnly ? '1px solid rgba(245,158,11,0.5)' : '1px solid var(--border)',
                    borderRadius: 20,
                    color: trendOnly ? '#f59e0b' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 12px',
                    transition: 'all 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  ⭐ Trend
                  <span style={{
                    background: trendOnly ? 'rgba(245,158,11,0.25)' : 'var(--surface3)',
                    borderRadius: 10,
                    fontSize: 10,
                    padding: '0 5px',
                    color: trendOnly ? '#f59e0b' : 'var(--text-faint)',
                  }}>{trendCount}</span>
                </button>
              )}

              {/* Divider */}
              {trendCount > 0 && topTlds.length > 0 && (
                <span style={{ width: 1, background: 'var(--border)', alignSelf: 'stretch', margin: '0 2px' }} />
              )}

              {(activeTld || trendOnly) && (
                <button onClick={() => { setActiveTld(''); setTrendOnly(false); setPage(1); }} style={{
                  background: 'var(--red-bg)',
                  border: '1px solid rgba(248,113,113,0.25)',
                  borderRadius: 20,
                  color: 'var(--red)',
                  cursor: 'pointer',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 11px',
                  transition: 'all 0.15s',
                }}>
                  ✕ Xóa lọc
                </button>
              )}
              {topTlds.map(({ tld, count }) => (
                <button
                  key={tld}
                  onClick={() => handleTld(tld)}
                  style={{
                    background: activeTld === tld ? 'var(--accent-grad)' : 'var(--surface2)',
                    border: activeTld === tld ? '1px solid var(--accent)' : '1px solid var(--border)',
                    borderRadius: 20,
                    color: activeTld === tld ? '#fff' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 11px',
                    transition: 'all 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  .{tld}
                  <span style={{
                    background: activeTld === tld ? 'rgba(255,255,255,0.25)' : 'var(--surface3)',
                    borderRadius: 10,
                    fontSize: 10,
                    padding: '0 5px',
                    color: activeTld === tld ? '#fff' : 'var(--text-faint)',
                  }}>{count}</span>
                </button>
              ))}
            </div>
          )}

          {/* Table */}
          {filtered.length === 0 ? (
            <p className="dns-empty">— No matching domains</p>
          ) : (
            <>
              <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden', marginBottom: 14 }}>
                <table className="dns-table">
                  <thead>
                    <tr>
                      <th style={{ width: 52 }}>#</th>
                      <th>{t.domain}</th>
                      <th style={{ width: 70 }}>TLD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.map((item, i) => (
                      <tr key={item.domain}>
                        <td style={{ color: 'var(--text-faint)', fontSize: 12 }}>
                          {(page - 1) * PAGE_SIZE + i + 1}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {item.trend && (
                              <span style={{
                                fontSize: 9, fontWeight: 700, color: '#f59e0b',
                                background: 'rgba(245,158,11,0.12)',
                                border: '1px solid rgba(245,158,11,0.25)',
                                borderRadius: 4, padding: '1px 5px', letterSpacing: '0.05em',
                              }}>INTL</span>
                            )}
                            <a
                              href={`http://${item.domain}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: 'var(--accent)',
                                textDecoration: 'none',
                                fontFamily: "'SF Mono','Fira Code',monospace",
                                fontSize: 12.5,
                              }}
                            >
                              {item.domain}
                            </a>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-faint)', fontSize: 11, fontWeight: 600 }}>
                          .{item.suffix}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="raw-toggle"
                    style={{ margin: 0, padding: '6px 14px', opacity: page === 1 ? 0.4 : 1 }}
                  >
                    ← Prev
                  </button>

                  {/* Page numbers */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                    .reduce((acc, p, idx, arr) => {
                      if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, i) => (
                      p === '...' ? (
                        <span key={`dots-${i}`} style={{ color: 'var(--text-faint)', padding: '0 4px' }}>…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => setPage(p)}
                          style={{
                            background: page === p ? 'var(--accent-grad)' : 'var(--surface2)',
                            border: '1px solid ' + (page === p ? 'var(--accent)' : 'var(--border)'),
                            borderRadius: 'var(--radius-sm)',
                            color: page === p ? '#fff' : 'var(--text-muted)',
                            cursor: 'pointer',
                            fontSize: 12,
                            fontWeight: 600,
                            fontFamily: 'inherit',
                            width: 34,
                            height: 34,
                            transition: 'all 0.15s',
                          }}
                        >
                          {p}
                        </button>
                      )
                    ))
                  }

                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="raw-toggle"
                    style={{ margin: 0, padding: '6px 14px', opacity: page === totalPages ? 0.4 : 1 }}
                  >
                    Next →
                  </button>

                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
                    Page {page} / {totalPages} · {filtered.length} domains
                  </span>
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
