import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import { Badge, EmptyState, PageHeader } from '../../components/ui';
import { fmtDateTime, num } from '../../utils/format';

export default function MyEvaluations() {
  const { data, loading } = useFetch('/judge/evaluations');
  const cols = [
    { key: 'project_title', label: 'Project', sortable: true, render: (e) => <div><p className="font-semibold">{e.project_title}</p><p className="text-xs text-slate-500">{e.team_name}</p></div> },
    { key: 'total_score', label: 'Total', sortable: true, render: (e) => <b className="tabular-nums">{num(e.total_score)}</b> }, { key: 'status', label: 'Status', sortable: true, render: (e) => <Badge value={e.status} /> },
    { key: 'feedback', label: 'Feedback', render: (e) => <span className="line-clamp-1 max-w-xs text-slate-500">{e.feedback || '—'}</span> }, { key: 'updated_at', label: 'Updated', sortable: true, render: (e) => fmtDateTime(e.updated_at) },
    { key: 'a', label: '', render: (e) => <Link className="btn btn-outline btn-sm" to={`/judge/evaluate/${e.submission_id}`}>{e.status === 'final' ? 'View' : 'Continue'}</Link> },
  ];
  return (
    <>
      <PageHeader title="My evaluations" subtitle="Everything you’ve scored. Finalized evaluations are locked; ask an admin to reopen one." />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['project_title', 'team_name']} empty={<EmptyState title="No evaluations yet" message="Start from Assigned submissions." />} />
    </>
  );
}
