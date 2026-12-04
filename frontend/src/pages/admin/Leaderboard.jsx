import { useState } from 'react';
import { toast } from 'sonner';
import { Download, Eye, EyeOff, Medal } from 'lucide-react';
import api, { download, errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import DataTable from '../../components/DataTable';
import CompetitionSelect from '../../components/CompetitionSelect';
import { Badge, Button, Card, CardHeader, ConfirmDialog, PageHeader } from '../../components/ui';
import { num } from '../../utils/format';

const REPORTS = [['participants', 'Participant list'], ['scores', 'Score sheet'], ['results', 'Final results']];

export default function Leaderboard() {
  const [comp, setComp] = useState('');
  const { data, loading, reload } = useFetch('/admin/leaderboard', { competitionId: comp }, { enabled: !!comp });
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const published = !!data?.competition?.results_published;

  const toggle = async () => {
    setBusy(true);
    try { await api.post(`/admin/competitions/${comp}/${published ? 'unpublish' : 'publish'}`); toast.success(published ? 'Results hidden from participants' : 'Results published'); setConfirm(null); reload(); }
    catch (e) { toast.error(errMsg(e)); setConfirm(null); } finally { setBusy(false); }
  };
  const exp = async (report, format) => { try { await download(`/admin/export/${report}`, { competitionId: comp, format }); } catch (e) { toast.error(errMsg(e)); } };

  const cols = [
    { key: 'rank_position', label: 'Rank', sortable: true, render: (r) => r.rank_position ? <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold">{r.rank_position <= 3 && <Medal size={16} className={['text-amber-500', 'text-slate-400', 'text-orange-600'][r.rank_position - 1]} />}{r.rank_position}</span> : <span className="text-slate-400">—</span> },
    { key: 'team_name', label: 'Team', sortable: true, render: (r) => <div><p className="font-semibold">{r.team_name}</p><p className="text-xs text-slate-500">{r.project_title}</p></div> },
    { key: 'problem_title', label: 'Problem', sortable: true },
    { key: 'judges_count', label: 'Judges', render: (r) => `${r.judges_count}/${r.assigned_count} final` },
    { key: 'final_score', label: 'Average score', sortable: true, render: (r) => <b className="tabular-nums">{num(r.final_score, 2)}</b> },
  ];
  return (
    <>
      <PageHeader title="Leaderboard & reports" subtitle="Rankings update automatically whenever a judge finalizes or reopens an evaluation." actions={<CompetitionSelect all={false} auto value={comp} onChange={setComp} />} />
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-bold">Result visibility</p><p className="mt-0.5 text-sm text-slate-500">Participants cannot see scores or ranks until you publish.</p></div>
            <div className="flex items-center gap-3"><Badge value={published ? 'published' : 'draft'}>{published ? 'Published' : 'Not published'}</Badge>
              <Button variant={published ? 'outline' : 'primary'} icon={published ? EyeOff : Eye} disabled={!comp || loading} onClick={() => setConfirm(published ? 'unpublish' : 'publish')}>{published ? 'Unpublish' : 'Publish results'}</Button></div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Export" />
          <ul className="divide-y divide-slate-100 dark:divide-white/10">
            {REPORTS.map(([k, t]) => <li key={k} className="flex items-center justify-between px-5 py-2.5 text-sm"><span>{t}</span><span className="flex gap-1"><Button size="sm" variant="outline" icon={Download} disabled={!comp} onClick={() => exp(k, 'csv')}>CSV</Button><Button size="sm" variant="outline" icon={Download} disabled={!comp} onClick={() => exp(k, 'pdf')}>PDF</Button></span></li>)}
          </ul>
        </Card>
      </div>
      <DataTable columns={cols} rows={data?.rows} loading={loading && !!comp} searchKeys={['team_name', 'project_title', 'problem_title']} pageSize={15} />
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={toggle} loading={busy} confirmLabel={confirm === 'publish' ? 'Publish results' : 'Unpublish'} title={confirm === 'publish' ? 'Publish final results?' : 'Hide results again?'}
        message={confirm === 'publish' ? 'Rankings are recalculated, evaluations are locked, and every team is notified. You can unpublish later.' : 'Participants will no longer see results. Evaluations stay locked until you reopen them individually.'} />
    </>
  );
}
