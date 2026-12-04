import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import { Badge, PageHeader } from '../../components/ui';
import { fmtDate, num } from '../../utils/format';

export default function JudgeAssignments() {
  const { data, loading } = useFetch('/judge/assignments');
  const rows = (data || []).map((r) => ({ ...r, id: r.submission_id, state: r.evaluation_status || 'pending' }));
  const cols = [
    { key: 'project_title', label: 'Project', sortable: true, render: (r) => <div><p className="font-semibold">{r.project_title}</p><p className="text-xs text-slate-500">{r.team_name}</p></div> },
    { key: 'problem_title', label: 'Problem', sortable: true }, { key: 'submitted_at', label: 'Submitted', sortable: true, render: (r) => fmtDate(r.submitted_at) },
    { key: 'state', label: 'Evaluation', sortable: true, render: (r) => <Badge value={r.state}>{r.state === 'draft' ? 'In progress' : undefined}</Badge> },
    { key: 'total_score', label: 'Your score', render: (r) => num(r.total_score) },
    { key: 'a', label: '', render: (r) => <div className="flex justify-end"><Link className="btn btn-outline btn-sm" to={`/judge/evaluate/${r.submission_id}`}>{r.state === 'final' ? 'View' : 'Evaluate'}</Link></div> },
  ];
  return (
    <>
      <PageHeader title="Assigned submissions" subtitle="Open a project to read it and score it against the criteria." />
      <DataTable columns={cols} rows={rows} loading={loading} searchKeys={['project_title', 'team_name', 'problem_title']} filters={[{ key: 'state', label: 'Any status', options: [{ value: 'pending', label: 'Pending' }, { value: 'draft', label: 'In progress' }, { value: 'final', label: 'Final' }] }]} />
    </>
  );
}
