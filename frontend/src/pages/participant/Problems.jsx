import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Lightbulb } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import { ErrorBox } from '../../components/Misc';

export default function Problems() {
  const { data, loading, error, reload } = useFetch('/participant/problems');
  const { data: t, reload: reloadTeam } = useFetch('/participant/team');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [busy, setBusy] = useState(null);
  const [open, setOpen] = useState(null);
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const team = t?.team;
  const cats = [...new Set((data || []).map((p) => p.category).filter(Boolean))];
  const list = (data || []).filter((p) => (!cat || p.category === cat) && (!q || `${p.title} ${p.description}`.toLowerCase().includes(q.toLowerCase())));

  const select = async (p) => {
    setBusy(p.id);
    try { await api.put('/participant/team/problem', { problemId: p.id }); toast.success(`Selected “${p.title}”`); await Promise.all([reload(), reloadTeam()]); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  return (
    <>
      <PageHeader title="Problem statements" subtitle={team ? (team.is_leader ? 'As team leader, you choose the problem for your team.' : 'Your team leader chooses the problem.') : 'Create or join a team to select a problem.'}
        actions={<><input className="input !w-48" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search problems" /><select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></>} />
      {loading ? <div className="grid gap-4 md:grid-cols-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-48" />)}</div> : list.length === 0 ? <Card><EmptyState icon={Lightbulb} title="No problem statements" message={q || cat ? 'Nothing matches your filters.' : 'The organiser hasn’t published any yet.'} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const mine = team?.problem?.id === p.id; const full = p.max_teams && p.team_count >= p.max_teams && !mine;
            return (
              <Card key={p.id} className={`flex flex-col p-5 ${mine ? 'ring-2 ring-electric-500' : ''}`}>
                <div className="flex flex-wrap items-center gap-2"><Badge value={p.difficulty} />{p.category && <Badge tone="slate">{p.category}</Badge>}{mine && <Badge tone="blue"><Check size={11} />Your team’s pick</Badge>}</div>
                <h3 className="mt-3 text-lg font-bold">{p.title}</h3>
                <p className={`mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300 ${open === p.id ? '' : 'line-clamp-3'}`}>{p.description}</p>
                <button className="mt-1 self-start text-xs font-semibold text-electric-600" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? 'Show less' : 'Read more'}</button>
                <div className="mt-auto flex items-center justify-between pt-4"><span className="text-xs text-slate-500">{p.team_count} team(s){p.max_teams ? ` of ${p.max_teams}` : ''}</span>
                  {team?.is_leader && <Button size="sm" variant={mine ? 'outline' : 'primary'} disabled={mine || full} loading={busy === p.id} onClick={() => select(p)}>{mine ? 'Selected' : full ? 'Full' : 'Select this problem'}</Button>}</div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
