import { useState } from 'react';

export default function WaybackSearch({ onSearch, loading, t }) {
  const [urls, setUrls] = useState(['']);

  function updateUrl(i, val) {
    const next = [...urls];
    next[i] = val;
    setUrls(next);
  }

  function addUrl() {
    if (urls.length < 5) setUrls([...urls, '']);
  }

  function removeUrl(i) {
    setUrls(urls.filter((_, idx) => idx !== i));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const valid = urls.map(u => u.trim()).filter(Boolean);
    if (valid.length) onSearch(valid);
  }

  const validCount = urls.filter(u => u.trim()).length;

  return (
    <form className="wb-search-form" onSubmit={handleSubmit}>
      <div className="wb-url-list">
        {urls.map((url, i) => (
          <div key={i} className="wb-url-row">
            <span className="wb-url-num">{i + 1}</span>
            <input
              type="text"
              className="wb-url-input"
              placeholder={`https://example${i + 1}.com`}
              value={url}
              onChange={e => updateUrl(i, e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmit(e)}
              spellCheck="false"
              autoComplete="off"
            />
            {urls.length > 1 && (
              <button type="button" className="wb-btn-remove" onClick={() => removeUrl(i)}>✕</button>
            )}
          </div>
        ))}
      </div>

      <div className="wb-search-footer">
        {urls.length < 5 && (
          <button type="button" className="wb-btn-add" onClick={addUrl}>
            + {t.wbAddUrl}
          </button>
        )}
        <span className="wb-url-count">{validCount}/5 URLs</span>
        <button type="submit" className="btn-search" disabled={loading || validCount === 0}>
          {loading ? t.wbSearching : t.wbSearch}
        </button>
      </div>
    </form>
  );
}
