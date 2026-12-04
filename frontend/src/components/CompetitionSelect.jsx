import { useEffect } from 'react';
import useFetch from '../hooks/useFetch';

/** Loads competitions; auto-selects the first when `auto` is set. */
export function useCompetitions() { return useFetch('/admin/competitions'); }

export default function CompetitionSelect({ value, onChange, all = true, auto }) {
  const { data } = useCompetitions();
  useEffect(() => { if (auto && !value && data?.length) onChange(String(data[0].id)); }, [auto, value, data, onChange]);
  return (
    <select className="input !w-auto max-w-[260px]" value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label="Competition">
      {all && <option value="">All competitions</option>}
      {(data || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
    </select>
  );
}
