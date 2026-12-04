import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../services/api';
import { Button, Field } from '../../components/ui';
import { homeFor } from '../../routes/ProtectedRoute';
import AuthShell from './AuthShell';

const DEMO = [['Admin', 'admin@hackhub.dev', 'Admin@123'], ['Judge', 'judge1@hackhub.dev', 'Judge@123'], ['Participant', 'participant10@hackhub.dev', 'Participant@123']];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email';
    if (!f.password) er.password = 'Enter your password';
    setErrs(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { const u = await login(f.email.trim(), f.password); toast.success(`Welcome back, ${u.name.split(' ')[0]}`); nav(loc.state?.from?.startsWith(`/${u.role}`) ? loc.state.from : homeFor(u.role), { replace: true }); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Sign in" subtitle="Use the email and password for your HackHub account." footer={<>New to HackHub? <Link to="/register" className="font-semibold text-electric-600">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" error={errs.email}><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" error={errs.password}><input className="input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Button className="w-full" loading={busy} type="submit">Sign in</Button>
      </form>
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-4 dark:border-white/15">
        <p className="mb-2 text-sm font-semibold">Demo accounts</p>
        <div className="space-y-1.5">
          {DEMO.map(([r, em, pw]) => (
            <button key={r} type="button" onClick={() => setF({ email: em, password: pw })} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-white/10">
              <span className="font-medium">{r}</span><span className="text-xs text-slate-500">{em}</span>
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
