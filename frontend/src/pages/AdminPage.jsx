import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../api/api';

function StatCard({ label, value, sub }) {
  return (
    <div style={{
      background: 'var(--surface2)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      padding: '20px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
    }}>
      <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--c1)', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-faint)' }}>{sub}</div>}
    </div>
  );
}

function fmtUptime(s) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function AdminPage() {
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // Modal state
  const [modal, setModal]       = useState(null); // null | 'add' | 'passwd' | 'delete'
  const [target, setTarget]     = useState(null); // user being edited/deleted
  const [form, setForm]         = useState({ username: '', email: '', password: '', role: 'user' });
  const [saving, setSaving]     = useState(false);
  const [modalErr, setModalErr] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await adminApi.getStats();
      setStats(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openAdd() {
    setForm({ username: '', email: '', password: '', role: 'user' });
    setModalErr('');
    setModal('add');
  }

  function openPasswd(user) {
    setTarget(user);
    setForm({ password: '' });
    setModalErr('');
    setModal('passwd');
  }

  function openDelete(user) {
    setTarget(user);
    setModalErr('');
    setModal('delete');
  }

  async function handleAdd(e) {
    e.preventDefault();
    setSaving(true); setModalErr('');
    try {
      await adminApi.createUser(form);
      setModal(null);
      load();
    } catch (err) { setModalErr(err.message); }
    finally { setSaving(false); }
  }

  async function handlePasswd(e) {
    e.preventDefault();
    if (!form.password) return;
    setSaving(true); setModalErr('');
    try {
      await adminApi.updateUser(target.id, { password: form.password });
      setModal(null);
    } catch (err) { setModalErr(err.message); }
    finally { setSaving(false); }
  }

  async function handleRoleToggle(user) {
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    try {
      await adminApi.updateUser(user.id, { role: newRole });
      load();
    } catch (err) { alert(err.message); }
  }

  async function handleDelete() {
    setSaving(true); setModalErr('');
    try {
      await adminApi.deleteUser(target.id);
      setModal(null);
      load();
    } catch (err) { setModalErr(err.message); }
    finally { setSaving(false); }
  }

  const me = localStorage.getItem('username');

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text-muted)' }}>
      Đang tải…
    </div>
  );

  if (error) return (
    <div style={{ padding: 32, color: 'var(--red)' }}>Lỗi: {error}</div>
  );

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', margin: 0 }}>Admin Panel</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Quản lý hệ thống và người dùng</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 16, marginBottom: 40 }}>
        <StatCard label="Tổng users" value={stats.totalUsers} />
        <StatCard label="Admins" value={stats.admins} />
        <StatCard label="Uptime" value={fmtUptime(stats.uptime)} sub="Thời gian chạy" />
        <StatCard label="Memory" value={`${stats.memoryMB} MB`} sub="RSS usage" />
        <StatCard label="Node.js" value={stats.nodeVersion} sub="Runtime version" />
      </div>

      {/* Users table */}
      <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>
          Người dùng <span style={{ fontSize: 13, color: 'var(--text-faint)', fontWeight: 400 }}>({stats.users.length})</span>
        </h2>
        <button onClick={openAdd} style={{
          background: 'var(--grad)',
          border: 'none',
          borderRadius: 'var(--radius)',
          color: '#fff',
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 700,
          fontFamily: 'inherit',
          padding: '8px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          + Thêm user
        </button>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
        <table className="dns-table" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th style={{ width: 48 }}>#</th>
              <th>Username</th>
              <th>Email</th>
              <th style={{ width: 80 }}>Role</th>
              <th style={{ width: 120 }}>Ngày tạo</th>
              <th style={{ width: 160, textAlign: 'right' }}>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {stats.users.map((u, i) => (
              <tr key={u.id}>
                <td style={{ color: 'var(--text-faint)', fontSize: 12 }}>{i + 1}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: u.role === 'admin' ? 'var(--grad)' : 'var(--surface3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 700, color: u.role === 'admin' ? '#fff' : 'var(--text-muted)',
                      flexShrink: 0,
                    }}>
                      {u.username[0].toUpperCase()}
                    </div>
                    <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: 13 }}>
                      {u.username}
                      {u.username === me && <span style={{ fontSize: 10, color: 'var(--c1)', marginLeft: 6, fontWeight: 700 }}>YOU</span>}
                    </span>
                  </div>
                </td>
                <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{u.email}</td>
                <td>
                  <button
                    onClick={() => handleRoleToggle(u)}
                    title="Click để đổi role"
                    style={{
                      background: u.role === 'admin' ? 'rgba(34,197,94,0.12)' : 'var(--surface2)',
                      border: `1px solid ${u.role === 'admin' ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
                      borderRadius: 20,
                      color: u.role === 'admin' ? 'var(--c1)' : 'var(--text-muted)',
                      cursor: 'pointer',
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '3px 10px',
                      fontFamily: 'inherit',
                    }}
                  >
                    {u.role === 'admin' ? '★ Admin' : 'User'}
                  </button>
                </td>
                <td style={{ color: 'var(--text-faint)', fontSize: 11 }}>
                  {new Date(u.createdAt).toLocaleDateString('vi-VN')}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button onClick={() => openPasswd(u)} style={btnStyle('#3b82f6')}>
                      🔑 Passwd
                    </button>
                    <button
                      onClick={() => openDelete(u)}
                      disabled={u.username === me}
                      style={btnStyle('#ef4444', u.username === me)}
                    >
                      🗑 Xóa
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Modals ── */}
      {modal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: 16,
        }} onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: 28,
            width: '100%',
            maxWidth: 420,
            boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
          }}>
            {/* Add user */}
            {modal === 'add' && (
              <>
                <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 700 }}>Thêm người dùng</h3>
                <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <ModalInput label="Username" value={form.username} onChange={v => setForm(f => ({ ...f, username: v }))} required />
                  <ModalInput label="Email" type="email" value={form.email} onChange={v => setForm(f => ({ ...f, email: v }))} required />
                  <ModalInput label="Mật khẩu" type="password" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} required />
                  <div>
                    <label style={labelStyle}>Role</label>
                    <select
                      value={form.role}
                      onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                      style={inputStyle}
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  {modalErr && <p style={{ color: 'var(--red)', fontSize: 12, margin: 0 }}>{modalErr}</p>}
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                    <button type="button" onClick={() => setModal(null)} style={cancelBtnStyle}>Hủy</button>
                    <button type="submit" disabled={saving} style={primaryBtnStyle}>{saving ? 'Đang lưu…' : 'Tạo user'}</button>
                  </div>
                </form>
              </>
            )}

            {/* Change password */}
            {modal === 'passwd' && (
              <>
                <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>Đổi mật khẩu</h3>
                <p style={{ margin: '0 0 20px', fontSize: 12, color: 'var(--text-muted)' }}>{target.username}</p>
                <form onSubmit={handlePasswd} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <ModalInput label="Mật khẩu mới" type="password" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} required />
                  {modalErr && <p style={{ color: 'var(--red)', fontSize: 12, margin: 0 }}>{modalErr}</p>}
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button type="button" onClick={() => setModal(null)} style={cancelBtnStyle}>Hủy</button>
                    <button type="submit" disabled={saving} style={primaryBtnStyle}>{saving ? 'Đang lưu…' : 'Cập nhật'}</button>
                  </div>
                </form>
              </>
            )}

            {/* Delete confirm */}
            {modal === 'delete' && (
              <>
                <h3 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 700, color: 'var(--red)' }}>Xóa người dùng</h3>
                <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--text-muted)' }}>
                  Bạn chắc chắn muốn xóa <strong style={{ color: 'var(--text)' }}>{target.username}</strong>? Hành động này không thể hoàn tác.
                </p>
                {modalErr && <p style={{ color: 'var(--red)', fontSize: 12, margin: '0 0 12px' }}>{modalErr}</p>}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button onClick={() => setModal(null)} style={cancelBtnStyle}>Hủy</button>
                  <button onClick={handleDelete} disabled={saving} style={{ ...primaryBtnStyle, background: 'var(--red)' }}>
                    {saving ? 'Đang xóa…' : 'Xóa'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Helpers ── */
function ModalInput({ label, type = 'text', value, onChange, required }) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        style={inputStyle}
        autoComplete="off"
      />
    </div>
  );
}

const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 };
const inputStyle = {
  width: '100%', boxSizing: 'border-box',
  background: 'var(--surface2)', border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)', color: 'var(--text)',
  fontSize: 13, fontFamily: 'inherit', padding: '8px 12px', outline: 'none',
};
const cancelBtnStyle = {
  background: 'var(--surface2)', border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)',
  cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', padding: '8px 16px',
};
const primaryBtnStyle = {
  background: 'var(--grad)', border: 'none',
  borderRadius: 'var(--radius-sm)', color: '#fff',
  cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', padding: '8px 20px',
};
function btnStyle(color, disabled = false) {
  return {
    background: 'none', border: `1px solid ${color}33`,
    borderRadius: 'var(--radius-sm)', color: disabled ? 'var(--text-faint)' : color,
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 11, fontWeight: 600, fontFamily: 'inherit', padding: '4px 10px',
    opacity: disabled ? 0.4 : 1, transition: 'all 0.15s',
  };
}
