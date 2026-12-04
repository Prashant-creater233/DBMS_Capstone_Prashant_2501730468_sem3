import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Lock } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Badge, Button, Card, CardHeader, ConfirmDialog, Field } from '../../components/ui';
import { ErrorBox, FileList, PageSkeleton } from '../../components/Misc';
import { num } from '../../utils/format';

export default function Evaluate() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, error, reload } = useFetch(`/judge/submissions/${id}`);
  const [scores, setScores] = useState({});
  const [comments, setComments] = useState({});
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!data) return;
    const s = {}, c = {};
    data.evaluation?.scores.forEach((x) => { s[x.criterion_id] = x.score; c[x.criterion_id] = x.comment || ''; });
    setScores(s); setComments(c); setFeedback(data.evaluation?.feedback || '');
  }, [data]);

  const locked = data?.locked || data?.evaluation?.status === 'final';
  const total = useMemo(() => Object.values(scores).reduce((a, v) => a + (Number(v) || 0), 0), [scores]);
  const max = useMemo(() => (data?.criteria || []).reduce((a, c) => a + Number(c.max_score), 0), [data]);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading || !data) return <PageSkeleton />;
  const { submission: s, criteria, files } = data;

  const payload = (finalize) => ({ finalize, feedback, scores: criteria.filter((c) => scores[c.id] !== undefined && scores[c.id] !== '').map((c) => ({ criterionId: c.id, score: Number(scores[c.id]), comment: comments[c.id] || '' })) });
  const invalid = criteria.find((c) => scores[c.id] !== undefined && scores[c.id] !== '' && (Number(scores[c.id]) < 0 || Number(scores[c.id]) > Number(c.max_score)));
  const complete = criteria.every((c) => scores[c.id] !== undefined && scores[c.id] !== '');

  const save = async (finalize) => {
    if (invalid) return toast.error(`${invalid.name} must be between 0 and ${num(invalid.max_score)}`);
    setBusy(true);
    try { await api.put(`/judge/submissions/${id}/evaluation`, payload(finalize)); toast.success(finalize ? 'Evaluation finalized' : 'Draft saved'); setConfirm(false); if (finalize) nav('/judge/assignments'); else reload(); }
    catch (e) { toast.error(errMsg(e)); setConfirm(false); } finally { setBusy(false); }
  };

  return (
    <>
      <Link to="/judge/assignments" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-electric-600"><ArrowLeft size={15} />Back to assigned submissions</Link>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold">{s.title}</h1>{data.evaluation && <Badge value={data.evaluation.status} />}</div>
            <p className="mt-1 text-sm text-slate-500">{s.team_name} · {s.problem_title || 'No problem selected'}</p>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{s.description || 'No description provided.'}</p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              {s.github_url && <a className="inline-flex items-center gap-1 font-semibold text-electric-600" href={s.github_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />Repository</a>}
              {s.demo_url && <a className="inline-flex items-center gap-1 font-semibold text-electric-600" href={s.demo_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />Live demo</a>}
            </div>
          </Card>
          <Card><CardHeader title="Uploaded files" /><div className="p-5"><FileList files={files} /></div></Card>
          {s.problem_description && <Card><CardHeader title="Problem statement" /><p className="whitespace-pre-wrap p-5 text-sm">{s.problem_description}</p></Card>}
        </div>

        <Card className="h-fit xl:sticky xl:top-24">
          <CardHeader title="Score sheet" subtitle={locked ? 'This evaluation is locked.' : 'Scores cannot exceed each criterion’s maximum.'} action={locked && <Lock size={16} className="text-slate-400" />} />
          <div className="space-y-5 p-5">
            {criteria.map((c) => {
              const v = scores[c.id] ?? '';
              const bad = v !== '' && (Number(v) < 0 || Number(v) > Number(c.max_score));
              return (
                <div key={c.id}>
                  <div className="mb-1.5 flex items-baseline justify-between"><label htmlFor={`c${c.id}`} className="text-sm font-semibold">{c.name}</label><span className="text-xs text-slate-500">max {num(c.max_score)}</span></div>
                  {c.description && <p className="mb-2 text-xs text-slate-500">{c.description}</p>}
                  <div className="flex items-center gap-3">
                    <input type="range" min={0} max={c.max_score} step={0.5} disabled={locked} value={v === '' ? 0 : v} onChange={(e) => setScores({ ...scores, [c.id]: e.target.value })} className="h-2 flex-1 accent-electric-500" aria-label={`${c.name} slider`} />
                    <input id={`c${c.id}`} type="number" min={0} max={c.max_score} step={0.5} disabled={locked} value={v} onChange={(e) => setScores({ ...scores, [c.id]: e.target.value })} className={`input !w-20 text-center ${bad ? '!border-red-500' : ''}`} />
                  </div>
                  {bad && <p className="mt-1 text-xs font-medium text-red-600">Enter 0 to {num(c.max_score)}</p>}
                  <input className="input mt-2 text-xs" placeholder="Comment (optional)" maxLength={500} disabled={locked} value={comments[c.id] || ''} onChange={(e) => setComments({ ...comments, [c.id]: e.target.value })} />
                </div>
              );
            })}
            <div className="flex items-baseline justify-between border-t border-slate-100 pt-4 dark:border-white/10"><span className="font-semibold">Total</span><span className="font-display text-3xl font-extrabold tabular-nums">{num(total)}<span className="text-base font-medium text-slate-400"> / {num(max)}</span></span></div>
            <Field label="Overall feedback for the team"><textarea rows={4} className="input" maxLength={2000} disabled={locked} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="What worked well? What would you improve?" /></Field>
            {!locked && <div className="flex flex-wrap gap-2"><Button variant="outline" loading={busy} disabled={!!invalid} onClick={() => save(false)}>Save draft</Button><Button disabled={!complete || !!invalid || busy} onClick={() => setConfirm(true)} title={complete ? '' : 'Score every criterion to finalize'}>Finalize evaluation</Button></div>}
          </div>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => save(true)} loading={busy} confirmLabel="Finalize" title="Finalize this evaluation?" message="Finalized scores count towards the ranking and can no longer be edited unless an admin reopens them." />
    </>
  );
}
