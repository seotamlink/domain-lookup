import { useState, useRef, useMemo } from 'react';
import { lookupApi } from '../api/api';

function download(filename, content, mime) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([content], { type: mime })),
    download: filename,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ── Compound TLD list để tách SLD đúng ── */
const COMPOUND_TLDS = new Set([
  'co.uk','co.jp','co.in','co.nz','co.za',
  'com.au','com.br','com.cn','com.mx','com.sg',
  'ru.com','uk.com','it.com','za.com','com.de','de.com',
  'br.com','mex.com','gb.com','co.com','eu.com','cn.com',
  'jpn.com','jp.net','us.com','in.net','uk.net','us.org','radio.fm',
]);

function getSLD(domain) {
  const parts = domain.split('.');
  if (parts.length >= 3 && COMPOUND_TLDS.has(parts.slice(-2).join('.'))) {
    return parts.slice(0, -2).join('.');
  }
  return parts.slice(0, -1).join('.');
}

function isSubdomain(domain) {
  return getSLD(domain).includes('.');
}

function parseDomainList(raw) {
  return [...new Set(
    raw.split(/[\n,;\s]+/)
      .map(d => d.trim().toLowerCase()
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('/')[0])
      .filter(d => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+$/.test(d))
  )];
}

/* ─── Single result row ─── */
function DomainRow({ r, index }) {
  const isAvail       = r.status === 'available';
  const isTaken       = r.status === 'taken';
  const isUnsupported = r.status === 'unsupported';

  const pillLabel = isAvail       ? '✓ Free'
                  : isTaken       ? '✗ Taken'
                  : isUnsupported ? '⊘ Unsupported'
                  :                 '? Unknown';

  return (
    <div className={`dc-row dc-row-${r.status}`} style={{ animationDelay: `${Math.min(index, 30) * 25}ms` }}>
      <div className="dc-row-left">
        <span className="dc-row-num">{index + 1}</span>
        <div className="dc-row-name">
          <span className="dc-row-sld">{getSLD(r.domain)}</span>
          <span className="dc-row-tld">.{r.domain.slice(getSLD(r.domain).length + 1)}</span>
        </div>
      </div>
      <div className="dc-row-right">
        <span className={`dc-pill dc-pill-${r.status}`}>{pillLabel}</span>
        {isAvail && r.price != null && (
          <div className="dc-row-price">
            <span className="dc-price-num">${r.price.toFixed(2)}</span>
            <span className="dc-price-per">/năm</span>
          </div>
        )}
        {isAvail && (
          <a href={r.ncLink} target="_blank" rel="noopener noreferrer" className="dc-cta-buy">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>
            Mua ngay
          </a>
        )}
        {isTaken && r.ncLink && (
          <a href={r.ncLink} target="_blank" rel="noopener noreferrer" className="dc-cta-view">
            Xem ↗
          </a>
        )}
      </div>
    </div>
  );
}

/* ─── Excluded row ─── */
function ExcludedRow({ domain, reason, index }) {
  return (
    <div className="dc-row dc-row-excluded" style={{ opacity: 0.5, animationDelay: `${Math.min(index, 30) * 15}ms` }}>
      <div className="dc-row-left">
        <span className="dc-row-num">{index + 1}</span>
        <div className="dc-row-name">
          <span className="dc-row-sld" style={{ color: 'var(--text-muted)' }}>{domain}</span>
        </div>
      </div>
      <div className="dc-row-right">
        <span className="dc-pill" style={{ background: 'var(--surface2)', color: 'var(--text-faint)', borderColor: 'var(--border)', fontSize: 10 }}>
          {reason}
        </span>
      </div>
    </div>
  );
}

