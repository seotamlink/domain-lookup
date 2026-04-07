const BASE = import.meta.env.VITE_API_BASE || '';

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(BASE + path, { ...options, headers });

  if (res.status === 401) {
    localStorage.clear();
    window.location.href = '/';
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// Shared SSE stream reader — avoids duplicating this logic per endpoint
function streamSSE(path, body, onEvent) {
  const token = localStorage.getItem('token');
  const ctrl = new AbortController();

  fetch(`${BASE}${path}`, {
    method: 'POST',
    signal: ctrl.signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  }).then(async res => {
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Request failed' }));
      onEvent({ type: 'error', message: err.message });
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try { onEvent(JSON.parse(line.slice(6))); } catch { /* skip malformed */ }
        }
      }
    }
  }).catch(err => {
    if (err.name !== 'AbortError') onEvent({ type: 'error', message: err.message });
  });

  return ctrl; // caller can .abort() to cancel
}

export const authApi = {
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
};

export const adminApi = {
  getStats:       ()           => request('/api/admin/stats'),
  getUsers:       ()           => request('/api/admin/users'),
  createUser:     (body)       => request('/api/admin/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser:     (id, body)   => request(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUser:     (id)         => request(`/api/admin/users/${id}`, { method: 'DELETE' }),
};

export const lookupApi = {
  whois:         (domain) => request(`/api/lookup/whois?domain=${encodeURIComponent(domain)}`),
  dns:           (domain) => request(`/api/lookup/dns?domain=${encodeURIComponent(domain)}`),
  historicalDns: (domain) => request(`/api/lookup/historical-dns?domain=${encodeURIComponent(domain)}`),
  reverseIp:  (ip)     => request(`/api/lookup/reverse-ip?ip=${encodeURIComponent(ip)}`),
  snapshots:  (urls)   => request('/api/lookup/snapshots', { method: 'POST', body: JSON.stringify({ urls }) }),
  checkDomains: (domains, onEvent) => streamSSE('/api/lookup/domain-check',  { domains }, onEvent),
  waybackBulk:  (domains, onEvent) => streamSSE('/api/lookup/wayback-bulk',  { domains }, onEvent),
};
