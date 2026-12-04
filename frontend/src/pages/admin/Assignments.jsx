import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Shuffle, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import CompetitionSelect from '../../components/CompetitionSelect';
import { Badge, Button, ConfirmDialog, Field, Modal, PageHeader } from '../../components/ui';
import { num } from '../../utils/format';

export default function Assignments() {
  const [comp, setComp] = useState('');
  const { data, loading, reload } = useFetch('/admin/assignments', { competitionId: comp || undefined });
  const { data: judges } = useFetch('/admin/users', { role: 'judge', limit: 500 });
  const { data: subs } = useFetch('/admin/submissions', { competitionId: comp || undefined });
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(false);
  const [judgeId, setJudgeId] = useState('');
  const [picked, setPicked] = useState([]);
  const [per, setPer] = useState(2);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const assign = async () => {
    setBusy(true);
    try { const r = await api.post('/admin/assignments', { judgeId, submissionIds: picked }); toast.success(`${r.data.created} assigned${r.data.skipped ? `, ${r.data.skipped} already existed` : ''}`); setOpen(false); setPicked([]); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const doAuto = async () => {
    setBusy(true);
    try { const r = await api.post('/admin/assignments/auto', { competitionId: comp, judgesPerSubmission: per }); toast.success(`${r.data.created} assignment(s) created`); setAuto(false); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => { try { await api.delete(`/admin/assignments/${del.id}`); toast.success('Assignment removed'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };

  const cols = [
    { key: 'judge_name', label: 'Judge', sortable: true }, { key: 'project_title', label: 'Project', sortable: true, render: (a) => <div><p className="font-semibold">{a.project_title}</p><p className="text-xs text-slate-500">{a.team_name}</p></div> },
    { key: 'evaluation_status', label: 'Evaluation', render: (a) => <Badge value={a.evaluation_status || 'pending'} /> }, { key: 'total_score', label: 'Score', render: (a) => num(a.total_score) },
    { key: 'a', label: '', render: (a) => <div className="flex justify-end"><button className="btn btn-ghost btn-sm text-red-600" onClick={() => setDel(a)} aria-label="Remove assignment"><Trash2 size={14} /></button></div> },
  ];
  return (
    <>
      <PageHeader title="Judge assignments" subtitle="Judges can only open submissions assigned to them."
        actions={<><CompetitionSelect value={comp} onChange={setComp} /><Button variant="outline" icon={Shuffle} disabled={!comp} title={comp ? '' : 'Pick a competition first'} onClick={() => setAuto(true)}>Auto-distribute</Button><Button icon={Plus} onClick={() => setOpen(true)}>Assign judge</Button></>} />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['judge_name', 'project_title', 'team_name']} />

      <Modal open={open} onClose={() => setOpen(false)} title="Assign judge to submissions" size="lg"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!judgeId || !picked.length} onClick={assign}>Assign {picked.length || ''}</Button></>}>
        <Field label="Judge"><select className="input" value={judgeId} onChange={(e) => setJudgeId(e.target.value)}><option value="">Select a judge…</option>{(judges?.data || []).filter((j) => j.is_active).map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select></Field>
        <p className="label mt-4">Submissions {subs && <button className="ml-2 text-xs font-semibold text-electric-600" onClick={() => setPicked(picked.length === subs.length ? [] : subs.map((s) => s.id))}>{picked.length === subs.length ? 'Clear' : 'Select all'}</button>}</p>
        <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
          {(subs || []).map((s) => (
            <label key={s.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-white/5"><input type="checkbox" className="accent-electric-500" checked={picked.includes(s.id)} onChange={() => setPicked(picked.includes(s.id) ? picked.filter((x) => x !== s.id) : [...picked, s.id])} /><span className="flex-1"><b>{s.title}</b> <span className="text-slate-500">· {s.team_name}</span></span><span className="text-xs text-slate-500">{s.assigned_count} judge(s)</span></label>
          ))}
          {subs && !subs.length && <p className="p-4 text-sm text-slate-500">No submitted projects yet.</p>}
        </div>
      </Modal>
      <Modal open={auto} onClose={() => setAuto(false)} title="Auto-distribute submissions" size="sm" footer={<><Button variant="outline" onClick={() => setAuto(false)}>Cancel</Button><Button loading={busy} onClick={doAuto}>Distribute</Button></>}>
        <p className="mb-4 text-sm text-slate-500">Spreads submitted projects across active judges, giving the least-loaded judges priority. Existing assignments are kept.</p>
        <Field label="Judges per submission"><input type="number" min={1} max={10} className="input" value={per} onChange={(e) => setPer(Number(e.target.value))} /></Field>
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger confirmLabel="Remove" title="Remove assignment?" message={`${del?.judge_name} will no longer be able to evaluate “${del?.project_title}”. A draft evaluation will be discarded.`} />
    </>
  );
}
