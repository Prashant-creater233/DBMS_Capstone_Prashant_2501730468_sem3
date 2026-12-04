import { useState } from 'react';
import { toast } from 'sonner';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import CompetitionSelect from '../../components/CompetitionSelect';
import EvalDetail from '../../components/EvalBreakdown';
import { Badge, PageHeader } from '../../components/ui';
import { fmtDateTime, num } from '../../utils/format';

export default function Evaluations() {
  const [comp, setComp] = useState('');
  const { data, loading, reload } = useFetch('/admin/evaluations', { competitionId: comp || undefined });
  const [view, setView] = useState(null);
  const reopen = async (e) => { try { await api.patch(`/admin/evaluations/${e.id}/reopen`); toast.success('Evaluation reopened'); setView(null); reload(); } catch (err) { toast.error(errMsg(err)); } };
  const cols = [
    { key: 'project_title', label: 'Project', sortable: true, render: (e) => <div><p className="font-semibold">{e.project_title}</p><p className="text-xs text-slate-500">{e.team_name}</p></div> },
    { key: 'judge_name', label: 'Judge', sortable: true }, { key: 'total_score', label: 'Total', sortable: true, render: (e) => <b className="tabular-nums">{num(e.total_score)}</b> },
    { key: 'status', label: 'Status', sortable: true, render: (e) => <Badge value={e.status} /> }, { key: 'updated_at', label: 'Updated', sortable: true, render: (e) => fmtDateTime(e.updated_at) },
  ];
  return (
    <>
      <PageHeader title="Evaluations" subtitle="Every judge’s scores. Only final evaluations count towards rankings." actions={<CompetitionSelect value={comp} onChange={setComp} />} />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['project_title', 'team_name', 'judge_name']} onRowClick={(e) => setView(e.id)} filters={[{ key: 'status', label: 'Any status', options: [{ value: 'draft', label: 'Draft' }, { value: 'final', label: 'Final' }] }]} />
      <EvalDetail id={view} onClose={() => setView(null)} onReopen={reopen} />
    </>
  );
}
