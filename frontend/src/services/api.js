import axios from 'axios';

// VITE_API_URL = backend origin. Empty => same-origin '/api' (e.g. via a Vercel rewrite/proxy).
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const baseURL = `${API_ORIGIN}/api`;

const api = axios.create({ baseURL, withCredentials: true }); // send the session cookie cross-origin

// CSRF token lives only in memory (never in localStorage/sessionStorage).
let csrfToken = null;
let pending = null;
export const setCsrf = (t) => { csrfToken = t; };
async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  if (!pending) {
    pending = axios.get(`${baseURL}/auth/csrf`, { withCredentials: true })
      .then((r) => (csrfToken = r.data.csrfToken)).finally(() => { pending = null; });
  }
  return pending;
}

api.interceptors.request.use(async (cfg) => {
  if (!['get', 'head', 'options'].includes((cfg.method || 'get').toLowerCase())) cfg.headers['X-CSRF-Token'] = await ensureCsrf();
  return cfg;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use((r) => r, async (err) => {
  const { response, config } = err;
  if (response?.status === 403 && response.data?.code === 'CSRF' && !config._retried) {
    config._retried = true; csrfToken = null;
    config.headers['X-CSRF-Token'] = await ensureCsrf();
    return api(config);
  }
  if (response?.status === 401 && !config.url.includes('/auth/')) { csrfToken = null; onUnauthorized?.(); }
  return Promise.reject(err);
});

export const errMsg = (e) => {
  const d = e?.response?.data;
  if (d?.errors?.length) return d.errors.map((x) => (x.field ? `${x.field}: ${x.message}` : x.message)).join(' · ');
  if (!e?.response) return 'Cannot reach the server. Check your connection and try again.';
  return d?.message || e.message || 'Something went wrong';
};

/** Authenticated download (cookies can't be sent by a plain <a href> cross-site, so use a blob). */
export async function download(url, params, fallbackName) {
  const r = await api.get(url, { params, responseType: 'blob' });
  const m = /filename="?([^"]+)"?/.exec(r.headers['content-disposition'] || '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(r.data); a.download = m?.[1] || fallbackName || 'download';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default api;
