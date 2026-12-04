import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Lock, Upload } from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import Countdown from '../../components/Countdown';
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, PageHeader } from '../../components/ui';
import { ErrorBox, FileList, PageSkeleton } from '../../components/Misc';
import { fmtDateTime } from '../../utils/format';

export default function Submission() {
  const { data, loading, error, reload } = useFetch('/participant/submission');
  const [f, setF] = useState({ title: '', description: '', githubUrl: '', demoUrl: '' });
  const [busy, setBusy] = useState('');
  const [rm, setRm] = useState(null);
  const fileRef = useRef();

  useEffect(() => { const s = data?.submission; if (s) setF({ title: s.title || '', description: s.description || '', githubUrl: s.github_url || '', demoUrl: s.demo_url || '' }); }, [data]);
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  const { submission: s, team, competition: c } = data;
  if (!team) return <><PageHeader title="Submission" /><Card><EmptyState title="Join a team first" message="Submissions belong to teams." action={<Link className="btn btn-primary" to="/participant/team">Go to My team</Link>} /></Card></>;
  if (!team.problem) return <><PageHeader title="Submission" /><Card><EmptyState title="Select a problem statement" message="Your team needs a problem before you can submit." action={<Link className="btn btn-primary" to="/participant/problems">Browse problems</Link>} /></Card></>;
  const locked = !c.submission_open || ['under_review', 'evaluated'].includes(s?.status);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const check = (submit) => {
    if (f.title.trim().length < 3) return 'Add a project title (3+ characters)';
    for (const [k, l] of [['githubUrl', 'GitHub link'], ['demoUrl', 'Demo link']]) if (f[k] && !/^https?:\/\/\S+\.\S+/.test(f[k])) return `${l} must start with http:// or https://`;
    if (submit && f.description.trim().length < 20) return 'Describe your project in at least 20 characters';
    if (submit && !f.githubUrl && !f.demoUrl && !s?.files?.length) return 'Add a GitHub link, demo link or upload a file';
    if (submit && team.member_count < c.min_team_size) return `Your team needs ${c.min_team_size}+ members to submit`;
    return null;
  };
  const save = async (submit) => {
    const m = check(submit); if (m) return toast.error(m);
    setBusy(submit ? 'submit' : 'save');
    try { await api.put('/participant/submission', { ...f, submit }); toast.success(submit ? 'Submitted. You can still edit until the deadline.' : 'Draft saved'); await reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const upload = async (e) => {
    const files = [...e.target.files]; if (!files.length) return;
    if (files.some((x) => x.size > 10 * 1024 * 1024)) { e.target.value = ''; return toast.error('Each file must be 10 MB or smaller'); }
    const fd = new FormData(); files.forEach((x) => fd.append('files', x));
    setBusy('upload');
    try { await api.post('/participant/submission/files', fd); toast.success('Files uploaded'); await reload(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(''); e.target.value = ''; }
  };
  const removeFile = async () => { try { await api.delete(`/participant/submission/files/${rm.id}`); toast.success('File removed'); setRm(null); reload(); } catch (e) { toast.error(errMsg(e)); setRm(null); } };

  return (
    <>
      <PageHeader title="Submission" subtitle={`${team.name} · ${team.problem.title}`} actions={s && <Badge value={s.status} />} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Project details" subtitle={locked ? 'Editing is locked.' : 'Save a draft any time. Submit when ready; you can keep editing until the deadline.'} action={locked && <Lock size={16} className="text-slate-400" />} />
            <div className="space-y-4 p-5">
              <Field label="Project title"><input className="input" disabled={locked} value={f.title} onChange={set('title')} maxLength={180} /></Field>
              <Field label="Description" hint="What problem does it solve, how does it work, what tech did you use?"><textarea className="input" rows={8} disabled={locked} value={f.description} onChange={set('description')} maxLength={10000} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="GitHub repository"><input className="input" type="url" placeholder="https://github.com/…" disabled={locked} value={f.githubUrl} onChange={set('githubUrl')} /></Field>
                <Field label="Demo link"><input className="input" type="url" placeholder="https://…" disabled={locked} value={f.demoUrl} onChange={set('demoUrl')} /></Field>
              </div>
              {!locked && <div className="flex flex-wrap gap-2"><Button variant="outline" loading={busy === 'save'} onClick={() => save(false)}>Save draft</Button><Button loading={busy === 'submit'} onClick={() => save(true)}>{s && s.status !== 'draft' ? 'Update submission' : 'Submit project'}</Button></div>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Project documents" subtitle="PDF, DOC(X), PPT(X), ZIP, PNG or JPG · up to 10 MB each" action={!locked && s && <><input ref={fileRef} type="file" multiple hidden onChange={upload} accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.png,.jpg,.jpeg" /><Button size="sm" variant="outline" icon={Upload} loading={busy === 'upload'} onClick={() => fileRef.current.click()}>Upload files</Button></>} />
            <div className="p-5">{!s ? <p className="text-sm text-slate-500">Save a draft first, then you can upload files.</p> : <FileList files={s.files} onDelete={locked ? undefined : setRm} />}</div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5"><p className="text-sm font-semibold text-slate-500">Time left to submit</p><div className="mt-3"><Countdown to={c.submission_deadline} closedLabel="Submissions closed" /></div><p className="mt-3 text-xs text-slate-500">Deadline {fmtDateTime(c.submission_deadline)}</p></Card>
          <Card className="p-5"><p className="text-sm font-semibold text-slate-500">Status</p><div className="mt-2">{s ? <Badge value={s.status} /> : <Badge value="draft">Not started</Badge>}</div>
            {s?.submitted_at && <p className="mt-2 text-xs text-slate-500">First submitted {fmtDateTime(s.submitted_at)}</p>}
            {s?.status === 'under_review' && <p className="mt-2 text-xs text-slate-500">Judges are reviewing your project, so it’s now locked.</p>}</Card>
        </div>
      </div>
      <ConfirmDialog open={!!rm} onClose={() => setRm(null)} onConfirm={removeFile} danger confirmLabel="Remove" title="Remove this file?" message={rm?.original_name} />
    </>
  );
}
