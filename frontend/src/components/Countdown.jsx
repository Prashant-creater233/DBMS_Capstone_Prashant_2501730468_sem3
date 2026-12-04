import { useEffect, useState } from 'react';

export default function Countdown({ to, closedLabel = 'Closed' }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = new Date(to).getTime() - now;
  if (!to) return null;
  if (ms <= 0) return <span className="badge bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300">{closedLabel}</span>;
  const s = Math.floor(ms / 1000);
  const parts = [['d', Math.floor(s / 86400)], ['h', Math.floor((s % 86400) / 3600)], ['m', Math.floor((s % 3600) / 60)], ['s', s % 60]];
  return (
    <div className="flex gap-2" role="timer" aria-label="Time remaining">
      {parts.map(([u, n]) => (
        <div key={u} className="min-w-[52px] rounded-lg bg-slate-100 px-2 py-1.5 text-center dark:bg-white/10">
          <div className="font-display text-xl font-bold tabular-nums leading-none">{String(n).padStart(2, '0')}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">{u === 'd' ? 'days' : u === 'h' ? 'hrs' : u === 'm' ? 'min' : 'sec'}</div>
        </div>
      ))}
    </div>
  );
}
