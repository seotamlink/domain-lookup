import { useState, useRef, useMemo } from 'react';
import { lookupApi } from '../../api/api';

const PAGE_SIZE = 100;

function fmt(dateStr) { return dateStr || '—'; }

export default function WaybackBulkChecker({ t }) {
  const [input, setInput]     = useState('');
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [filter, setFilter]   = useState('all');
  const [search, setSearch]   = useState('');
  const [sortCol, setSortCol] = useState('totalSnapshots');
  const [sortDir, setSortDir] = useState('desc');
  const [error, setError]     = useState('');
  const [inputOpen, setInputOpen] = useState(true);
  const [page, setPage]       = useState(1);
  const [copied, setCopied]   = useState('');
  const ctrlRef    = useRef(null);
  const resultMap  = useRef(new Map());

  function start() {
    if (!input.trim()) return;
    resultMap.current = new Map();
    setResults([]); setError('');
    setProgress({ done: 0, total: 0 });
    setPage(1); setSearch(''); setFilter('all');
    setRunning(true); setInputOpen(false);

    ctrlRef.current = lookupApi.waybackBulk(input, (ev) => {
      if (ev.type === 'start') {
        setProgress({ done: 0, total: ev.total });
      } else if (ev.type === 'result') {
        resultMap.current.set(ev.domain, ev);
        setResults([...resultMap.current.values()]);
        setProgress(p => ({ ...p, done: p.done + 1 }));
      } else if (ev.type === 'done') {
        setRunning(false);
      } else if (ev.type === 'error') {
        setError(ev.message); setRunning(false);
      }
    });
  }

  function stop() { ctrlRef.current?.abort(); setRunning(false); }

  function toggleSort(col) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('desc'); }
  }

  function copyDomain(domain) {
    navigator.clipboard.writeText(domain);
    setCopied(domain);
    setTimeout(() => setCopied(''), 1500);
  }

  const hasHistoryCount  = useMemo(() => results.filter(r => r.hasHistory).length, [results]);
  const hasRedirectCount = useMemo(() => results.filter(r => r.hasRedirect).length, [results]);

  const filtered = useMemo(() => {
    let list = results;
    if (filter === 'has_history')  list = list.filter(r => r.hasHistory);
    if (filter === 'no_history')   list = list.filter(r => !r.hasHistory);
    if (filter === 'has_redirect') list = list.filter(r => r.hasRedirect);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(r => r.domain.includes(q));
    }
    return list;
  }, [results, filter, search]);

  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    let av = a[sortCol] ?? '', bv = b[sortCol] ?? '';
    if (typeof av === 'boolean') av = av ? 1 : 0;
    if (typeof bv === 'boolean') bv = bv ? 1 : 0;
    if (typeof av === 'number') return sortDir === 'asc' ? av - bv : bv - av;
    return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
  }), [filtered, sortCol, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paginated  = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function goPage(p) { setPage(Math.max(1, Math.min(p, totalPages))); }

  function exportCSV() {
    const header = 'Domain,Has History,First Snapshot,Last Snapshot,Total Snapshots,Has Redirect,Archive URL';
    const rows = sorted.map(r =>
      [r.domain, r.hasHistory, r.firstSnapshot || '', r.lastSnapshot || '', r.totalSnapshots, r.hasRedirect, r.archiveUrl || ''].join(',')
    );
    download(`wayback-bulk-${Date.now()}.csv`, header + '\n' + rows.join('\n'), 'text/csv');
  }

  function exportTXT() {
    download(`wayback-domains-${Date.now()}.txt`, sorted.map(r => r.domain).join('\n'), 'text/plain');
  }

  function copyAll() {
    navigator.clipboard.writeText(sorted.map(r => r.domain).join('\n'));
    setCopied('__all__');
    setTimeout(() => setCopied(''), 1800);
  }

  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
  }

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const SortTh = ({ col, children }) => (
    <th onClick={() => toggleSort(col)} style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}>
      {children} <span style={{ opacity: sortCol === col ? 1 : 0.3 }}>{sortCol === col ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
    </th>
  );

  // Pagination page numbers
  function pageNumbers() {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }

  return (
    <div className="wbc-wrap">

      {/* ── Input panel ── */}
      <div className="wbc-input-card">
        <div className="wbc-input-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>📅</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>Wayback Bulk</div>
              <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>Phân tích lịch sử Wayback Machine — tối đa 500 domain</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
            {/* Progress hiện ngay trên header khi input đóng */}
            {!inputOpen && progress.total > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 180 }}>
                <div className="dc-progress-track" style={{ flex: 1, height: 6 }}>
                  <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <span style={{ fontSize: 12, color: 'var(--text-3)', whiteSpace: 'nowrap' }}>
                  {progress.done}/{progress.total}
                </span>
              </div>
            )}
            {results.length > 0 && !running && (
              <>
                <button className="dc-export-btn" onClick={copyAll}>
                  {copied === '__all__' ? '✓ Copied' : '⎘ Copy'}
                  <span className="dc-export-badge">{sorted.length}</span>
                </button>
                <button className="dc-export-btn" onClick={exportTXT}>↓ TXT</button>
                <button className="dc-export-btn" onClick={exportCSV}>↓ CSV</button>
              </>
            )}
            {running && (
              <button className="dc-btn-check is-stop" style={{ padding: '6px 14px', fontSize: 12 }} onClick={stop}>
                <span className="dc-stop-icon">■</span> Dừng
              </button>
            )}
            <button className="wbc-toggle-btn" onClick={() => setInputOpen(v => !v)}>
              {inputOpen ? '▲ Thu gọn' : '▼ Nhập domain'}
            </button>
          </div>
        </div>

        {inputOpen && (
          <div className="wbc-input-body">
            <textarea
              className="dc-textarea"
              placeholder={'example.com\nexpired-domain.net\nold-site.org\n...'}
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={running}
              rows={6}
            />
            <div className="wbc-input-footer">
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
                {input.trim().split(/\s+/).filter(Boolean).length} domains
              </span>
              {progress.total > 0 && (
                <div className="wbc-progress">
                  <div className="dc-progress-track" style={{ flex: 1 }}>
                    <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-3)', whiteSpace: 'nowrap' }}>
                    {progress.done}/{progress.total} ({pct}%)
                  </span>
                </div>
              )}
              <button
                className={`dc-btn-check ${running ? 'is-stop' : ''}`}
                style={{ flex: 'none', minWidth: 120 }}
                onClick={running ? stop : start}
                disabled={!running && !input.trim()}
              >
                {running ? <><span className="dc-stop-icon">■</span> Dừng</> : 'Phân tích'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Stats bar ── */}
      {results.length > 0 && (
        <div className="wbc-stats-bar">
          <div className="wbc-stat"><span className="wbc-stat-num">{results.length.toLocaleString()}</span><span className="wbc-stat-label">Tổng</span></div>
          <div className="wbc-stat wbc-stat-green"><span className="wbc-stat-num">{hasHistoryCount.toLocaleString()}</span><span className="wbc-stat-label">Có lịch sử</span></div>
          <div className="wbc-stat wbc-stat-red"><span className="wbc-stat-num">{(results.length - hasHistoryCount).toLocaleString()}</span><span className="wbc-stat-label">Không có</span></div>
          <div className="wbc-stat wbc-stat-yellow"><span className="wbc-stat-num">{hasRedirectCount.toLocaleString()}</span><span className="wbc-stat-label">Redirect</span></div>
        </div>
      )}

      {error && <div className="db-alert db-alert-error">{error}</div>}

      {/* ── Results ── */}
      {results.length > 0 && (
        <div className="wbc-results-card">
          {/* Filterbar + Search */}
          <div className="dc-filterbar" style={{ gap: 10 }}>
            <div className="dc-tabs">
              {[
                { key: 'all',          label: `Tất cả (${results.length})` },
                { key: 'has_history',  label: `Có lịch sử (${hasHistoryCount})` },
                { key: 'no_history',   label: `Không có (${results.length - hasHistoryCount})` },
                { key: 'has_redirect', label: `Redirect (${hasRedirectCount})` },
              ].map(f => (
                <button key={f.key} className={`dc-tab ${filter === f.key ? 'dc-tab-on' : ''}`}
                  onClick={() => { setFilter(f.key); setPage(1); }}>
                  {f.label}
                </button>
              ))}
            </div>
            {/* Search box */}
            <div style={{ marginLeft: 'auto', position: 'relative' }}>
              <input
                type="text"
                placeholder="Tìm domain..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                style={{
                  background: 'var(--surface2)', border: '1px solid var(--border)',
                  borderRadius: 'var(--r-sm)', color: 'var(--text)', fontSize: 12,
                  fontFamily: 'inherit', padding: '5px 28px 5px 10px', outline: 'none',
                  width: 180, transition: 'border-color 0.15s',
                }}
                onFocus={e => e.target.style.borderColor = 'var(--c1)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
              {search && (
                <button onClick={() => { setSearch(''); setPage(1); }}
                  style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: 14, lineHeight: 1 }}>
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto' }}>
            <table className="wb-bulk-table">
              <thead>
                <tr>
                  <th style={{ width: 44, textAlign: 'center' }}>#</th>
                  <SortTh col="domain">Domain</SortTh>
                  <SortTh col="firstSnapshot">First Snapshot</SortTh>
                  <SortTh col="lastSnapshot">Last Snapshot</SortTh>
                  <SortTh col="totalSnapshots">Snapshots</SortTh>
                  <th>Redirect</th>
                  <th>Archive</th>
                  <th style={{ width: 48 }}></th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((r, i) => (
                  <tr key={r.domain} className={!r.hasHistory ? 'wb-row-empty' : ''}>
                    <td style={{ textAlign: 'center', color: 'var(--text-3)', fontSize: 11 }}>
                      {(page - 1) * PAGE_SIZE + i + 1}
                    </td>
                    <td className="wb-cell-domain">{r.domain}</td>
                    <td className="wb-cell-date">{fmt(r.firstSnapshot)}</td>
                    <td className="wb-cell-date">{fmt(r.lastSnapshot)}</td>
                    <td className="wb-cell-num">
                      {r.hasHistory ? r.totalSnapshots.toLocaleString() : '—'}
                    </td>
                    <td>
                      {r.hasRedirect
                        ? <span className="wb-badge-redirect">Redirect</span>
                        : r.hasHistory ? <span className="wb-badge-ok">OK</span> : '—'}
                    </td>
                    <td>
                      {r.archiveUrl
                        ? <a href={r.archiveUrl} target="_blank" rel="noopener noreferrer" className="wb-archive-link">Xem →</a>
                        : '—'}
                    </td>
                    <td>
                      <button
                        onClick={() => copyDomain(r.domain)}
                        title="Copy domain"
                        style={{
                          background: copied === r.domain ? 'var(--grad-soft)' : 'none',
                          border: '1px solid ' + (copied === r.domain ? 'var(--border-acc)' : 'transparent'),
                          borderRadius: 5, cursor: 'pointer', padding: '3px 6px',
                          color: copied === r.domain ? 'var(--c1)' : 'var(--text-3)',
                          fontSize: 11, transition: 'all 0.15s',
                        }}
                      >
                        {copied === r.domain ? '✓' : '⎘'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="wbc-pagination">
              <button className="wbc-page-btn" onClick={() => goPage(page - 1)} disabled={page === 1}>‹</button>
              {pageNumbers().map((p, i) =>
                p === '...'
                  ? <span key={i} style={{ padding: '0 4px', color: 'var(--text-3)' }}>…</span>
                  : <button key={p} className={`wbc-page-btn ${page === p ? 'active' : ''}`} onClick={() => goPage(p)}>{p}</button>
              )}
              <button className="wbc-page-btn" onClick={() => goPage(page + 1)} disabled={page === totalPages}>›</button>
              <span style={{ fontSize: 12, color: 'var(--text-3)', marginLeft: 8 }}>
                {sorted.length} kết quả
              </span>
            </div>
          )}
        </div>
      )}

      {!running && results.length === 0 && (
        <div className="dc-empty" style={{ marginTop: 40 }}>
          <div className="dc-empty-orb">📅</div>
          <p className="dc-empty-title">Nhập domain để bắt đầu</p>
          <p className="dc-empty-hint">Kết quả hiện realtime — tối đa 500 domain/lần</p>
        </div>
      )}
    </div>
  );
}
