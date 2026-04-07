import { useState } from 'react';
import SnapshotCard from './SnapshotCard';

const COLOR_MAP = {
  green:  { bg: 'rgba(16,185,129,0.12)', text: '#34d399', border: 'rgba(16,185,129,0.25)' },
  yellow: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', border: 'rgba(245,158,11,0.25)' },
  orange: { bg: 'rgba(249,115,22,0.12)', text: '#fb923c', border: 'rgba(249,115,22,0.25)' },
  red:    { bg: 'rgba(239,68,68,0.12)',  text: '#f87171', border: 'rgba(239,68,68,0.25)'  },
  gray:   { bg: 'rgba(148,163,184,0.1)', text: '#94a3b8', border: 'rgba(148,163,184,0.2)' },
};

export default function SnapshotGrid({ results, selected, onSelect, onOpenModal, t }) {
  const [activeTab, setActiveTab] = useState(0);

  if (!results || results.length === 0) return null;

  // Single site → card grid
  if (results.length === 1) {
    const site = results[0];
    return (
      <div className="wb-results">
        <SiteHeader site={site} t={t} />
        {site.error ? (
          <p className="msg error">{site.error}</p>
        ) : site.snapshots.length === 0 ? (
          <p className="wb-empty">{t.wbNoSnapshots}</p>
        ) : (
          <div className="snap-grid">
            {site.snapshots.map(snap => (
              <SnapshotCard
                key={snap.timestamp}
                snap={snap}
                selected={selected.has(snap.archiveUrl)}
                onSelect={onSelect}
                onClick={onOpenModal}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Multiple sites → tabs + table
  const site = results[activeTab];
  return (
    <div className="wb-results">
      <div className="wb-site-tabs">
        {results.map((s, i) => (
          <button
            key={i}
            className={`wb-site-tab ${activeTab === i ? 'active' : ''}`}
            onClick={() => setActiveTab(i)}
          >
            {s.normalized}
            <span className="wb-tab-count">{s.totalFound}</span>
          </button>
        ))}
      </div>

      {site.error ? (
        <p className="msg error">{site.error}</p>
      ) : site.snapshots.length === 0 ? (
        <p className="wb-empty">{t.wbNoSnapshots}</p>
      ) : (
        <SnapshotTable
          snapshots={site.snapshots}
          selected={selected}
          onSelect={onSelect}
          onOpenModal={onOpenModal}
          t={t}
        />
      )}
    </div>
  );
}

function SiteHeader({ site, t }) {
  return (
    <div className="wb-site-header">
      <div className="results-domain">
        <h2>{site.normalized}</h2>
        <span className="domain-badge">{site.totalFound} {t.wbSnapshots}</span>
      </div>
      {site.latestSnapshot && (
        <div className="wb-latest">
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{t.wbLatest}:</span>
          <span style={{ fontSize: 13, marginLeft: 6 }}>{site.latestSnapshot.date}</span>
        </div>
      )}
    </div>
  );
}

function SnapshotTable({ snapshots, selected, onSelect, onOpenModal, t }) {
  const allSelected = snapshots.every(s => selected.has(s.archiveUrl));

  function toggleAll() {
    snapshots.forEach(s => {
      if (allSelected) {
        if (selected.has(s.archiveUrl)) onSelect(s, 'remove');
      } else {
        if (!selected.has(s.archiveUrl)) onSelect(s, 'add');
      }
    });
  }

  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
      <table className="dns-table">
        <thead>
          <tr>
            <th style={{ width: 40 }}>
              <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            </th>
            <th>{t.wbDate}</th>
            <th>{t.wbStatus}</th>
            <th>{t.wbUrl}</th>
            <th>{t.wbMime}</th>
            <th>{t.wbSize}</th>
          </tr>
        </thead>
        <tbody>
          {snapshots.map(snap => {
            const c = COLOR_MAP[snap.statusColor] || COLOR_MAP.gray;
            return (
              <tr key={snap.timestamp} style={{ cursor: 'pointer' }} onClick={() => onOpenModal(snap)}>
                <td onClick={e => { e.stopPropagation(); onSelect(snap); }}>
                  <input type="checkbox" checked={selected.has(snap.archiveUrl)} onChange={() => {}} />
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{snap.date}</td>
                <td>
                  <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 4, padding: '2px 8px', fontSize: 12, fontWeight: 600 }}>
                    {snap.statusIcon} {snap.statuscode}
                  </span>
                </td>
                <td>
                  <a href={snap.archiveUrl} target="_blank" rel="noopener noreferrer"
                    style={{ color: 'var(--accent)', fontSize: 12 }}
                    onClick={e => e.stopPropagation()}>
                    {snap.url.length > 50 ? snap.url.slice(0, 50) + '…' : snap.url}
                  </a>
                </td>
                <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{snap.mimetype || '—'}</td>
                <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{snap.sizeKb ? snap.sizeKb + ' KB' : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
