import { Navigate, Route, Routes } from 'react-router';
import { AuthPage } from './features/auth/auth-page.tsx';
import { useSession } from './features/auth/session.ts';
import { DashboardPage } from './features/dashboard/dashboard-page.tsx';
import { LoadError } from './shared/ui/message.tsx';

export function App() {
  const session = useSession();

  if (session.error) {
    return (
      <div className="p-8">
        <LoadError error={session.error} onRetry={session.refetch} />
      </div>
    );
  }
  if (session.data === undefined) return null;

  if (!session.data) {
    return (
      <Routes>
        <Route path="/entrar" element={<AuthPage key="login" mode="login" />} />
        <Route path="/crear-cuenta" element={<AuthPage key="register" mode="register" />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<DashboardPage account={session.data} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
