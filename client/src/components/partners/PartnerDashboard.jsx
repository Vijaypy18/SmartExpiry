import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, UtensilsCrossed, LayoutDashboard, Plus } from 'lucide-react';
import { getPartnerStores } from '../../services/api.js';

export default function PartnerDashboard({ partner }) {
  const navigate = useNavigate();
  const [stores, setStores] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await getPartnerStores();
        const allStores = response?.stores || [];
        setStores(allStores.filter((s) => !s.category || s.category !== 'restaurant'));
        setRestaurants(allStores.filter((s) => s.category === 'restaurant'));
      } catch (error) {
        console.error('Error fetching partner data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [partner]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">
          Welcome back, {partner.business_name}!
        </h1>
        <p className="text-gray-600">Manage your stores and restaurants</p>
      </div>

      {/* Dashboard Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <button
          onClick={() => navigate('/partners/dashboard')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <LayoutDashboard className="w-8 h-8 text-green-600" />
            <span className="text-2xl font-bold text-gray-800">Dashboard</span>
          </div>
          <p className="text-gray-600 text-sm">View analytics and manage your business</p>
        </button>

        <button
          onClick={() => navigate('/partners/stores')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <Store className="w-8 h-8 text-green-600" />
            <span className="text-2xl font-bold text-gray-800">Stores</span>
          </div>
          <p className="text-gray-600 text-sm">Manage your store locations</p>
        </button>

        <button
          onClick={() => navigate('/partners/restaurants')}
          className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1 border-2 border-transparent hover:border-green-500 text-left"
        >
          <div className="flex items-center justify-between mb-4">
            <UtensilsCrossed className="w-8 h-8 text-green-600" />
            <span className="text-2xl font-bold text-gray-800">Restaurants</span>
          </div>
          <p className="text-gray-600 text-sm">Manage your restaurant locations</p>
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Stores</p>
              <p className="text-3xl font-bold text-gray-800">{stores.length}</p>
            </div>
            <Store className="w-12 h-12 text-green-600 opacity-50" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Restaurants</p>
              <p className="text-3xl font-bold text-gray-800">{restaurants.length}</p>
            </div>
            <UtensilsCrossed className="w-12 h-12 text-green-600 opacity-50" />
          </div>
        </div>
      </div>

      {/* Recent Stores/Restaurants */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Your Enterprises</h2>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/partners/stores')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Store
            </button>
            <button
              onClick={() => navigate('/partners/restaurants')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Restaurant
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-500 text-center py-8">Loading...</p>
        ) : stores.length === 0 && restaurants.length === 0 ? (
          <div className="text-center py-12">
            <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">No stores or restaurants yet</p>
            <button
              onClick={() => navigate('/partners/stores')}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              Create Your First Store
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {stores.map((store) => (
              <div
                key={store._id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer"
                onClick={() => navigate(`/partners/stores/${store._id}/items`)}
              >
                <div className="flex items-center gap-4">
                  <Store className="w-6 h-6 text-green-600" />
                  <div>
                    <h3 className="font-semibold text-gray-800">{store.name || store.store_name}</h3>
                    <p className="text-sm text-gray-600">{store.address || store.store_address}</p>
                  </div>
                </div>
              </div>
            ))}
            {restaurants.map((restaurant) => (
              <div
                key={restaurant._id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer"
                onClick={() => navigate(`/partners/restaurants/${restaurant._id}/items`)}
              >
                <div className="flex items-center gap-4">
                  <UtensilsCrossed className="w-6 h-6 text-green-600" />
                  <div>
                    <h3 className="font-semibold text-gray-800">{restaurant.name || restaurant.store_name}</h3>
                    <p className="text-sm text-gray-600">{restaurant.address || restaurant.store_address}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
