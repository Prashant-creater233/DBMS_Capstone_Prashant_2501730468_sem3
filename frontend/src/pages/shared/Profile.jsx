import { useState } from 'react';
import { toast } from 'sonner';
import api, { errMsg } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, Card, CardHeader, Field, PageHeader } from '../../components/ui';
import { fmtDate } from '../../utils/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user.name, phone: user.phone || '', institution: user.institution || '', bio: user.bio || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const [busy2, setBusy2] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return toast.error('Name is too short');
    setBusy(true);
    try { const r = await api.put('/auth/profile', f); setUser(r.data.user); toast.success('Profile saved'); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const change = async (e) => {
    e.preventDefault(); setBusy2(true);
    try { await api.put('/auth/password', pw); setPw({ currentPassword: '', newPassword: '' }); toast.success('Password updated'); } catch (err) { toast.error(errMsg(err)); } finally { setBusy2(false); }
  };

  return (
    <>
      <PageHeader title="My profile" subtitle={`${user.email} · member since ${fmtDate(user.created_at)}`} actions={<Badge value={user.role} />} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Personal details" />
          <form onSubmit={save} className="space-y-4 p-5">
            <Field label="Full name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
              <Field label="College / organisation"><input className="input" value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} /></Field>
            </div>
            <Field label="Bio"><textarea rows={3} className="input" maxLength={500} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
            <Button loading={busy} type="submit">Save profile</Button>
          </form>
        </Card>
        <Card><CardHeader title="Change password" />
          <form onSubmit={change} className="space-y-4 p-5">
            <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
            <Field label="New password" hint="8+ characters with a letter and a number"><input className="input" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
            <Button loading={busy2} type="submit" disabled={!pw.currentPassword || !pw.newPassword}>Update password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
