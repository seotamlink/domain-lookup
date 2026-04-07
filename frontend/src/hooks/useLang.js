import { useState } from 'react';
import translations from '../i18n/translations';

const LANGS = [
  { code: 'vi', label: 'VI', flag: '🇻🇳' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
];

export default function useLang() {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('lang');
    return saved && translations[saved] ? saved : 'vi';
  });

  function changeLang(code) {
    setLang(code);
    localStorage.setItem('lang', code);
  }

  const t = translations[lang] || translations.vi;

  return { lang, changeLang, t, LANGS };
}
