import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context.js';

export function ProtectedRoute({ children }) {
  const { user, status } = useAuth();
  if (status === 'checking') return <div className="page-loading">Loading your pantry…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function GuestRoute({ children }) {
  const { user, status } = useAuth();
  if (status === 'checking') return <div className="page-loading">Loading…</div>;
  if (user) return <Navigate to="/" replace />;
  return children;
}
