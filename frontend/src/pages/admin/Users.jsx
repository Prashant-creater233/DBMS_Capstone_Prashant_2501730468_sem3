import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import DataTable from '../../components/DataTable';
import FormModal from '../../components/FormModal';
import { Badge, Button, ConfirmDialog, PageHeader } from '../../components/ui';
import { fmtDate } from '../../utils/format';

export default function Users({ role }) {
  const { user: me } = useAuth();
  const { data, loading, reload } = useFetch('/admin/users', { role, limit: 500 });
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const isJudge = role === 'judge';
  const noun = isJudge ? 'judge' : 'participant';

  const fields = (editing) => [
    { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'password', label: editing ? 'Reset password' : 'Password', type: 'password', required: !editing, minLength: editing ? undefined : 8, hint: editing ? 'Leave empty to keep the current password' : '8+ characters with a letter and a number' },
    { name: 'institution', label: 'Institution' }, { name: 'phone', label: 'Phone' },
    { name: 'role', label: 'Role', type: 'select', required: true, options: [{ value: 'participant', label: 'Participant' }, { value: 'judge', label: 'Judge' }, { value: 'admin', label: 'Admin' }] },
  ];
  const save = async (v) => {
    const body = { ...v, role: v.role || role };
    if (edit.id) await api.put(`/admin/users/${edit.id}`, body); else await api.post('/admin/users', body);
    toast.success(edit.id ? 'Changes saved' : `${isJudge ? 'Judge' : 'Participant'} created`); reload();
  };
  const toggle = async (u) => { try { await api.patch(`/admin/users/${u.id}/status`, { isActive: !u.is_active }); toast.success(u.is_active ? 'Account deactivated' : 'Account activated'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async () => { try { await api.delete(`/admin/users/${del.id}`); toast.success('Deleted'); setDel(null); reload(); } catch (e) { toast.error(errMsg(e)); setDel(null); } };

  const cols = [
    { key: 'name', label: 'Name', sortable: true, render: (u) => <div><p className="font-semibold">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
    { key: 'institution', label: 'Institution', sortable: true },
    isJudge ? { key: 'assigned_count', label: 'Assigned', sortable: true } : { key: 'team_name', label: 'Team', sortable: true },
    { key: 'is_active', label: 'Status', render: (u) => <Badge value={u.is_active ? 'active' : 'inactive'} /> },
    { key: 'created_at', label: 'Joined', sortable: true, render: (u) => fmtDate(u.created_at) },
    { key: 'actions', label: '', render: (u) => (
      <div className="flex justify-end gap-1">
        <button className="btn btn-ghost btn-sm" onClick={() => setEdit(u)} aria-label="Edit"><Pencil size={14} /></button>
        <button className="btn btn-ghost btn-sm" disabled={u.id === me.id} onClick={() => toggle(u)} aria-label="Toggle active"><Power size={14} /></button>
        <button className="btn btn-ghost btn-sm text-red-600" disabled={u.id === me.id} onClick={() => setDel(u)} aria-label="Delete"><Trash2 size={14} /></button>
      </div>) },
  ];
  return (
    <>
      <PageHeader title={isJudge ? 'Judges' : 'Participants'} subtitle={isJudge ? 'Judges can only see submissions you assign to them.' : 'Everyone registered on the platform.'}
        actions={<Button icon={Plus} onClick={() => setEdit({ role })}>Add {noun}</Button>} />
      <DataTable columns={cols} rows={data?.data} loading={loading} searchKeys={['name', 'email', 'institution', 'team_name']}
        filters={[{ key: 'is_active', label: 'Any status', options: [{ value: 1, label: 'Active' }, { value: 0, label: 'Inactive' }] }]} />
      <FormModal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${noun}` : `Add ${noun}`} fields={fields(!!edit?.id)} initial={edit && { ...edit, password: '' }} onSubmit={save} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} danger confirmLabel="Delete" title={`Delete ${del?.name}?`} message="This permanently removes the account. If it has teams or evaluations, deactivate it instead." />
    </>
  );
}
