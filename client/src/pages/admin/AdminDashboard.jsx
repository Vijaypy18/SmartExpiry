import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminStats } from '../../services/api';

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role !== 'admin') {
      navigate('/', { replace: true });
      return;
    }

    loadStats();
  }, [authLoading, user, navigate]);

  const loadStats = async () => {
    try {
      setLoading(true);
      const data = await fetchAdminStats();
      setStats(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-red-600 p-4 bg-red-50 rounded">{error}</div>;

  const cards = [
    { label: 'Pending Stores', value: stats?.pending || 0, status: 'pending', color: 'text-amber-600' },
    { label: 'Approved Stores', value: stats?.approved || 0, status: 'approved', color: 'text-emerald-700' },
    { label: 'Rejected Stores', value: stats?.rejected || 0, status: 'rejected', color: 'text-red-700' },
    { label: 'Total Stores', value: stats?.total || 0, status: '', color: 'text-emerald-900' },
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8 text-emerald-950">Admin Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        {cards.map((card) => (
          <div key={card.label} className="bg-white p-6 rounded-lg shadow border border-emerald-100">
            <div className={`text-4xl font-bold mb-2 ${card.color}`}>{card.value}</div>
            <p className="text-slate-700">{card.label}</p>
            <button
              type="button"
              onClick={() => navigate(`/admin/verification-requests${card.status ? `?status=${card.status}` : ''}`)}
              className="mt-4 text-emerald-800 hover:text-emerald-950 text-sm font-medium"
            >
              View Details
            </button>
          </div>
        ))}
      </div>

      <div className="bg-white p-6 rounded-lg shadow border border-emerald-100">
        <h2 className="text-xl font-bold mb-4 text-emerald-950">Quick Actions</h2>
        <button
          type="button"
          onClick={() => navigate('/admin/verification-requests?status=pending')}
          className="px-6 py-2 bg-emerald-900 text-white rounded hover:bg-emerald-950 transition"
        >
          Review Pending Stores
        </button>
      </div>
    </div>
  );
}
