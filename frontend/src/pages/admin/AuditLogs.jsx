import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { Badge, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import { fmtDateTime } from '../../utils/format';

export default function AuditLogs() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const { data, loading } = useFetch('/admin/audit-logs', { page, limit: 25, search: term || undefined });
  const pages = data ? Math.max(1, Math.ceil(data.pagination.total / 25)) : 1;
  return (
    <>
      <PageHeader title="Audit logs" subtitle="Who did what, and when." />
      <Card className="overflow-hidden">
        <form className="flex gap-2 border-b border-slate-100 p-3 dark:border-white/10" onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(q); }}>
          <div className="relative max-w-xs flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className="input !pl-9" placeholder="Search action, user or details" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn btn-outline" type="submit">Search</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]"><thead className="bg-slate-50/80 dark:bg-white/5"><tr>{['When', 'User', 'Action', 'Target', 'Details', 'IP'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {loading && Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={6} className="td"><Skeleton className="h-4" /></td></tr>)}
              {!loading && data.data.map((l) => (
                <tr key={l.id}><td className="td whitespace-nowrap text-slate-500">{fmtDateTime(l.created_at)}</td><td className="td">{l.user_name || 'System'} {l.user_role && <Badge value={l.user_role} />}</td>
                  <td className="td"><code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-white/10">{l.action}</code></td><td className="td text-slate-500">{l.entity_type ? `${l.entity_type} #${l.entity_id ?? ''}` : '—'}</td>
                  <td className="td max-w-xs truncate text-xs text-slate-500" title={l.details ? JSON.stringify(l.details) : ''}>{l.details ? JSON.stringify(l.details) : '—'}</td><td className="td text-xs text-slate-500">{l.ip_address}</td></tr>
              ))}
            </tbody></table>
          {!loading && !data?.data.length && <EmptyState title="No log entries" message="Actions like logins, edits and publishing are recorded here." />}
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm dark:border-white/10"><span className="text-slate-500">{data?.pagination.total ?? 0} entries</span>
          <div className="flex items-center gap-1"><button className="btn btn-ghost !p-1.5" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous"><ChevronLeft size={16} /></button><span className="px-2 font-medium">{page} / {pages}</span><button className="btn btn-ghost !p-1.5" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next"><ChevronRight size={16} /></button></div></div>
      </Card>
    </>
  );
}
