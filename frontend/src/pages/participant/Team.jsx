import { useState } from 'react';
import { toast } from 'sonner';
import { Copy, Crown, LogOut, Pencil, UserMinus } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import FormModal from '../../components/FormModal';
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, PageHeader } from '../../components/ui';
import { ErrorBox, PageSkeleton } from '../../components/Misc';
import { fmtDate, initials } from '../../utils/format';

export default function Team() {
  const { data, loading, error, reload } = useFetch('/participant/team');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [edit, setEdit] = useState(false);
  const [leave, setLeave] = useState(false);
  const [kick, setKick] = useState(null);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  const { team, competition: c } = data;
  const run = async (key, fn, ok) => { setBusy(key); try { await fn(); toast.success(ok); await reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); } };

  if (!team) {
    return (
      <>
        <PageHeader title="My team" subtitle={`Teams have ${c.min_team_size}–${c.max_team_size} members.`} />
        {!c.registration_open && <Card className="mb-6 border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">Team registration is closed for this competition.</Card>}
        <div className="grid gap-6 md:grid-cols-2">
          <Card><CardHeader title="Create a team" subtitle="You’ll be the team leader and get an invitation code." />
            <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 3) return toast.error('Team name needs at least 3 characters'); run('create', () => api.post('/participant/team', { name, description: desc }), 'Team created'); }}>
              <Field label="Team name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
              <Field label="Description (optional)"><textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={500} /></Field>
              <Button type="submit" loading={busy === 'create'} disabled={!c.registration_open}>Create team</Button>
            </form></Card>
          <Card><CardHeader title="Join with a code" subtitle="Ask your team leader for the invitation code." />
            <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (code.trim().length < 4) return toast.error('Enter the invitation code'); run('join', () => api.post('/participant/team/join', { code }), 'You joined the team'); }}>
              <Field label="Invitation code"><input className="input font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={16} placeholder="e.g. BYTE2026" /></Field>
              <Button type="submit" loading={busy === 'join'} disabled={!c.registration_open}>Join team</Button>
            </form></Card>
        </div>
      </>
    );
  }
  const copy = () => navigator.clipboard.writeText(team.invite_code).then(() => toast.success('Invitation code copied'), () => toast.error('Copy failed'));
  return (
    <>
      <PageHeader title={team.name} subtitle={team.description || 'No description yet'} actions={<>{team.is_leader && <Button variant="outline" icon={Pencil} onClick={() => setEdit(true)}>Edit team</Button>}<Button variant="outline" icon={LogOut} onClick={() => setLeave(true)}>Leave team</Button></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Members" subtitle={`${team.members.length} of ${c.max_team_size} · minimum ${c.min_team_size} to submit`} />
          <ul className="divide-y divide-slate-100 dark:divide-white/10">
            {team.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-100 text-xs font-bold text-navy-700 dark:bg-white/10 dark:text-slate-200">{initials(m.name)}</span>
                <div className="min-w-0 flex-1"><p className="flex items-center gap-2 text-sm font-semibold">{m.name}{m.is_leader ? <Badge tone="blue"><Crown size={11} />Leader</Badge> : null}</p><p className="truncate text-xs text-slate-500">{m.email} · joined {fmtDate(m.joined_at)}</p></div>
                {team.is_leader && !m.is_leader && <button className="btn btn-ghost btn-sm text-red-600" onClick={() => setKick(m)} aria-label={`Remove ${m.name}`}><UserMinus size={15} /></button>}
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card className="p-5"><p className="text-sm font-semibold text-slate-500">Invitation code</p>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2.5 dark:bg-white/10"><code className="font-mono text-lg font-bold tracking-widest">{team.invite_code}</code><button className="btn btn-ghost btn-sm" onClick={copy} aria-label="Copy code"><Copy size={15} /></button></div>
            <p className="mt-2 text-xs text-slate-500">Share it with teammates so they can join.</p></Card>
          <Card className="p-5"><p className="text-sm font-semibold text-slate-500">Problem statement</p><p className="mt-1 font-semibold">{team.problem?.title || 'Not selected yet'}</p></Card>
        </div>
      </div>
      <FormModal open={edit} onClose={() => setEdit(false)} title="Edit team" initial={{ name: team.name, description: team.description || '' }} fields={[{ name: 'name', label: 'Team name', required: true, minLength: 3 }, { name: 'description', label: 'Description', type: 'textarea' }]} onSubmit={async (v) => { await api.put('/participant/team', v); toast.success('Team updated'); reload(); }} />
      <ConfirmDialog open={leave} onClose={() => setLeave(false)} danger confirmLabel="Leave team" loading={busy === 'leave'} title="Leave this team?" message={team.members.length === 1 ? 'You are the last member, so the team will be deleted.' : team.is_leader ? 'Leadership will pass to the longest-standing member.' : 'You can rejoin later with the invitation code.'}
        onConfirm={async () => { await run('leave', () => api.delete('/participant/team/leave'), 'You left the team'); setLeave(false); }} />
      <ConfirmDialog open={!!kick} onClose={() => setKick(null)} danger confirmLabel="Remove" loading={busy === 'kick'} title={`Remove ${kick?.name}?`} message="They can rejoin with the invitation code while the team has space."
        onConfirm={async () => { await run('kick', () => api.delete(`/participant/team/members/${kick.id}`), 'Member removed'); setKick(null); }} />
    </>
  );
}
