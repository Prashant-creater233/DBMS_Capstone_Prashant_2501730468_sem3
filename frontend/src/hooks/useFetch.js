import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../services/api';

export default function useFetch(url, params, { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const load = useCallback(async () => {
    if (!enabled || !url) { setLoading(false); return; }
    setLoading(true);
    try { const r = await api.get(url, { params: JSON.parse(key) }); setData(r.data); setError(null); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [url, key, enabled]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load, setData };
}
