export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const num = (v, d = 1) => (v === null || v === undefined || v === '' ? '—' : Number(v).toFixed(d).replace(/\.0+$/, ''));
export const toInputDT = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
export const toISO = (v) => (v ? new Date(v).toISOString() : null);
export const initials = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase();
export const fileSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const label = (s = '') => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const TONES = {
  open: 'green', active: 'green', final: 'green', evaluated: 'green', published: 'green', easy: 'green',
  submitted: 'blue', under_review: 'amber', judging: 'amber', draft: 'slate', pending: 'slate', medium: 'amber',
  closed: 'red', hard: 'red', inactive: 'red', completed: 'violet', under_evaluation: 'amber',
  admin: 'violet', judge: 'blue', participant: 'slate',
};
export const tone = (s) => TONES[s] || 'slate';
