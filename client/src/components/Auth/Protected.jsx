import { useAuth } from '../context/AuthContext';

export default function Protected({ children, onLoginRequired }) {
  const { user, loading } = useAuth();

  if (loading) return null;

  if (!user) {
    onLoginRequired();
    return null;
  }

  return children;
}
