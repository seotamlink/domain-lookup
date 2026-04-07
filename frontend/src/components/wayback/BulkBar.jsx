export default function BulkBar({ selected, onClear, t }) {
  if (selected.size === 0) return null;

  const urls = [...selected];

  function copyAll() {
    navigator.clipboard?.writeText(urls.join('\n'));
  }

  function openAll() {
    urls.forEach(url => window.open(url, '_blank', 'noopener'));
  }

  return (
    <div className="bulk-bar">
      <span className="bulk-count">{selected.size} {t.wbSelected}</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="bulk-btn" onClick={copyAll}>📋 {t.wbCopyAll}</button>
        <button className="bulk-btn" onClick={openAll}>🔗 {t.wbOpenAll}</button>
        <button className="bulk-btn danger" onClick={onClear}>✕ {t.wbDeselect}</button>
      </div>
    </div>
  );
}
