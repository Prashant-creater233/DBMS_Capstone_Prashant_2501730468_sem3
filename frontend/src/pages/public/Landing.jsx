import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronDown, ClipboardCheck, FileUp, Gavel, Lock, Moon, ShieldCheck, Sun, Trophy, UsersRound, BarChart3, Download } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Logo } from '../../components/Misc';
import { Skeleton } from '../../components/ui';
import { fmtDate } from '../../utils/format';
import { homeFor } from '../../routes/ProtectedRoute';

const CRITERIA = [['Innovation', 18, 20], ['Technical Implementation', 27, 30], ['Problem Solving', 17, 20], ['Presentation', 13, 15], ['Practical Impact', 14, 15]];
const BOARD = [[1, 'Byte Benders', 89.0], [2, 'Neural Nomads', 83.5], [3, 'Quantum Quokkas', 78.0]];

function ScoreSheet() {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}
      className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-5 text-navy-900 shadow-pop dark:bg-[#0E1730] dark:text-slate-100">
      <div className="flex items-center justify-between"><div><p className="text-xs text-slate-500">Score sheet · Byte Benders</p><p className="font-display text-lg font-bold">CampusPath</p></div><span className="badge bg-emerald-50 text-emerald-700">Final</span></div>
      <div className="mt-4 space-y-3">
        {CRITERIA.map(([n, s, m], i) => (
          <div key={n}><div className="mb-1 flex justify-between text-sm"><span>{n}</span><span className="tabular-nums text-slate-500">{s} / {m}</span></div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10"><motion.div className="h-2 rounded-full bg-electric-500" initial={{ width: 0 }} animate={{ width: `${(s / m) * 100}%` }} transition={{ delay: 0.3 + i * 0.12, duration: 0.7 }} /></div></div>
        ))}
      </div>
      <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3 dark:border-white/10"><span className="text-sm text-slate-500">Judge total</span><span className="font-display text-2xl font-extrabold tabular-nums">89 <span className="text-sm font-medium text-slate-400">/ 100</span></span></div>
      <div className="mt-4 rounded-lg bg-slate-50 p-3 dark:bg-white/5">
        <p className="mb-2 text-xs font-semibold text-slate-500">Leaderboard · average of judges</p>
        {BOARD.map(([r, t, s]) => <div key={t} className="flex items-center justify-between py-1 text-sm"><span className="flex items-center gap-2"><span className="grid h-5 w-5 place-items-center rounded-full bg-navy-900 text-[11px] font-bold text-white">{r}</span>{t}</span><span className="tabular-nums font-semibold">{s.toFixed(1)}</span></div>)}
      </div>
    </motion.div>
  );
}

const FAQ = [
  ['Who can register?', 'Any student can create a participant account. Judges and organisers are added by the admin.'],
  ['How large can a team be?', 'The organiser sets the minimum and maximum team size for each competition. You can join a team with its invitation code.'],
  ['Can I change my submission?', 'Yes, until the submission deadline, and as long as evaluation has not started on your project.'],
  ['How is the winner decided?', 'Each assigned judge scores every criterion. A project’s score is the average of its judges’ totals, and ties share the same rank.'],
  ['When do I see results?', 'Only after the admin publishes them. Until then, scores stay hidden from participants.'],
];

