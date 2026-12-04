import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import FormModal from '../../components/FormModal';
import CompetitionSelect, { useCompetitions } from '../../components/CompetitionSelect';
import { Badge, Button, ConfirmDialog, PageHeader } from '../../components/ui';

export default function Problems() {
  const [comp, setComp] = useState('');
  const { data, loading, reload } = useFetch('/admin/problems', { competitionId: comp || undefined });
  const { data: comps } = useCompetitions();
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);

  const fields = [
    { name: 'competitionId', label: 'Competition', type: 'select', required: true, options: (comps || []).map((c) => ({ value: c.id, label: c.title })), full: true },
    { name: 'title', label: 'Title', required: true, full: true }, { name: 'description', label: 'Description', type: 'textarea', required: true, minLength: 10 },
    { name: 'category', label: 'Category' }, { name: 'difficulty', label: 'Difficulty', type: 'select', required: true, options: ['easy', 'medium', 'hard'].map((d) => ({ value: d, label: d[0].toUpperCase() + d.slice(1) })) },
    { name: 'maxTeams', label: 'Max teams (optional)', type: 'number', min: 1, hint: 'Leave empty for unlimited' }, { name: 'isActive', label: 'Visible to participants', type: 'checkbox' },
  ];
  const save = async (v) => {
    const body = { ...v, isActive: !!v.isActive };
    if (edit.id) await api.put(`/admin/problems/${edit.id}`, body); else await api.post('/admin/problems', body);
    toast.success(edit.id ? 'Problem statement updated' : 'Problem statement created'); reload();
  };
  const remove = async () => { try { await api.delete(`/admin/problems/${del.id}`); toast.success('Problem statement deleted'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };

  const cols = [
    { key: 'title', label: 'Problem', sortable: true, render: (p) => <div className="max-w-md"><p className="font-semibold">{p.title}</p><p className="line-clamp-1 text-xs text-slate-500">{p.description}</p></div> },
    { key: 'category', label: 'Category', sortable: true }, { key: 'difficulty', label: 'Difficulty', sortable: true, render: (p) => <Badge value={p.difficulty} /> },
    { key: 'team_count', label: 'Teams', sortable: true, render: (p) => `${p.team_count}${p.max_teams ? ` / ${p.max_teams}` : ''}` },
    { key: 'is_active', label: 'Visibility', render: (p) => <Badge value={p.is_active ? 'active' : 'inactive'}>{p.is_active ? 'Visible' : 'Hidden'}</Badge> },
    { key: 'a', label: '', render: (p) => <div className="flex justify-end gap-1"><button className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...p, competitionId: p.competition_id, maxTeams: p.max_teams ?? '', isActive: !!p.is_active })} aria-label="Edit"><Pencil size={14} /></button><button className="btn btn-ghost btn-sm text-red-600" onClick={() => setDel(p)} aria-label="Delete"><Trash2 size={14} /></button></div> },
  ];
  return (
    <>
      <PageHeader title="Problem statements" subtitle="The challenges teams can choose from." actions={<><CompetitionSelect value={comp} onChange={setComp} /><Button icon={Plus} onClick={() => setEdit({ competitionId: comp || comps?.[0]?.id, difficulty: 'medium', isActive: true })}>New problem</Button></>} />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['title', 'category', 'description']} filters={[{ key: 'difficulty', label: 'Any difficulty', options: ['easy', 'medium', 'hard'].map((d) => ({ value: d, label: d })) }]} />
      <FormModal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit problem statement' : 'New problem statement'} size="lg" fields={fields} initial={edit} onSubmit={save} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger confirmLabel="Delete" title={`Delete “${del?.title}”?`} message="Teams that selected it will need to choose another problem." />
    </>
  );
}
