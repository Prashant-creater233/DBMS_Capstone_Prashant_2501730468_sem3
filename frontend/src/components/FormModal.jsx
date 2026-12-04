import { useEffect, useState } from 'react';
import { Button, Field, Modal } from './ui';
import { errMsg } from '../services/api';
import { toast } from 'sonner';

/** fields: [{ name,label,type,options,required,min,max,hint,placeholder,full }] */
export default function FormModal({ open, onClose, title, fields, initial, onSubmit, submitLabel = 'Save changes', size = 'md' }) {
  const [vals, setVals] = useState({});
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setVals(initial || {}); setErrs({}); } }, [open, initial]);

  const set = (n, v) => { setVals((s) => ({ ...s, [n]: v })); setErrs((s) => ({ ...s, [n]: undefined })); };
  const validate = () => {
    const e = {};
    fields.forEach((f) => {
      const v = vals[f.name];
      if (f.hidden) return;
      if (f.required && (v === undefined || v === null || String(v).trim() === '')) e[f.name] = `${f.label} is required`;
      else if (f.type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) e[f.name] = 'Enter a valid email';
      else if (f.minLength && v && String(v).length < f.minLength) e[f.name] = `Use at least ${f.minLength} characters`;
      else if (f.type === 'number' && v !== '' && v != null && f.min != null && Number(v) < f.min) e[f.name] = `Must be at least ${f.min}`;
    });
    setErrs(e); return !Object.keys(e).length;
  };
  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try { await onSubmit(vals); onClose(); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size={size}
      footer={<><Button variant="outline" onClick={onClose} type="button">Cancel</Button><Button loading={busy} type="submit" form="form-modal">{submitLabel}</Button></>}>
      <form id="form-modal" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {fields.filter((f) => !f.hidden).map((f) => (
          <div key={f.name} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
            {f.type === 'checkbox' ? (
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-electric-500" checked={!!vals[f.name]} onChange={(e) => set(f.name, e.target.checked)} />{f.label}</label>
            ) : (
              <Field label={f.label + (f.required ? ' *' : '')} error={errs[f.name]} hint={f.hint}>
                {f.type === 'textarea' ? <textarea rows={4} className="input" value={vals[f.name] ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
                  : f.type === 'select' ? (
                    <select className="input" value={vals[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                      <option value="">Select…</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : <input className="input" type={f.type || 'text'} min={f.min} max={f.max} step={f.step} value={vals[f.name] ?? ''} placeholder={f.placeholder} autoComplete="off" onChange={(e) => set(f.name, e.target.value)} />}
              </Field>
            )}
          </div>
        ))}
      </form>
    </Modal>
  );
}
