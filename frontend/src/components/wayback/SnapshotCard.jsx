import { useState } from 'react';

const COLOR_MAP = {
  green:  { bg: 'rgba(16,185,129,0.12)', text: '#34d399', border: 'rgba(16,185,129,0.25)' },
  yellow: { bg: 'rgba(245,158,11,0.12)', text: '#fbbf24', border: 'rgba(245,158,11,0.25)' },
  orange: { bg: 'rgba(249,115,22,0.12)', text: '#fb923c', border: 'rgba(249,115,22,0.25)' },
  red:    { bg: 'rgba(239,68,68,0.12)',  text: '#f87171', border: 'rgba(239,68,68,0.25)'  },
  gray:   { bg: 'rgba(148,163,184,0.1)', text: '#94a3b8', border: 'rgba(148,163,184,0.2)' },
};

export default function SnapshotCard({ snap, selected, onSelect, onClick }) {
  const [imgError, setImgError] = useState(false);
  const c = COLOR_MAP[snap.statusColor] || COLOR_MAP.gray;

  return (
    <div className={`snap-card ${selected ? 'selected' : ''}`} onClick={() => onClick(snap)}>
      {/* Checkbox */}
      <div className="snap-checkbox" onClick={e => { e.stopPropagation(); onSelect(snap); }}>
        <input type="checkbox" checked={selected} onChange={() => {}} />
      </div>

      {/* Thumbnail */}
      <div className="snap-thumb">
        {!imgError ? (
          <img
            src={snap.thumbnailUrl}
            alt={snap.date}
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="snap-thumb-fallback">
            <span>🌐</span>
            <span>{snap.date.slice(0, 10)}</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="snap-info">
        <div className="snap-date">{snap.date}</div>
        <div className="snap-status" style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}>
          {snap.statusIcon} {snap.statuscode} {snap.statusLabel}
        </div>
        {snap.isRedirect && <div className="snap-redirect-badge">↪ Redirect</div>}
      </div>
    </div>
  );
}
