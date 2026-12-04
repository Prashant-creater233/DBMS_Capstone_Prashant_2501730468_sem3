import { useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { toast } from 'sonner';
import { download, errMsg } from '../services/api';
import { fileSize } from '../utils/format';
import { Skeleton } from './ui';

export function FileList({ files, onDelete }) {
  const [busy, setBusy] = useState(null);
  if (!files?.length) return <p className="text-sm text-slate-500">No files uploaded.</p>;
  const get = async (f) => { setBusy(f.id); try { await download(`/files/${f.id}`, undefined, f.original_name); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); } };
  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-white/10 dark:border-white/10">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
          <FileText size={16} className="text-electric-500" />
          <span className="min-w-0 flex-1 truncate">{f.original_name}</span>
          <span className="text-xs text-slate-500">{fileSize(f.size_bytes)}</span>
          <button className="btn btn-ghost btn-sm" disabled={busy === f.id} onClick={() => get(f)} aria-label={`Download ${f.original_name}`}><Download size={14} /></button>
          {onDelete && <button className="btn btn-ghost btn-sm text-red-600" onClick={() => onDelete(f)}>Remove</button>}
        </li>
      ))}
    </ul>
  );
}

export const PageSkeleton = () => (
  <div className="space-y-4"><Skeleton className="h-9 w-64" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}</div><Skeleton className="h-72" /></div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="card p-6 text-center"><p className="font-semibold text-red-600">{message}</p>{onRetry && <button className="btn btn-outline mt-3" onClick={onRetry}>Try again</button>}</div>
);

export const Logo = ({ light }) => (
  <span className="inline-flex items-center gap-2 font-display text-lg font-extrabold">
    <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy-900 dark:bg-electric-500"><svg viewBox="0 0 32 32" width="20" height="20"><path d="M9 22V10h3v4.5h8V10h3v12h-3v-4.8h-8V22z" fill={light ? '#fff' : '#2F6BFF'} className="dark:fill-white" /></svg></span>
    HackHub
  </span>
);
