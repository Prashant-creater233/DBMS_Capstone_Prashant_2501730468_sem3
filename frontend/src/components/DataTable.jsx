import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Card, EmptyState, Skeleton, cn } from './ui';

/** columns: [{ key, label, sortable, render(row), className, value(row) }]  filters: [{ key, label, options:[{value,label}] }] */
export default function DataTable({ columns, rows, loading, searchKeys = [], filters = [], pageSize = 10, empty, toolbar, onRowClick }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: null, dir: 'asc' });
  const [page, setPage] = useState(1);
  const [fv, setFv] = useState({});

  const filtered = useMemo(() => {
    let r = rows || [];
    const s = q.trim().toLowerCase();
    if (s) r = r.filter((x) => searchKeys.some((k) => String(x[k] ?? '').toLowerCase().includes(s)));
    Object.entries(fv).forEach(([k, v]) => { if (v !== '' && v !== undefined) r = r.filter((x) => String(x[k]) === String(v)); });
    if (sort.key) {
      const col = columns.find((c) => c.key === sort.key);
      const get = (x) => (col?.value ? col.value(x) : x[sort.key]);
      r = [...r].sort((a, b) => {
        const A = get(a), B = get(b);
        if (A == null) return 1; if (B == null) return -1;
        const c = typeof A === 'number' && typeof B === 'number' ? A - B : String(A).localeCompare(String(B), undefined, { numeric: true });
        return sort.dir === 'asc' ? c : -c;
      });
    }
    return r;
  }, [rows, q, fv, sort, searchKeys, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = filtered.slice((cur - 1) * pageSize, cur * pageSize);
  const toggleSort = (k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'asc' }));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3 dark:border-white/10">
        {searchKeys.length > 0 && (
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input !pl-9" placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" />
          </div>
        )}
        {filters.map((f) => (
          <select key={f.key} className="input !w-auto" value={fv[f.key] ?? ''} aria-label={f.label} onChange={(e) => { setFv({ ...fv, [f.key]: e.target.value }); setPage(1); }}>
            <option value="">{f.label}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        <div className="ml-auto flex items-center gap-2">{toolbar}</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-slate-50/80 dark:bg-white/5">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cn('th', c.sortable && 'cursor-pointer select-none')} onClick={c.sortable ? () => toggleSort(c.key) : undefined} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <span className="inline-flex items-center gap-1">{c.label}{sort.key === c.key && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {loading && Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>{columns.map((c) => <td key={c.key} className="td"><Skeleton className="h-4 w-full max-w-[140px]" /></td>)}</tr>
            ))}
            {!loading && slice.map((r, i) => (
              <tr key={r.id ?? i} className={cn('hover:bg-slate-50/70 dark:hover:bg-white/5', onRowClick && 'cursor-pointer')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map((c) => <td key={c.key} className={cn('td', c.className)}>{c.render ? c.render(r) : (r[c.key] ?? '—')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && (empty || <EmptyState title="Nothing here yet" message={q || Object.values(fv).some(Boolean) ? 'No results match your search or filters.' : 'Records will appear here once they exist.'} />)}
      </div>
      {!loading && filtered.length > pageSize && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm dark:border-white/10">
          <span className="text-slate-500">{(cur - 1) * pageSize + 1}–{Math.min(cur * pageSize, filtered.length)} of {filtered.length}</span>
          <div className="flex items-center gap-1">
            <button className="btn btn-ghost !p-1.5" disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <span className="px-2 font-medium">{cur} / {pages}</span>
            <button className="btn btn-ghost !p-1.5" disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </Card>
  );
}