export default function Landing() {
  const { user } = useAuth();
  const { dark, toggle } = useTheme();
  const { data, loading } = useFetch('/public/overview');
  const [open, setOpen] = useState(0);
  const c = data?.competition;
  const stats = data?.stats;
  const timeline = c ? [['Competition opens', c.start_date], ['Team registration closes', c.registration_deadline], ['Submissions due', c.submission_deadline], ['Competition ends', c.end_date]] : [];

  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-white/10 dark:bg-[#070D1C]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            {[['about', 'About'], ['how', 'How it works'], ['features', 'Features'], ['timeline', 'Timeline'], ['faq', 'FAQ']].map(([id, t]) => <a key={id} href={`#${id}`} className="hover:text-electric-600">{t}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost !p-2" onClick={toggle} aria-label="Toggle dark mode">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            {user ? <Link to={homeFor(user.role)} className="btn btn-primary">Open dashboard</Link> : <><Link to="/login" className="btn btn-ghost">Sign in</Link><Link to="/register" className="btn btn-primary">Register</Link></>}
          </div>
        </div>
      </header>

      <section className="bg-navy-900 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div>
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] sm:text-6xl">Run the whole hackathon from one place.</h1>
            <p className="mt-5 max-w-xl text-lg text-navy-200">{c?.description || 'Register teams, publish problem statements, collect submissions, assign judges and publish ranked results. Scores add up and rankings update automatically.'}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-accent !px-5 !py-3 text-base">Register your team</Link>
              <Link to="/login" className="btn !px-5 !py-3 text-base text-white ring-1 ring-white/25 hover:bg-white/10">Sign in</Link>
            </div>
            {c && <p className="mt-6 text-sm text-navy-300">Now running: <span className="font-semibold text-white">{c.title}</span> · submissions due {fmtDate(c.submission_deadline)}</p>}
          </div>
          <div className="flex justify-center lg:justify-end"><ScoreSheet /></div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-[#0A1224]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 md:grid-cols-5">
          {[['Participants', stats?.participants], ['Teams', stats?.teams], ['Judges', stats?.judges], ['Problem statements', stats?.problems], ['Submissions', stats?.submissions]].map(([l, v]) => (
            <div key={l}>{loading ? <Skeleton className="h-8 w-14" /> : <p className="font-display text-3xl font-extrabold">{v ?? 0}</p>}<p className="text-sm text-slate-500">{l}</p></div>
          ))}
        </div>
      </section>

      <section id="about" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-10 md:grid-cols-2">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Built for the people who organise, judge and compete.</h2>
          <p className="text-slate-600 dark:text-slate-300">HackHub replaces spreadsheets and email threads. Organisers control competitions, deadlines and judging. Judges only see what they are assigned. Participants form teams, pick a problem and submit, then watch for results the moment they go live.</p>
        </div>
      </section>

      <section id="how" className="bg-white py-20 dark:bg-[#0A1224]">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="mb-10 text-3xl font-extrabold">How it works</h2>
          <ol className="grid gap-6 md:grid-cols-4">
            {[['Register and team up', 'Create an account, then start a team or join one with an invitation code.'], ['Pick a problem and build', 'Choose a problem statement and submit your title, description, links and files.'], ['Judges score', 'Assigned judges rate each criterion. Totals and averages are calculated for them.'], ['Results go live', 'The organiser reviews the ranking and publishes it to everyone.']].map(([t, d], i) => (
              <li key={t} className="relative border-l-2 border-electric-500 pl-4"><span className="font-display text-sm font-bold text-electric-600">Step {i + 1}</span><h3 className="mt-1 text-lg font-bold">{t}</h3><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{d}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="mb-10 text-3xl font-extrabold">What you get</h2>
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {[[UsersRound, 'Teams with invite codes', 'Configurable team sizes, no duplicate memberships.'], [FileUp, 'Submissions with files and links', 'GitHub, demo links and validated uploads until the deadline.'], [Gavel, 'Judge assignment', 'Assign by hand or auto-distribute evenly across judges.'], [ClipboardCheck, 'Criteria-based scoring', 'Configurable maximums; scores can never exceed them.'], [Trophy, 'Automatic ranking', 'Average of final judge totals, with fair tie handling.'], [BarChart3, 'Live analytics', 'Registration and submission trends at a glance.'], [Download, 'CSV and PDF reports', 'Participant lists, score sheets and final results.'], [Lock, 'Role-based access', 'Admin, judge and participant permissions enforced on the server.'], [ShieldCheck, 'Audit trail', 'Every important admin action is logged.']].map(([I, t, d]) => (
            <div key={t} className="flex gap-3"><I size={20} className="mt-0.5 shrink-0 text-electric-500" /><div><h3 className="font-bold">{t}</h3><p className="text-sm text-slate-600 dark:text-slate-300">{d}</p></div></div>
          ))}
        </div>
      </section>

      <section id="timeline" className="bg-white py-20 dark:bg-[#0A1224]">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="mb-8 text-3xl font-extrabold">Important dates</h2>
          {loading ? <Skeleton className="h-40" /> : timeline.length ? (
            <ol className="space-y-5 border-l-2 border-slate-200 pl-6 dark:border-white/10">
              {timeline.map(([t, d]) => <li key={t} className="relative"><span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full bg-electric-500" /><p className="font-semibold">{t}</p><p className="text-sm text-slate-500">{fmtDate(d)}</p></li>)}
            </ol>
          ) : <p className="text-slate-500">Dates will appear here once a competition is published.</p>}
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
        <h2 className="mb-8 text-3xl font-extrabold">Questions</h2>
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#0E1730]">
          {FAQ.map(([q, a], i) => (
            <div key={q}><button className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>{q}<ChevronDown size={18} className={`transition ${open === i ? 'rotate-180' : ''}`} /></button>
              {open === i && <p className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300">{a}</p>}</div>
          ))}
        </div>
      </section>

      <footer className="bg-navy-900 text-navy-200">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center">
          <div><span className="text-white"><Logo light /></span><p className="mt-2 text-sm">Online competition and hackathon management.</p></div>
          <div className="flex gap-5 text-sm"><Link to="/login" className="hover:text-white">Sign in</Link><Link to="/register" className="hover:text-white">Register</Link><a href="#faq" className="hover:text-white">FAQ</a></div>
          <p className="text-xs text-navy-300">© {new Date().getFullYear()} HackHub</p>
        </div>
      </footer>
    </div>
  );
}
