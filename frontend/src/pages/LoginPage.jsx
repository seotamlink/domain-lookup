import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/api';
import LangSwitcher from '../components/LangSwitcher';

export default function LoginPage({ theme, toggleTheme, lang, changeLang, t, LANGS }) {
  const navigate = useNavigate();
  const [msg, setMsg] = useState({ text: '', type: '' });
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPass, setShowPass] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setMsg({ text: '', type: '' });
    setLoading(true);
    try {
      const { token, username, role } = await authApi.login(form);
      localStorage.setItem('token', token);
      localStorage.setItem('username', username);
      localStorage.setItem('role', role || 'user');
      navigate('/dashboard');
    } catch (err) {
      setMsg({ text: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="orb-2" />
      <LangSwitcher lang={lang} changeLang={changeLang} LANGS={LANGS} float />

      <button className="theme-toggle-float" onClick={toggleTheme} title="Toggle theme">
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>

      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">🔍</div>
          <h1>{t.appName}</h1>
          <p>{t.appDesc}</p>
        </div>

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>{t.username}</label>
            <input
              type="text"
              placeholder={t.usernamePlaceholder}
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              required
              autoComplete="username"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>{t.password}</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                placeholder={t.passwordPlaceholder}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
                autoComplete="current-password"
                style={{ paddingRight: '2.5rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPass(v => !v)}
                style={{
                  position: 'absolute', right: '0.75rem', top: '50%',
                  transform: 'translateY(-50%)', background: 'none',
                  border: 'none', cursor: 'pointer', padding: 0,
                  color: 'var(--text-muted)', display: 'flex', alignItems: 'center',
                }}
                tabIndex={-1}
              >
                {showPass ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                )}
              </button>
            </div>
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? t.loggingIn : t.login}
          </button>
        </form>

        {msg.text && <p className={`msg ${msg.type}`}>{msg.text}</p>}
      </div>

      <footer className="app-footer">
        Copyright 2026 © <a href="https://t.me/seotamlink" target="_blank" rel="nofollow noopener noreferrer" className="app-footer-link">seotamlink</a>
      </footer>
    </div>
  );
}
