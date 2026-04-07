import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { lookupApi } from '../api/api';
import WhoisPanel from '../components/WhoisPanel';
import DnsPanel from '../components/DnsPanel';
import HistoricalDnsPanel from '../components/HistoricalDnsPanel';
import ReverseIpPanel from '../components/ReverseIpPanel';
import LangSwitcher from '../components/LangSwitcher';
import WaybackBulkChecker from '../components/wayback/WaybackBulkChecker';
import AdminPage from './AdminPage';

const NAV_ITEMS = [
  { key: 'domain',       icon: '🌐', labelKey: 'modeDomain' },
  { key: 'reverseip',    icon: '🔎', labelKey: 'modeReverseIp' },
  { key: 'wayback-bulk', icon: '📅', labelKey: 'modeWaybackBulk' },
];

const ADMIN_NAV = { key: 'admin', icon: '⚙️', labelKey: 'modeAdmin' };

export default function DashboardPage({ theme, toggleTheme, lang, changeLang, t, LANGS }) {
  const navigate = useNavigate();
  const username = localStorage.getItem('username') || 'User';
  const isAdmin  = localStorage.getItem('role') === 'admin';

  const [mode, setMode] = useState('domain');
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('whois');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const [currentQuery, setCurrentQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);


  useEffect(() => {
    if (!localStorage.getItem('token')) navigate('/');
  }, [navigate]);

  function switchMode(m) {
    setMode(m);
    setQuery('');
    setResults(null);
    setWbResults(null);
    setError('');
    setSelected(new Set());
  }

  function logout() {
    localStorage.clear();
    navigate('/');
  }

  async function handleSearch() {
    const q = query.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!q) return;
    setError(''); setResults(null); setLoading(true);
    try {
      if (mode === 'domain') {
        const [whoisData, dnsData] = await Promise.all([lookupApi.whois(q), lookupApi.dns(q)]);
        setResults({ type: 'domain', whois: whoisData, dns: dnsData, historical: null });
        setActiveTab('whois');
      } else {
        const data = await lookupApi.reverseIp(q);
        setResults({ type: 'reverseip', data });
      }
      setCurrentQuery(q);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const initials = username.slice(0, 2).toUpperCase();
  const needsSearch = mode === 'domain' || mode === 'reverseip';
  const allNavItems = isAdmin ? [...NAV_ITEMS, ADMIN_NAV] : NAV_ITEMS;
  const activeNav = allNavItems.find(i => i.key === mode) || NAV_ITEMS[0];

  return (
    <div className="db-layout">

      {/* ── Sidebar ── */}
      <aside className={`db-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        {/* Logo */}
        <div className="db-sidebar-logo">
          <div className="db-logo-icon">🔍</div>
          {!sidebarCollapsed && <span className="db-logo-text">{t.appName}</span>}
        </div>

        {/* Nav items */}
        <nav className="db-nav">
          {allNavItems.map(item => (
            <button
              key={item.key}
              className={`db-nav-item ${mode === item.key ? 'active' : ''}`}
              onClick={() => switchMode(item.key)}
              title={sidebarCollapsed ? t[item.labelKey] : undefined}
            >
              <span className="db-nav-icon">{item.icon}</span>
              {!sidebarCollapsed && <span className="db-nav-label">{t[item.labelKey]}</span>}
              {!sidebarCollapsed && mode === item.key && <span className="db-nav-dot" />}
            </button>
          ))}
        </nav>

        {/* Bottom: chỉ còn collapse + copyright */}
        <div className="db-sidebar-bottom">
          <button className="db-collapse-btn" onClick={() => setSidebarCollapsed(v => !v)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {sidebarCollapsed
                ? <><polyline points="9 18 15 12 9 6"/></>
                : <><polyline points="15 18 9 12 15 6"/></>}
            </svg>
            {!sidebarCollapsed && <span>Thu gọn</span>}
          </button>
          {!sidebarCollapsed && (
            <div className="db-sidebar-copy">
              © 2026 <a href="https://t.me/seotamlink" target="_blank" rel="nofollow noopener noreferrer">seotamlink</a>
            </div>
          )}
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="db-content" style={{ marginLeft: sidebarCollapsed ? 64 : 220 }}>

        {/* Top bar */}
        <header className="db-topbar">
          <div className="db-topbar-title">
            <span className="db-topbar-icon">{activeNav.icon}</span>
            <h1>{t[activeNav.labelKey] || activeNav.key}</h1>
          </div>
          <div className="db-topbar-right">
            <LangSwitcher lang={lang} changeLang={changeLang} LANGS={LANGS} compact />
            <button className="db-ctrl-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            <div className="db-topbar-user">
              <div className="db-user-avatar">{initials}</div>
              <span className="db-topbar-username">{username}</span>
            </div>
            <button className="db-ctrl-btn db-ctrl-logout" onClick={logout} title={t.logout}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="db-body-wrap">
        <div className="db-body">

          {/* ── Domain / Reverse IP ── */}
          {needsSearch && (
            <>
              <div className="db-search-wrap">
                <div className="db-search-box">
                  <svg className="db-search-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                  </svg>
                  <input
                    type="text"
                    placeholder={mode === 'domain' ? t.searchPlaceholder : t.ipSearchPlaceholder}
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                    autoComplete="off" spellCheck="false" autoFocus
                  />
                  <button className="db-search-btn" onClick={handleSearch} disabled={loading}>
                    {loading ? t.searching : t.search}
                  </button>
                </div>
                <p className="db-search-hint">{mode === 'domain' ? t.searchDesc : t.reverseIpDesc}</p>
              </div>

              {error && <div className="db-alert db-alert-error">{error}</div>}
              {loading && (
                <div className="db-loading">
                  <div className="db-spinner" />
                  <span>{t.lookingUp} <strong>{query}</strong>…</span>
                </div>
              )}

              {results?.type === 'domain' && (
                <div className="db-card">
                  <div className="db-card-head">
                    <div className="db-card-title">
                      <span className="db-card-domain">{currentQuery}</span>
                      <span className="db-badge db-badge-green">{t.found}</span>
                    </div>
                    <div className="db-tabs">
                      <button className={`db-tab ${activeTab === 'whois' ? 'active' : ''}`} onClick={() => setActiveTab('whois')}>{t.whois}</button>
                      <button className={`db-tab ${activeTab === 'dns' ? 'active' : ''}`} onClick={() => setActiveTab('dns')}>{t.dnsRecords}</button>
                      <button className={`db-tab ${activeTab === 'historical' ? 'active' : ''}`} onClick={async () => {
                        setActiveTab('historical');
                        if (!results.historical) {
                          try {
                            const h = await lookupApi.historicalDns(currentQuery);
                            setResults(r => ({ ...r, historical: h }));
                          } catch (e) {
                            setResults(r => ({ ...r, historical: { error: e.message } }));
                          }
                        }
                      }}>📡 Historical IP</button>
                    </div>
                  </div>
                  <div className="db-card-body">
                    {activeTab === 'whois'    && <WhoisPanel data={results.whois} t={t} />}
                    {activeTab === 'dns'      && <DnsPanel   data={results.dns}   t={t} />}
                    {activeTab === 'historical' && (
                      results.historical
                        ? results.historical.error
                          ? <p style={{ color: 'var(--red)', fontSize: 13 }}>Lỗi: {results.historical.error}</p>
                          : <HistoricalDnsPanel data={results.historical} />
                        : <div className="db-loading"><div className="db-spinner" /><span>Đang tải…</span></div>
                    )}
                  </div>
                </div>
              )}

              {results?.type === 'reverseip' && (
                <div className="db-card">
                  <div className="db-card-head">
                    <div className="db-card-title">
                      <span className="db-card-domain">{currentQuery}</span>
                      <span className="db-badge db-badge-green">{results.data.total} domains</span>
                    </div>
                  </div>
                  <div className="db-card-body">
                    <ReverseIpPanel data={results.data} t={t} />
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── Wayback Bulk ── */}
          {mode === 'wayback-bulk' && <WaybackBulkChecker t={t} />}

          {/* ── Admin ── */}
          {mode === 'admin' && isAdmin && <AdminPage />}

        </div>
        </div>
      </div>

    </div>
  );
}
