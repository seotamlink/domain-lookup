import { useState, useEffect } from 'react';

const COLOR_MAP = {
  green:  '#34d399', yellow: '#fbbf24',
  orange: '#fb923c', red: '#f87171', gray: '#94a3b8',
};

export default function SnapshotModal({ snap, onClose, t }) {
  const [iframeLoading, setIframeLoading] = useState(true);
  const [view, setView] = useState('preview'); // 'preview' | 'live'

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!snap) return null;

  const statusColor = COLOR_MAP[snap.statusColor] || COLOR_MAP.gray;
  const iframeSrc = view === 'live' ? snap.archiveUrl : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{snap.url?.length > 60 ? snap.url.slice(0, 60) + '…' : snap.url}</span>
            {snap.isRedirect && <span className="snap-redirect-badge">↪ Redirect</span>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className={`modal-view-btn ${view === 'preview' ? 'active' : ''}`}
              onClick={() => setView('preview')}
            >🖼 {t.wbPreview}</button>
            <button
              className={`modal-view-btn ${view === 'live' ? 'active' : ''}`}
              onClick={() => { setView('live'); setIframeLoading(true); }}
            >▶ {t.wbLiveView}</button>
            <button className="modal-close" onClick={onClose}>✕</button>
          </div>
        </div>

        <div className="modal-body">
          {/* Left: preview/iframe */}
          <div className="modal-preview">
            {view === 'preview' ? (
              <img
                src={snap.thumbnailUrl}
                alt={snap.date}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }}
                onError={e => { e.target.style.display = 'none'; }}
              />
            ) : (
              <>
                {iframeLoading && (
                  <div className="spinner" style={{ position: 'absolute', inset: 0 }}>
                    <div className="spinner-ring" />
                    <span>{t.wbLoading}</span>
                  </div>
                )}
                <iframe
                  src={snap.archiveUrl}
                  title="Wayback Machine"
                  onLoad={() => setIframeLoading(false)}
                  style={{ width: '100%', height: '100%', border: 'none', borderRadius: 8, display: iframeLoading ? 'none' : 'block' }}
                  sandbox="allow-scripts allow-same-origin allow-forms"
                />
              </>
            )}
          </div>

          {/* Right: metadata */}
          <div className="modal-meta">
            <MetaRow label={t.wbDate}   value={snap.date} />
            <MetaRow label={t.wbStatus} value={
              <span style={{ color: statusColor, fontWeight: 600 }}>
                {snap.statusIcon} {snap.statuscode} — {snap.statusLabel}
              </span>
            } />
            <MetaRow label={t.wbMime}   value={snap.mimetype || '—'} />
            <MetaRow label={t.wbSize}   value={snap.sizeKb ? snap.sizeKb + ' KB' : '—'} />
            <MetaRow label={t.wbTimestamp} value={snap.timestamp} />

            <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <a
                href={snap.archiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none', padding: '10px', borderRadius: 'var(--radius)', marginBottom: 8 }}
              >
                🕐 {t.wbOpenWayback}
              </a>
              <button
                className="raw-toggle"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => navigator.clipboard?.writeText(snap.archiveUrl)}
              >
                📋 {t.wbCopyUrl}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetaRow({ label, value }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 13, wordBreak: 'break-all' }}>{value}</div>
    </div>
  );
}
