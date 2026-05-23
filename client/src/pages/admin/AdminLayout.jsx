import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { logout } from '../../services/api.js';

export default function AdminLayout() {
  const { user, setUser, loading } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!loading && user?.role !== 'admin') {
      navigate('/', { replace: true });
    }
  }, [loading, user, navigate]);

  const handleLogout = async () => {
    await logout();
    setUser(null);
    navigate('/login');
  };

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  if (user?.role !== 'admin') {
    return null;
  }

  return (
    <div className="flex h-screen bg-emerald-950/10">
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-emerald-950 text-emerald-50 transition-all duration-300 flex flex-col shadow-2xl`}>
        <div className="p-4 border-b border-emerald-800">
          {sidebarOpen && <h1 className="font-bold text-xl">Admin Panel</h1>}
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            className="mt-2 p-2 hover:bg-emerald-900 rounded text-sm text-emerald-100"
          >
            {sidebarOpen ? 'Collapse' : 'Open'}
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link to="/admin/dashboard" className="block p-3 hover:bg-emerald-900 rounded transition">
            {sidebarOpen ? 'Dashboard' : 'D'}
          </Link>
          <Link to="/admin/verification-requests" className="block p-3 hover:bg-emerald-900 rounded transition">
            {sidebarOpen ? 'Verification Requests' : 'V'}
          </Link>
        </nav>

        <div className="p-4 border-t border-emerald-800 space-y-2">
          {sidebarOpen && <p className="text-sm text-emerald-200">{user?.name}</p>}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full p-2 bg-emerald-800 hover:bg-emerald-700 rounded transition text-sm"
          >
            {sidebarOpen ? 'Logout' : 'Out'}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-emerald-900 border-b border-emerald-800 px-8 py-4 shadow-sm">
          <h2 className="text-2xl font-bold text-emerald-50">Admin Dashboard</h2>
        </div>

        <main className="flex-1 overflow-auto p-8 text-slate-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
