import { useState } from 'react';
import { toast } from 'sonner';
import { Eye, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import CompetitionSelect from '../../components/CompetitionSelect';
import { Badge, Button, ConfirmDialog, Modal, PageHeader, Skeleton } from '../../components/ui';
import { fmtDate } from '../../utils/format';

function Members({ team, onClose }) {
  const { data, loading } = useFetch(`/admin/teams/${team?.id}/members`, undefined, { enabled: !!team });
  return (
    <Modal open={!!team} onClose={onClose} title={team?.name || ''} footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <p className="mb-3 text-sm text-slate-500">Invitation code: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono dark:bg-white/10">{team?.invite_code}</code></p>
      {loading ? <Skeleton className="h-24" /> : (
        <ul className="divide-y divide-slate-100 dark:divide-white/10">
          {data.map((m) => <li key={m.id} className="flex items-center justify-between py-2.5"><div><p className="text-sm font-semibold">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></div>{m.is_leader ? <Badge tone="blue">Leader</Badge> : <span className="text-xs text-slate-500">Joined {fmtDate(m.joined_at)}</span>}</li>)}
        </ul>
      )}
    </Modal>
  );
}

export default function Teams() {
  const [comp, setComp] = useState('');
  const { data, loading, reload } = useFetch('/admin/teams', { competitionId: comp || undefined });
  const [view, setView] = useState(null);
  const [del, setDel] = useState(null);
  const remove = async () => { try { await api.delete(`/admin/teams/${del.id}`); toast.success('Team deleted'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };
  const cols = [
    { key: 'name', label: 'Team', sortable: true, render: (t) => <div><p className="font-semibold">{t.name}</p><p className="text-xs text-slate-500">{t.competition_title}</p></div> },
    { key: 'leader_name', label: 'Leader', sortable: true }, { key: 'member_count', label: 'Members', sortable: true },
    { key: 'problem_title', label: 'Problem', sortable: true, render: (t) => t.problem_title || <span className="text-slate-400">Not selected</span> },
    { key: 'submission_status', label: 'Submission', render: (t) => <Badge value={t.submission_status || 'pending'}>{t.submission_status ? undefined : 'Not started'}</Badge> },
    { key: 'created_at', label: 'Created', sortable: true, render: (t) => fmtDate(t.created_at) },
    { key: 'a', label: '', render: (t) => <div className="flex justify-end gap-1"><button className="btn btn-ghost btn-sm" onClick={() => setView(t)} aria-label="View members"><Eye size={14} /></button><button className="btn btn-ghost btn-sm text-red-600" onClick={() => setDel(t)} aria-label="Delete"><Trash2 size={14} /></button></div> },
  ];
  return (
    <>
      <PageHeader title="Teams" subtitle="All registered teams and their progress." actions={<CompetitionSelect value={comp} onChange={setComp} />} />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['name', 'leader_name', 'problem_title']} />
      <Members team={view} onClose={() => setView(null)} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger confirmLabel="Delete team" title={`Delete ${del?.name}?`} message="The team, its memberships and its submission will be permanently removed." />
    </>
  );
}
