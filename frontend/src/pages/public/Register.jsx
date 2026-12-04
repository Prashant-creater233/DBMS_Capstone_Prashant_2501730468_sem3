import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../services/api';
import { Button, Field } from '../../components/ui';
import AuthShell from './AuthShell';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', institution: '', phone: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrs({ ...errs, [k]: undefined }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email';
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) er.password = 'Use 8+ characters with a letter and a number';
    setErrs(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { await register({ ...f, name: f.name.trim(), email: f.email.trim() }); toast.success('Account created'); nav('/participant', { replace: true }); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create your account" subtitle="Participants can form a team and submit projects right after signing up." footer={<>Already registered? <Link to="/login" className="font-semibold text-electric-600">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" error={errs.name}><input className="input" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
        <Field label="Email" error={errs.email}><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Password" error={errs.password} hint="At least 8 characters, with a letter and a number"><input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="College / organisation"><input className="input" value={f.institution} onChange={set('institution')} /></Field>
          <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
        </div>
        <Button className="w-full" loading={busy} type="submit">Create account</Button>
      </form>
    </AuthShell>
  );
}
