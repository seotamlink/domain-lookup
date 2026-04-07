export default function LangSwitcher({ lang, changeLang, LANGS, float = false, compact = false }) {
  return (
    <div className={float ? 'lang-switcher lang-switcher-float' : 'lang-switcher'}>
      {LANGS.map(l => (
        <button
          key={l.code}
          className={`lang-btn ${lang === l.code ? 'active' : ''}`}
          onClick={() => changeLang(l.code)}
          title={l.label}
        >
          {compact ? l.flag : <>{l.flag} {l.label}</>}
        </button>
      ))}
    </div>
  );
}
