import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Circle, Trophy } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import Countdown from '../../components/Countdown';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '../../components/ui';
import { ErrorBox, PageSkeleton } from '../../components/Misc';
import { fmtDateTime } from '../../utils/format';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch('/participant/overview');
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  const c = data.competition;
  if (!c) return <><PageHeader title={`Hi, ${user.name.split(' ')[0]}`} /><Card><EmptyState title="No active competition" message="Check back soon. The organiser hasn’t opened a competition yet." /></Card></>;
  const { team, submission } = data;
  const steps = [
    ['Join or create a team', !!team, '/participant/team'], ['Choose a problem statement', !!team?.problem, '/participant/problems'],
    ['Submit your project', !!submission && submission.status !== 'draft', '/participant/submission'], ['Results published', data.result_status === 'published', '/participant/results'],
  ];
  return (
    <>
      <PageHeader title={`Hi, ${user.name.split(' ')[0]}`} subtitle={c.title} actions={<Badge value={c.status} />} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-500"><CalendarClock size={16} />Submission deadline · {fmtDateTime(c.submission_deadline)}</p>
          <div className="mt-3"><Countdown to={c.submission_deadline} closedLabel="Submissions closed" /></div>
          <p className="mt-4 max-w-2xl text-sm text-slate-600 dark:text-slate-300">{c.description}</p>
          <p className="mt-3 text-xs text-slate-500">Team size {c.min_team_size}–{c.max_team_size} · registration {c.registration_open ? 'open' : 'closed'}</p>
        </Card>
        <Card>
          <CardHeader title="Your progress" />
          <ul className="space-y-1 p-3">
            {steps.map(([t, done, to]) => <li key={t}><Link to={to} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50 dark:hover:bg-white/5">{done ? <CheckCircle2 size={18} className="text-emerald-500" /> : <Circle size={18} className="text-slate-300" />}<span className={done ? 'text-slate-500 line-through' : 'font-medium'}>{t}</span></Link></li>)}
          </ul>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card className="p-5"><p className="text-sm font-semibold text-slate-500">My team</p>
          {team ? <><p className="mt-1 font-display text-xl font-bold">{team.name}</p><p className="text-sm text-slate-500">{team.members.length} of {c.max_team_size} members · {team.problem?.title || 'No problem selected'}</p></> : <p className="mt-1 text-sm">You’re not in a team yet. <Link className="font-semibold text-electric-600" to="/participant/team">Create or join one</Link></p>}</Card>
        <Card className="p-5"><p className="text-sm font-semibold text-slate-500">Submission status</p>
          <div className="mt-2">{submission ? <><Badge value={submission.status} /><p className="mt-2 text-sm font-semibold">{submission.title}</p></> : <p className="text-sm">Nothing submitted yet. <Link className="font-semibold text-electric-600" to="/participant/submission">Start your submission</Link></p>}</div></Card>
        <Card className="p-5"><p className="flex items-center gap-2 text-sm font-semibold text-slate-500"><Trophy size={15} />Evaluation & results</p>
          <div className="mt-2"><Badge value={data.result_status} tone={data.result_status === 'published' ? 'green' : data.result_status === 'pending' ? 'slate' : 'amber'}>{{ published: 'Results published', under_evaluation: 'Under evaluation', pending: 'Not evaluated yet' }[data.result_status]}</Badge></div>
          {data.result_status === 'published' && <Link className="mt-2 inline-block text-sm font-semibold text-electric-600" to="/participant/results">See how you did</Link>}</Card>
      </div>
    </>
  );
}
