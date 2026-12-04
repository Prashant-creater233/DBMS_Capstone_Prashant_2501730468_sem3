import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, ClipboardList, Clock, Gauge } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { Badge, Card, CardHeader, EmptyState, PageHeader, Skeleton, StatCard } from '../../components/ui';
import { ErrorBox } from '../../components/Misc';
import { fmtDateTime, num } from '../../utils/format';

export default function JudgeDashboard() {
  const { data, loading, error, reload } = useFetch('/judge/dashboard');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const s = data?.stats;
  return (
    <>
      <PageHeader title="Your judging queue" subtitle="Only submissions assigned to you appear here." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard loading={loading} icon={ClipboardList} label="Assigned" value={s?.assigned} />
        <StatCard loading={loading} icon={Clock} label="Pending evaluations" value={s?.pending} />
        <StatCard loading={loading} icon={CheckCircle2} label="Completed" value={s?.completed} />
        <StatCard loading={loading} icon={Gauge} label="Average score given" value={num(s?.avg_score)} hint="Across finalized evaluations" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Up next" action={<Link to="/judge/assignments" className="text-sm font-semibold text-electric-600">View all</Link>} />
          {loading ? <Skeleton className="m-5 h-32" /> : data.pending.length === 0 ? <EmptyState icon={CheckCircle2} title="Nothing pending" message="You’ve evaluated everything assigned to you." /> : (
            <ul className="divide-y divide-slate-100 dark:divide-white/10">
              {data.pending.map((p) => <li key={p.submission_id} className="flex items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p className="truncate font-semibold">{p.project_title}</p><p className="text-xs text-slate-500">{p.team_name}</p></div><Link to={`/judge/evaluate/${p.submission_id}`} className="btn btn-primary btn-sm">Evaluate</Link></li>)}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Scores you’ve given" />
          <div className="h-64 p-4">
            {loading ? <Skeleton className="h-full" /> : data.scored.length === 0 ? <EmptyState title="No finalized scores yet" /> : (
              <ResponsiveContainer><BarChart data={data.scored.map((x) => ({ name: x.team_name, Score: x.total_score }))}><CartesianGrid strokeDasharray="3 3" stroke="#94A3B833" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} /><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} width={28} /><Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} /><Bar dataKey="Score" fill="#2F6BFF" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Recent evaluation activity" />
        {loading ? <Skeleton className="m-5 h-24" /> : data.recent.length === 0 ? <EmptyState title="No activity yet" message="Saved and finalized evaluations show up here." /> : (
          <ul className="divide-y divide-slate-100 dark:divide-white/10">
            {data.recent.map((e) => <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"><span><b>{e.project_title}</b> <span className="text-slate-500">· {e.team_name}</span></span><span className="flex items-center gap-3"><Badge value={e.status} /><b className="tabular-nums">{num(e.total_score)}</b><span className="text-xs text-slate-500">{fmtDateTime(e.updated_at)}</span></span></li>)}
          </ul>
        )}
      </Card>
    </>
  );
}
