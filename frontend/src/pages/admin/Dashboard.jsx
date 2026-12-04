import { useMemo } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ClipboardCheck, FolderKanban, Gavel, Lightbulb, Users, UsersRound } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { Card, CardHeader, EmptyState, PageHeader, Skeleton, StatCard } from '../../components/ui';
import { ErrorBox } from '../../components/Misc';
import { fmtDate, label } from '../../utils/format';

const COLORS = ['#94A3B8', '#2F6BFF', '#F59E0B', '#10B981'];
const days = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - (n - 1 - i)); return d.toISOString().slice(0, 10); });

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch('/admin/dashboard');
  const trend = useMemo(() => {
    if (!data) return [];
    const r = new Map(data.regTrend.map((x) => [x.d, x.c])); const s = new Map(data.subTrend.map((x) => [x.d, x.c]));
    return days(14).map((d) => ({ day: d.slice(5), Registrations: r.get(d) || 0, Submissions: s.get(d) || 0 }));
  }, [data]);
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const c = data?.counts;
  const tip = { contentStyle: { borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 } };

  return (
    <>
      <PageHeader title="Overview" subtitle="Participation, submissions and judging progress across all competitions." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard loading={loading} icon={Users} label="Participants" value={c?.participants} />
        <StatCard loading={loading} icon={UsersRound} label="Teams" value={c?.teams} />
        <StatCard loading={loading} icon={Gavel} label="Judges" value={c?.judges} />
        <StatCard loading={loading} icon={Lightbulb} label="Problem statements" value={c?.problems} />
        <StatCard loading={loading} icon={FolderKanban} label="Submissions" value={c?.submissions} />
        <StatCard loading={loading} icon={ClipboardCheck} label="Evaluations done" value={c && `${c.evaluations_done}/${c.assignments}`} hint="Final evaluations vs assignments" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Last 14 days" subtitle="New participants and submitted projects" />
          <div className="h-72 p-4">
            {loading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer>
                <AreaChart data={trend}>
                  <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2F6BFF" stopOpacity={0.35} /><stop offset="100%" stopColor="#2F6BFF" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B833" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} /><Tooltip {...tip} />
                  <Area type="monotone" dataKey="Registrations" stroke="#2F6BFF" strokeWidth={2} fill="url(#g1)" />
                  <Area type="monotone" dataKey="Submissions" stroke="#0B1B3A" strokeWidth={2} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Submission status" />
          <div className="h-72 p-4">
            {loading ? <Skeleton className="h-full" /> : data.statusDist.length === 0 ? <EmptyState title="No submissions yet" /> : (
              <ResponsiveContainer>
                <PieChart><Pie data={data.statusDist.map((s) => ({ name: label(s.status), value: s.c }))} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {data.statusDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip {...tip} /></PieChart>
              </ResponsiveContainer>
            )}
            {!loading && <div className="-mt-2 flex flex-wrap justify-center gap-3 text-xs">{data.statusDist.map((s, i) => <span key={s.status} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{label(s.status)} ({s.c})</span>)}</div>}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Teams per problem statement" />
          <div className="h-64 p-4">
            {loading ? <Skeleton className="h-full" /> : data.perProblem.length === 0 ? <EmptyState title="No problem statements" /> : (
              <ResponsiveContainer><BarChart data={data.perProblem} layout="vertical" margin={{ left: 20 }}><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="title" width={150} tick={{ fontSize: 11 }} /><Tooltip {...tip} /><Bar dataKey="teams" fill="#2F6BFF" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Recent registrations" />
          {loading ? <div className="space-y-3 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9" />)}</div> : data.recent.length === 0 ? <EmptyState title="No registrations yet" /> : (
            <ul className="divide-y divide-slate-100 dark:divide-white/10">
              {data.recent.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{u.name}</p><p className="truncate text-xs text-slate-500">{u.institution || u.email}</p></div><div className="text-right text-xs text-slate-500"><p>{u.team_name || 'No team yet'}</p><p>{fmtDate(u.created_at)}</p></div></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
