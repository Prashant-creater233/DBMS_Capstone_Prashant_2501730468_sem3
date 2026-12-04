import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import api, { setCsrf, setUnauthorizedHandler } from '../services/api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Session bootstrap: ask the server who we are (cookie-based, survives refresh).
  useEffect(() => {
    api.get('/auth/me').then((r) => { setCsrf(r.data.csrfToken); setUser(r.data.user); }).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser((u) => { if (u) toast.error('Your session expired. Please sign in again.'); return null; }));
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    setCsrf(r.data.csrfToken); setUser(r.data.user); return r.data.user;
  }, []);
  const register = useCallback(async (body) => {
    const r = await api.post('/auth/register', body);
    setCsrf(r.data.csrfToken); setUser(r.data.user); return r.data.user;
  }, []);
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } finally { setCsrf(null); setUser(null); }
  }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout, setUser }}>{children}</Ctx.Provider>;
}
