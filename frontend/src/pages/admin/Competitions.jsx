import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, ListChecks, Pencil, Plus, Trash2, Users } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import FormModal from '../../components/FormModal';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader, Skeleton } from '../../components/ui';
import { fmtDateTime, toISO, toInputDT } from '../../utils/format';

const STATUSES = ['draft', 'open', 'closed', 'judging', 'completed'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }));
const compFields = [
  { name: 'title', label: 'Title', required: true, full: true }, { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'status', label: 'Status', type: 'select', options: STATUSES, required: true },
  { name: 'minTeamSize', label: 'Min team size', type: 'number', min: 1, required: true }, { name: 'maxTeamSize', label: 'Max team size', type: 'number', min: 1, required: true },
  { name: 'startDate', label: 'Starts', type: 'datetime-local', required: true }, { name: 'endDate', label: 'Ends', type: 'datetime-local', required: true },
  { name: 'registrationDeadline', label: 'Registration deadline', type: 'datetime-local', required: true }, { name: 'submissionDeadline', label: 'Submission deadline', type: 'datetime-local', required: true },
];

function Criteria({ comp, onClose, onChanged }) {
  const { data, loading, reload } = useFetch('/admin/criteria', { competitionId: comp?.id }, { enabled: !!comp });
  const [edit, setEdit] = useState(null);
  const total = (data || []).reduce((a, c) => a + Number(c.max_score), 0);
  const fields = [{ name: 'name', label: 'Criterion', required: true }, { name: 'maxScore', label: 'Maximum marks', type: 'number', min: 1, required: true }, { name: 'sortOrder', label: 'Order', type: 'number' }, { name: 'description', label: 'Description', type: 'textarea' }];
  const save = async (v) => {
    const body = { ...v, competitionId: comp.id, sortOrder: v.sortOrder === '' ? undefined : v.sortOrder };
    if (edit.id) await api.put(`/admin/criteria/${edit.id}`, body); else await api.post('/admin/criteria', body);
    toast.success('Criterion saved'); reload(); onChanged();
  };
  const del = async (c) => { try { await api.delete(`/admin/criteria/${c.id}`); toast.success('Criterion deleted'); reload(); onChanged(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Modal open={!!comp} onClose={onClose} title={`Scoring criteria · ${comp?.title || ''}`} size="lg"
      footer={<><span className="mr-auto self-center text-sm text-slate-500">Total marks: <b>{total}</b></span><Button variant="outline" onClick={onClose}>Close</Button><Button icon={Plus} onClick={() => setEdit({ maxScore: 10 })}>Add criterion</Button></>}>
      {loading ? <Skeleton className="h-40" /> : !data?.length ? <EmptyState title="No criteria" message="Judges cannot score until at least one criterion exists." /> : (
        <ul className="divide-y divide-slate-100 dark:divide-white/10">
          {data.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{c.name}</p><p className="truncate text-xs text-slate-500">{c.description}</p></div>
              <span className="badge bg-slate-100 dark:bg-white/10">max {Number(c.max_score)}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setEdit(c)} aria-label="Edit"><Pencil size={14} /></button>
              <button className="btn btn-ghost btn-sm text-red-600" onClick={() => del(c)} aria-label="Delete"><Trash2 size={14} /></button></li>
          ))}
        </ul>
      )}
      <FormModal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit criterion' : 'Add criterion'} fields={fields} initial={edit && { ...edit, maxScore: edit.maxScore ?? edit.max_score, sortOrder: edit.sort_order }} onSubmit={save} />
    </Modal>
  );
}

export default function Competitions() {
  const { data, loading, reload } = useFetch('/admin/competitions');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [crit, setCrit] = useState(null);

  const save = async (v) => {
    const body = { ...v, startDate: toISO(v.startDate), endDate: toISO(v.endDate), registrationDeadline: toISO(v.registrationDeadline), submissionDeadline: toISO(v.submissionDeadline) };
    if (edit.id) await api.put(`/admin/competitions/${edit.id}`, body); else await api.post('/admin/competitions', body);
    toast.success(edit.id ? 'Competition updated' : 'Competition created with default criteria'); reload();
  };
  const setStatus = async (c, status) => { try { await api.patch(`/admin/competitions/${c.id}/status`, { status }); toast.success(`Status set to ${status}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async () => { try { await api.delete(`/admin/competitions/${del.id}`); toast.success('Competition deleted'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };
  const start = () => { const d = new Date(); const p = (n) => new Date(d.getTime() + n * 864e5).toISOString(); setEdit({ status: 'draft', minTeamSize: 1, maxTeamSize: 4, startDate: toInputDT(p(1)), endDate: toInputDT(p(30)), registrationDeadline: toInputDT(p(14)), submissionDeadline: toInputDT(p(25)) }); };

  return (
    <>
      <PageHeader title="Competitions" subtitle="Dates, deadlines, team size limits and scoring criteria." actions={<Button icon={Plus} onClick={start}>New competition</Button>} />
      {loading ? <div className="space-y-4">{[1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div> : !data?.length ? <Card><EmptyState title="No competitions yet" message="Create one to start accepting teams." action={<Button icon={Plus} onClick={start}>New competition</Button>} /></Card> : (
        <div className="space-y-4">
          {data.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{c.title}</h2><Badge value={c.status} />{c.results_published ? <Badge value="published" /> : null}</div>
                  <p className="mt-1 max-w-2xl text-sm text-slate-500">{c.description}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <select className="input !w-auto !py-1.5 text-xs" value={c.status} onChange={(e) => setStatus(c, e.target.value)} aria-label="Change status">{STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
                  <Button size="sm" variant="outline" icon={ListChecks} onClick={() => setCrit(c)}>Criteria ({c.total_marks})</Button>
                  <Button size="sm" variant="outline" icon={Pencil} onClick={() => setEdit({ ...c, minTeamSize: c.min_team_size, maxTeamSize: c.max_team_size, startDate: toInputDT(c.start_date), endDate: toInputDT(c.end_date), registrationDeadline: toInputDT(c.registration_deadline), submissionDeadline: toInputDT(c.submission_deadline) })}>Edit</Button>
                  <Button size="sm" variant="ghost" className="text-red-600" icon={Trash2} onClick={() => setDel(c)} aria-label="Delete" />
                </div>
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <p className="flex items-center gap-2"><CalendarClock size={15} className="text-electric-500" />Registration: {fmtDateTime(c.registration_deadline)}</p>
                <p className="flex items-center gap-2"><CalendarClock size={15} className="text-electric-500" />Submissions: {fmtDateTime(c.submission_deadline)}</p>
                <p className="flex items-center gap-2"><Users size={15} className="text-electric-500" />Team size {c.min_team_size}–{c.max_team_size}</p>
                <p className="text-slate-500">{c.team_count} teams · {c.submission_count} submissions</p>
              </div>
            </Card>
          ))}
        </div>
      )}
      <FormModal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit competition' : 'New competition'} size="lg" fields={compFields} initial={edit} onSubmit={save} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger confirmLabel="Delete" title={`Delete ${del?.title}?`} message="Teams, submissions, problem statements and evaluations for this competition will be permanently removed." />
      <Criteria comp={crit} onClose={() => setCrit(null)} onChanged={reload} />
    </>
  );
}
