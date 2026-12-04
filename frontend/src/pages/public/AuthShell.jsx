import { Link } from 'react-router-dom';
import { Logo } from '../../components/Misc';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/"><Logo light /></Link>
        <div>
          <p className="font-display text-4xl font-extrabold leading-tight">Build it in 48 hours.<br />Get scored in minutes.</p>
          <p className="mt-4 max-w-md text-navy-200">Teams submit, judges score against clear criteria, and the leaderboard ranks itself. Nothing to tally by hand.</p>
          <div className="mt-10 max-w-sm rounded-xl border border-white/10 bg-white/5 p-4 text-sm">
            {[['Innovation', 18, 20], ['Technical Implementation', 26, 30], ['Problem Solving', 17, 20]].map(([n, s, m]) => (
              <div key={n} className="mb-3 last:mb-0"><div className="mb-1 flex justify-between"><span>{n}</span><span className="tabular-nums text-navy-200">{s}/{m}</span></div><div className="h-1.5 rounded-full bg-white/10"><div className="h-1.5 rounded-full bg-electric-400" style={{ width: `${(s / m) * 100}%` }} /></div></div>
            ))}
          </div>
        </div>
        <p className="text-xs text-navy-300">© {new Date().getFullYear()} HackHub</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mb-7 mt-2 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          {children}
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}
