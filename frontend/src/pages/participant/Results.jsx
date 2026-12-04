import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Lock, Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '../../components/ui';
import { ErrorBox, PageSkeleton } from '../../components/Misc';
import { num } from '../../utils/format';

export default function Results() {
  const { data, loading, error, reload } = useFetch('/participant/results');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.published) return <><PageHeader title="Results" /><Card><EmptyState icon={Lock} title="Results aren’t published yet" message="Scores stay hidden until the organiser publishes the final ranking. You’ll get a notification when they’re live." /></Card></>;
  const m = data.mine;
  return (
    <>
      <PageHeader title="Results" subtitle={data.competition.title} />
      {m ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-500"><Trophy size={16} />Your result</p>
            <p className="mt-3 font-display text-6xl font-extrabold">{m.rank_position ? `#${m.rank_position}` : '—'}</p>
            <p className="text-sm text-slate-500">{m.rank_position ? `of ${m.total_ranked} ranked teams` : 'Not ranked'}</p>
            <p className="mt-4 text-sm font-semibold">{m.title}</p>
            <p className="mt-1 font-display text-3xl font-bold">{num(m.final_score, 2)} <span className="text-sm font-medium text-slate-400">average</span></p>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Score by criterion" subtitle="Average across judges" />
            <div className="h-64 p-4"><ResponsiveContainer><BarChart data={m.breakdown.map((b) => ({ name: b.name, Score: b.avg_score ?? 0, Max: b.max_score }))}><CartesianGrid strokeDasharray="3 3" stroke="#94A3B833" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} /><YAxis tick={{ fontSize: 11 }} width={28} /><Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} /><Bar dataKey="Max" fill="#94A3B855" radius={[6, 6, 0, 0]} /><Bar dataKey="Score" fill="#2F6BFF" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </Card>
          {m.feedback.length > 0 && <Card className="lg:col-span-3"><CardHeader title="Judge feedback" /><ul className="divide-y divide-slate-100 dark:divide-white/10">{m.feedback.map((f, i) => <li key={i} className="px-5 py-3 text-sm">{f}</li>)}</ul></Card>}
        </div>
      ) : <Card className="p-5 text-sm text-slate-500">Your team has no ranked submission in this competition.</Card>}
      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Leaderboard" />
        <table className="w-full"><thead className="bg-slate-50/80 dark:bg-white/5"><tr><th className="th w-20">Rank</th><th className="th">Team</th><th className="th">Project</th><th className="th text-right">Score</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">{data.leaderboard.map((r) => (
            <tr key={`${r.rank}-${r.team_name}`} className={m && r.team_name && m.title === r.project_title ? 'bg-electric-50/60 dark:bg-electric-400/10' : ''}><td className="td font-display text-lg font-bold">{r.rank}</td><td className="td font-semibold">{r.team_name} {m && m.title === r.project_title && <Badge tone="blue">You</Badge>}</td><td className="td text-slate-500">{r.project_title}</td><td className="td text-right font-bold tabular-nums">{num(r.final_score, 2)}</td></tr>
          ))}</tbody></table>
        {!data.leaderboard.length && <EmptyState title="No ranked teams" />}
      </Card>
    </>
  );
}