/* ─── Main component ─── */
export default function DomainChecker() {
  const [input, setInput]         = useState('');
  const [results, setResults]     = useState([]);
  const [excluded, setExcluded]   = useState([]);
  const [running, setRunning]     = useState(false);
  const [progress, setProgress]   = useState({ done: 0, total: 0 });
  const [filter, setFilter]       = useState('all');
  const [tab, setTab]             = useState('checked'); // 'checked' | 'excluded'
  const [search, setSearch]       = useState('');
  // Pre-filters
  const [minLen, setMinLen]       = useState('');
  const [maxLen, setMaxLen]       = useState('');
  const [noSub, setNoSub]         = useState(true);
  const ctrlRef = useRef(null);

  function handleCheck() {
    if (running) { ctrlRef.current?.abort(); setRunning(false); return; }
    if (!input.trim()) return;

    // Pre-filter client-side
    const all = parseDomainList(input);
    const excl = [];
    const toCheck = [];

    for (const d of all) {
      const sld    = getSLD(d);
      const first  = sld.split('.')[0]; // first label (innermost SLD)
      const subdom = isSubdomain(d);

      if (noSub && subdom) {
        excl.push({ domain: d, reason: 'Subdomain' });
        continue;
      }
      if (minLen !== '' && first.length < parseInt(minLen)) {
        excl.push({ domain: d, reason: `< ${minLen} ký tự` });
        continue;
      }
      if (maxLen !== '' && first.length > parseInt(maxLen)) {
        excl.push({ domain: d, reason: `> ${maxLen} ký tự` });
        continue;
      }
      toCheck.push(d);
    }

    setExcluded(excl);
    setResults([]);
    setProgress({ done: 0, total: 0 });
    setRunning(true);
    setTab('checked');
    setFilter('all');

    if (toCheck.length === 0) { setRunning(false); return; }

    ctrlRef.current = lookupApi.checkDomains(toCheck.join('\n'), ev => {
      if      (ev.type === 'start')  setProgress({ done: 0, total: ev.total });
      else if (ev.type === 'result') { setResults(p => [...p, ev]); setProgress(p => ({ ...p, done: p.done + 1 })); }
      else if (ev.type === 'done' || ev.type === 'error') setRunning(false);
    });
  }

  const available = useMemo(() => results.filter(r => r.available), [results]);
  const taken     = useMemo(() => results.filter(r => r.status === 'taken').length, [results]);
  const unknown   = useMemo(() => results.filter(r => r.status === 'unknown').length, [results]);

  const filtered = useMemo(() => {
    let list = results;
    if (filter === 'available') list = list.filter(r => r.available);
    if (filter === 'taken')     list = list.filter(r => r.status === 'taken');
    if (filter === 'unknown')   list = list.filter(r => r.status === 'unknown');
    if (search.trim()) list = list.filter(r => r.domain.includes(search.toLowerCase()));
    return list;
  }, [results, filter, search]);

  const filteredExcl = useMemo(() => {
    if (!search.trim()) return excluded;
    return excluded.filter(e => e.domain.includes(search.toLowerCase()));
  }, [excluded, search]);

  const pct = progress.total ? Math.round(progress.done / progress.total * 100) : 0;
  const domainCount = parseDomainList(input).length;
  const hasResults = results.length > 0 || excluded.length > 0;

  return (
    <div className="dc-root">

      {/* ══ INPUT PANEL ══ */}
      <div className="dc-input-panel">

        <div className="dc-input-header">
          <div className="dc-input-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </div>
          <div>
            <div className="dc-input-title">Domain Checker</div>
            <div className="dc-input-sub">Kiểm tra và mua domain qua Namecheap</div>
          </div>
        </div>

        {/* Textarea */}
        <textarea
          className="dc-textarea"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={'example.com&#10;mydomain.io&#10;startup.ai&#10;coolbrand.xyz'}
          rows={8}
          spellCheck={false}
        />
        <div className="dc-textarea-meta">
          <span>{domainCount > 0 ? `${domainCount} domains` : 'Mỗi dòng 1 domain'}</span>
          <span>Tối đa 200</span>
        </div>

        {/* ── Pre-filters ── */}
        <div className="dc-prefilters">
          <div className="dc-prefilter-row">
            <label className="dc-prefilter-label">Độ dài SLD</label>
            <div className="dc-len-inputs">
              <input
                type="number" min="1" max="63"
                className="dc-len-input"
                placeholder="Min"
                value={minLen}
                onChange={e => setMinLen(e.target.value)}
              />
              <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>–</span>
              <input
                type="number" min="1" max="63"
                className="dc-len-input"
                placeholder="Max"
                value={maxLen}
                onChange={e => setMaxLen(e.target.value)}
              />
            </div>
          </div>
          <label className="dc-toggle-row">
            <div
              className={`dc-toggle ${noSub ? 'dc-toggle-on' : ''}`}
              onClick={() => setNoSub(v => !v)}
            >
              <div className="dc-toggle-thumb" />
            </div>
            <span className="dc-prefilter-label">Loại subdomain</span>
          </label>
        </div>

        {/* Progress */}
        {progress.total > 0 && (
          <div className="dc-progress">
            <div className="dc-progress-track">
              <div className="dc-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="dc-progress-meta">
              <span>{running ? `Đang kiểm tra… ${progress.done}/${progress.total}` : `✓ Hoàn tất ${progress.total} domains`}</span>
              <strong>{pct}%</strong>
            </div>
          </div>
        )}

        {/* Check button */}
        <button className={`dc-btn-check ${running ? 'is-stop' : ''}`} onClick={handleCheck}>
          {running
            ? <><span className="dc-stop-icon">■</span> Dừng lại</>
            : <><span>⚡</span> Kiểm tra ngay</>
          }
        </button>

        {/* Stats */}
        {hasResults && (
          <div className="dc-stats-grid">
            <div className="dc-stat-box dc-stat-avail">
              <div className="dc-stat-val">{available.length}</div>
              <div className="dc-stat-key">Available</div>
            </div>
            <div className="dc-stat-box dc-stat-taken">
              <div className="dc-stat-val">{taken}</div>
              <div className="dc-stat-key">Taken</div>
            </div>
            <div className="dc-stat-box dc-stat-unk">
              <div className="dc-stat-val">{unknown}</div>
              <div className="dc-stat-key">Unknown</div>
            </div>
            <div className="dc-stat-box" style={{ borderColor: 'rgba(248,113,113,0.2)' }}>
              <div className="dc-stat-val" style={{ color: 'var(--text-muted)' }}>{excluded.length}</div>
              <div className="dc-stat-key">Bị loại</div>
            </div>
          </div>
        )}

        {/* Export */}
        {available.length > 0 && (
          <div className="dc-export-row">
            <button className="dc-export-btn" onClick={() =>
              download('available.txt', available.map(r => r.domain).join('\n'), 'text/plain')
            }>
              ↓ TXT <span className="dc-export-badge">{available.length}</span>
            </button>
            <button className="dc-export-btn" onClick={() => {
              const rows = ['Domain,Status,Price (USD),Namecheap URL'];
              results.forEach(r => rows.push(`${r.domain},${r.status},${r.price ?? ''},${r.ncLink ?? ''}`));
              download('domain-check.csv', rows.join('\n'), 'text/csv');
            }}>
              ↓ CSV <span className="dc-export-badge">{results.length}</span>
            </button>
          </div>
        )}
      </div>

      {/* ══ RESULTS PANEL ══ */}
      <div className="dc-results-panel">

        {!hasResults && !running ? (
          <div className="dc-empty">
            <div className="dc-empty-orb">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
              </svg>
            </div>
            <p className="dc-empty-title">Nhập domain để bắt đầu</p>
            <p className="dc-empty-hint">Kết quả sẽ hiện theo thời gian thực</p>
          </div>
        ) : (
          <>
            {/* Top tab: Đã check / Bị loại */}
            <div className="dc-filterbar">
              <div className="dc-tabs">
                <button
                  className={`dc-tab ${tab === 'checked' ? 'dc-tab-on' : ''}`}
                  onClick={() => setTab('checked')}
                >
                  Sau lọc <span className="dc-tab-n">{results.length}</span>
                </button>
                <button
                  className={`dc-tab ${tab === 'excluded' ? 'dc-tab-on' : ''}`}
                  onClick={() => setTab('excluded')}
                >
                  Bị loại <span className="dc-tab-n">{excluded.length}</span>
                </button>
              </div>
              <input
                className="dc-search-input"
                placeholder="Tìm domain…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {/* Sub-filter tabs (only on checked tab) */}
            {tab === 'checked' && (
              <div className="dc-subtabs">
                {[
                  { k: 'all',       label: 'Tất cả',    n: results.length   },
                  { k: 'available', label: '✓ Free',    n: available.length },
                  { k: 'taken',     label: '✗ Taken',   n: taken            },
                  { k: 'unknown',   label: '? Unknown', n: unknown          },
                ].map(t => (
                  <button key={t.k}
                    className={`dc-subtab ${filter === t.k ? 'dc-subtab-on' : ''}`}
                    onClick={() => setFilter(t.k)}
                  >
                    {t.label} <span className="dc-tab-n">{t.n}</span>
                  </button>
                ))}
              </div>
            )}

            {/* List */}
            <div className="dc-list">
              {tab === 'checked' ? (
                <>
                  {filtered.length === 0 && !running && (
                    <div className="dc-empty-inline">Không có domain nào khớp</div>
                  )}
                  {filtered.map((r, i) => <DomainRow key={r.domain} r={r} index={i} />)}
                  {running && (
                    <div className="dc-checking-row">
                      <span className="dc-dot-anim" /><span className="dc-dot-anim" /><span className="dc-dot-anim" />
                      <span className="dc-checking-text">Đang kiểm tra…</span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {filteredExcl.length === 0 && (
                    <div className="dc-empty-inline">Không có domain nào bị loại</div>
                  )}
                  {filteredExcl.map((e, i) => (
                    <ExcludedRow key={e.domain} domain={e.domain} reason={e.reason} index={i} />
                  ))}
                </>
              )}
            </div>

            {tab === 'checked' && filtered.length > 0 && (
              <div className="dc-list-footer">
                {filtered.length}/{results.length} domains
                <span className="dc-list-note"> · Giá từ Namecheap, có thể thay đổi khi thanh toán</span>
              </div>
            )}
            {tab === 'excluded' && filteredExcl.length > 0 && (
              <div className="dc-list-footer">
                {filteredExcl.length} domain bị loại bởi bộ lọc
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
