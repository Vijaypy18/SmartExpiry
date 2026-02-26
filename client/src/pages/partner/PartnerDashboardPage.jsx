import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, UtensilsCrossed, LayoutDashboard, TrendingUp, Package, Users, Loader2 } from 'lucide-react';
import { getPartnerProfile } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function PartnerDashboardPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }

    const fetchPartner = async () => {
      try {
        const response = await getPartnerProfile();
        if (response?.success && response?.data) {
          setPartner(response.data);
        } else {
          navigate('/partners');
        }
      } catch (error) {
        console.error('Error fetching partner:', error);
        navigate('/partners');
      } finally {
        setLoading(false);
      }
    };

    fetchPartner();
  }, [user, authLoading, navigate]);

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Dashboard</h1>
        <p className="text-gray-600">Overview of your business performance</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Revenue</p>
              <p className="text-2xl font-bold text-gray-800">$0</p>
            </div>
            <TrendingUp className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Orders</p>
              <p className="text-2xl font-bold text-gray-800">0</p>
            </div>
            <Package className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Active Stores</p>
              <p className="text-2xl font-bold text-gray-800">0</p>
            </div>
            <Store className="w-8 h-8 text-purple-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-orange-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Customers</p>
              <p className="text-2xl font-bold text-gray-800">0</p>
            </div>
            <Users className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <button
          onClick={() => navigate('/partners/stores')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <Store className="w-10 h-10 text-green-600" />
            <span className="text-xl font-bold text-gray-800">Stores</span>
          </div>
          <p className="text-gray-600 text-sm">Manage your store locations and inventory</p>
        </button>

        <button
          onClick={() => navigate('/partners/restaurants')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <UtensilsCrossed className="w-10 h-10 text-green-600" />
            <span className="text-xl font-bold text-gray-800">Restaurants</span>
          </div>
          <p className="text-gray-600 text-sm">Manage your restaurant locations and menu items</p>
        </button>

        <button
          onClick={() => navigate('/partners/profile')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <LayoutDashboard className="w-10 h-10 text-green-600" />
            <span className="text-xl font-bold text-gray-800">Profile</span>
          </div>
          <p className="text-gray-600 text-sm">Update your business information</p>
        </button>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Recent Activity</h2>
        <div className="text-center py-12">
          <p className="text-gray-500">No recent activity</p>
        </div>
      </div>
    </div>
  );
}
