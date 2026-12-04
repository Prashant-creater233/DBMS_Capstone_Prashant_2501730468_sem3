import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import CompetitionSelect from '../../components/CompetitionSelect';
import { FileList } from '../../components/Misc';
import { Badge, Button, Modal, PageHeader, Skeleton } from '../../components/ui';
import { fmtDateTime, num } from '../../utils/format';

function Detail({ id, onClose }) {
  const { data, loading } = useFetch(`/admin/submissions/${id}`, undefined, { enabled: !!id });
  return (
    <Modal open={!!id} onClose={onClose} title={data?.title || 'Submission'} size="lg" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      {loading || !data ? <Skeleton className="h-52" /> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2"><Badge value={data.status} /><span className="text-sm text-slate-500">{data.team_name} · {data.problem_title || 'No problem selected'} · submitted {fmtDateTime(data.submitted_at)}</span></div>
          <p className="whitespace-pre-wrap text-sm">{data.description || 'No description provided.'}</p>
          <div className="flex flex-wrap gap-3 text-sm">{data.github_url && <a className="inline-flex items-center gap-1 font-semibold text-electric-600" href={data.github_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />GitHub</a>}{data.demo_url && <a className="inline-flex items-center gap-1 font-semibold text-electric-600" href={data.demo_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />Demo</a>}</div>
          <div><p className="mb-2 text-sm font-semibold">Files</p><FileList files={data.files} /></div>
          <div><p className="mb-2 text-sm font-semibold">Judges</p>
            {data.judges.length === 0 ? <p className="text-sm text-slate-500">No judges assigned yet.</p> : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
                {data.judges.map((j) => <li key={j.assignment_id} className="flex items-center justify-between px-3 py-2 text-sm"><span>{j.judge_name}</span><span className="flex items-center gap-2">{j.evaluation_status ? <><Badge value={j.evaluation_status} /><b className="tabular-nums">{num(j.total_score)}</b></> : <Badge value="pending" />}</span></li>)}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Submissions() {
  const [comp, setComp] = useState('');
  const { data, loading } = useFetch('/admin/submissions', { competitionId: comp || undefined });
  const [view, setView] = useState(null);
  const cols = [
    { key: 'title', label: 'Project', sortable: true, render: (s) => <div><p className="font-semibold">{s.title}</p><p className="text-xs text-slate-500">{s.team_name}</p></div> },
    { key: 'problem_title', label: 'Problem', sortable: true }, { key: 'status', label: 'Status', sortable: true, render: (s) => <Badge value={s.status} /> },
    { key: 'judges', label: 'Judging', value: (s) => s.done_count, render: (s) => <span className="tabular-nums">{s.done_count}/{s.assigned_count} done</span> },
    { key: 'final_score', label: 'Avg score', sortable: true, render: (s) => num(s.final_score) },
    { key: 'rank_position', label: 'Rank', sortable: true, render: (s) => s.rank_position ? `#${s.rank_position}` : '—' },
    { key: 'submitted_at', label: 'Submitted', sortable: true, render: (s) => fmtDateTime(s.submitted_at) },
  ];
  return (
    <>
      <PageHeader title="Submissions" subtitle="Everything teams have submitted. Select a row for full details." actions={<CompetitionSelect value={comp} onChange={setComp} />} />
      <DataTable columns={cols} rows={data} loading={loading} searchKeys={['title', 'team_name', 'problem_title']} onRowClick={(s) => setView(s.id)}
        filters={[{ key: 'status', label: 'Any status', options: ['submitted', 'under_review', 'evaluated'].map((s) => ({ value: s, label: s.replace('_', ' ') })) }]} />
      <Detail id={view} onClose={() => setView(null)} />
    </>
  );
}
