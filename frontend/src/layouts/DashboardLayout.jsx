import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Bell, ClipboardCheck, ClipboardList, FolderKanban, Gavel, LayoutDashboard, LogOut, Menu, Moon, ScrollText, Sun, Swords, Trophy, User, Users, UsersRound, X, Lightbulb, Send, Link2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';
import { Logo } from '../components/Misc';
import { cn } from '../components/ui';
import { fmtDateTime, initials } from '../utils/format';

const NAV = {
  admin: [
    ['/admin', 'Dashboard', LayoutDashboard, true], ['/admin/competitions', 'Competitions', Swords], ['/admin/problems', 'Problem statements', Lightbulb],
    ['/admin/participants', 'Participants', Users], ['/admin/judges', 'Judges', Gavel], ['/admin/teams', 'Teams', UsersRound],
    ['/admin/submissions', 'Submissions', FolderKanban], ['/admin/assignments', 'Judge assignments', Link2], ['/admin/evaluations', 'Evaluations', ClipboardCheck],
    ['/admin/leaderboard', 'Leaderboard & reports', Trophy], ['/admin/audit-logs', 'Audit logs', ScrollText],
  ],
  judge: [['/judge', 'Dashboard', LayoutDashboard, true], ['/judge/assignments', 'Assigned submissions', ClipboardList], ['/judge/evaluations', 'My evaluations', ClipboardCheck]],
  participant: [['/participant', 'Dashboard', LayoutDashboard, true], ['/participant/team', 'My team', UsersRound], ['/participant/problems', 'Problem statements', Lightbulb], ['/participant/submission', 'Submission', Send], ['/participant/results', 'Results', Trophy]],
};

function Notifications() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const ref = useRef();
  const load = () => api.get('/notifications').then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  useEffect(() => { const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false); document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const toggle = async () => { setOpen(!open); if (!open && data.unread) { await api.post('/notifications/read').catch(() => {}); setTimeout(load, 1500); } };
  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ghost relative !p-2" onClick={toggle} aria-label="Notifications"><Bell size={18} />{data.unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-electric-500" />}</button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-pop dark:border-white/10 dark:bg-[#0E1730]">
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-bold dark:border-white/10">Notifications</p>
          <div className="max-h-80 overflow-y-auto">
            {data.items.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">You’re all caught up.</p>}
            {data.items.map((n) => (
              <div key={n.id} className="border-b border-slate-50 px-4 py-3 last:border-0 dark:border-white/5">
                <p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-slate-500 dark:text-slate-400">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{fmtDateTime(n.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const [side, setSide] = useState(false);
  const [menu, setMenu] = useState(false);
  const mref = useRef();
  useEffect(() => setSide(false), [loc.pathname]);
  useEffect(() => { const h = (e) => mref.current && !mref.current.contains(e.target) && setMenu(false); document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const items = NAV[user.role];
  const out = async () => { await logout(); toast.success('Signed out'); nav('/login'); };

  const Sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <div className="flex h-16 items-center justify-between px-5 text-white"><Logo light /><button className="lg:hidden" onClick={() => setSide(false)} aria-label="Close menu"><X size={20} /></button></div>
      <p className="px-5 pb-2 pt-3 text-xs font-semibold text-navy-300">{user.role === 'admin' ? 'Organiser' : user.role === 'judge' ? 'Judge' : 'Participant'} workspace</p>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {items.map(([to, text, Icon, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'bg-electric-500 text-white' : 'hover:bg-white/10 hover:text-white')}>
            <Icon size={17} />{text}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4 text-xs text-navy-300">Signed in as <span className="font-semibold text-white">{user.name}</span></div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{Sidebar}</aside>
      {side && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-navy-950/60" onClick={() => setSide(false)} /><div className="absolute inset-y-0 left-0 w-64">{Sidebar}</div></div>}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur dark:border-white/10 dark:bg-[#070D1C]/85 sm:px-6">
          <button className="btn btn-ghost !p-2 lg:hidden" onClick={() => setSide(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="flex-1" />
          <button className="btn btn-ghost !p-2" onClick={toggle} aria-label="Toggle dark mode">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <Notifications />
          <div className="relative" ref={mref}>
            <button onClick={() => setMenu(!menu)} className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100 dark:hover:bg-white/10" aria-haspopup="menu" aria-expanded={menu}>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-electric-500 text-xs font-bold text-white">{initials(user.name)}</span>
              <span className="hidden text-left sm:block"><span className="block text-sm font-semibold leading-tight">{user.name}</span><span className="block text-xs capitalize text-slate-500">{user.role}</span></span>
            </button>
            {menu && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-pop dark:border-white/10 dark:bg-[#0E1730]" role="menu">
                <button className="btn btn-ghost w-full !justify-start" onClick={() => { setMenu(false); nav(`/${user.role}/profile`); }}><User size={16} />My profile</button>
                <button className="btn btn-ghost w-full !justify-start text-red-600" onClick={out}><LogOut size={16} />Sign out</button>
              </motion.div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
