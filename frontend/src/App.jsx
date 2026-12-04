import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute, { homeFor } from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import { useAuth } from './context/AuthContext';
import Landing from './pages/public/Landing';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import Profile from './pages/shared/Profile';
import AdminDashboard from './pages/admin/Dashboard';
import Users from './pages/admin/Users';
import Competitions from './pages/admin/Competitions';
import Problems from './pages/admin/Problems';
import Teams from './pages/admin/Teams';
import Submissions from './pages/admin/Submissions';
import Assignments from './pages/admin/Assignments';
import Evaluations from './pages/admin/Evaluations';
import Leaderboard from './pages/admin/Leaderboard';
import AuditLogs from './pages/admin/AuditLogs';
import JudgeDashboard from './pages/judge/Dashboard';
import JudgeAssignments from './pages/judge/Assignments';
import Evaluate from './pages/judge/Evaluate';
import MyEvaluations from './pages/judge/MyEvaluations';
import PDashboard from './pages/participant/Dashboard';
import Team from './pages/participant/Team';
import PProblems from './pages/participant/Problems';
import Submission from './pages/participant/Submission';
import Results from './pages/participant/Results';

function Guest({ children }) {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Guest><Login /></Guest>} />
      <Route path="/register" element={<Guest><Register /></Guest>} />

      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="competitions" element={<Competitions />} />
          <Route path="problems" element={<Problems />} />
          <Route path="participants" element={<Users role="participant" />} />
          <Route path="judges" element={<Users role="judge" />} />
          <Route path="teams" element={<Teams />} />
          <Route path="submissions" element={<Submissions />} />
          <Route path="assignments" element={<Assignments />} />
          <Route path="evaluations" element={<Evaluations />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="audit-logs" element={<AuditLogs />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['judge']} />}>
        <Route path="/judge" element={<DashboardLayout />}>
          <Route index element={<JudgeDashboard />} />
          <Route path="assignments" element={<JudgeAssignments />} />
          <Route path="evaluate/:id" element={<Evaluate />} />
          <Route path="evaluations" element={<MyEvaluations />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['participant']} />}>
        <Route path="/participant" element={<DashboardLayout />}>
          <Route index element={<PDashboard />} />
          <Route path="team" element={<Team />} />
          <Route path="problems" element={<PProblems />} />
          <Route path="submission" element={<Submission />} />
          <Route path="results" element={<Results />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
