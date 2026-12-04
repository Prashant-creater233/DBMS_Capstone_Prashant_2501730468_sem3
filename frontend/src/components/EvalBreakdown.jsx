import { useEffect } from 'react';
import useFetch from '../hooks/useFetch';
import { Badge, Modal, Button, Skeleton } from './ui';
import { num } from '../utils/format';

export default function EvalDetail({ id, onClose, onReopen }) {
  const { data, loading } = useFetch(`/admin/evaluations/${id}`, undefined, { enabled: !!id });
  useEffect(() => {}, [id]);
  return (
    <Modal open={!!id} onClose={onClose} title="Evaluation detail" footer={<>{data?.status === 'final' && onReopen && <Button variant="outline" onClick={() => onReopen(data)}>Reopen for judge</Button>}<Button variant="outline" onClick={onClose}>Close</Button></>}>
      {loading || !data ? <Skeleton className="h-40" /> : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{data.project_title}</p><p className="text-sm text-slate-500">{data.team_name} · judged by {data.judge_name}</p></div><Badge value={data.status} /></div>
          <div className="space-y-3">
            {data.scores.map((s) => (
              <div key={s.criterion_id}><div className="mb-1 flex justify-between text-sm"><span>{s.name}</span><span className="tabular-nums font-semibold">{num(s.score)} / {num(s.max_score)}</span></div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10"><div className="h-2 rounded-full bg-electric-500" style={{ width: `${(s.score / s.max_score) * 100}%` }} /></div>
                {s.comment && <p className="mt-1 text-xs text-slate-500">{s.comment}</p>}</div>
            ))}
            {!data.scores.length && <p className="text-sm text-slate-500">No scores saved yet.</p>}
          </div>
          <div className="mt-4 flex justify-between border-t border-slate-100 pt-3 dark:border-white/10"><span className="font-semibold">Total</span><span className="font-display text-xl font-bold">{num(data.total_score)}</span></div>
          {data.feedback && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-white/5">{data.feedback}</p>}
        </>
      )}
    </Modal>
  );
}
