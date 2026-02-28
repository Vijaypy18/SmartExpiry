import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Plus, Edit2, Trash2, ArrowLeft, Loader2 } from 'lucide-react';
import { getPartnerStores, createPartnerStore } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getPartnerProfile } from '../../services/api.js';

export default function StoresManagement() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [partner, setPartner] = useState(null);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    store_name: '',
    store_address: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      if (authLoading) return;
      if (!user) {
        navigate('/login');
        return;
      }

      try {
        const partnerResponse = await getPartnerProfile();
        if (partnerResponse?.success && partnerResponse?.data) {
          setPartner(partnerResponse.data);
          const storesResponse = await getPartnerStores();
          const storesList = (storesResponse?.stores || []).filter(s => !s.category || s.category !== 'restaurant');
          setStores(storesList);
        } else {
          navigate('/partners');
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        navigate('/partners');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, authLoading, navigate]);

  const handleCreateStore = async (e) => {
    e.preventDefault();
    setErrors({});

    if (!formData.store_name.trim()) {
      setErrors({ store_name: 'Store name is required' });
      return;
    }
    if (!formData.store_address.trim()) {
      setErrors({ store_address: 'Address is required' });
      return;
    }
    if (!partner?.business_email) {
      setErrors({ submit: 'Partner contact info not found. Please complete your profile first.' });
      return;
    }

    setSubmitting(true);
    try {
      const contact = {
        email: partner.business_email,
        phone: partner.business_phone || '',
      };
      const response = await createPartnerStore({
        name: formData.store_name.trim(),
        address: formData.store_address.trim(),
        contact,
        category: 'store'
      });

      if (response.status === 201) {
        setShowCreateForm(false);
        setFormData({ store_name: '', store_address: '' });
        const storesResponse = await getPartnerStores();
        const storesList = (storesResponse?.stores || []).filter(s => !s.category || s.category !== 'restaurant');
        setStores(storesList);
      }
    } catch (error) {
      console.error('Error creating store:', error);
      setErrors({ submit: error.response?.data?.error || error.response?.data?.message || 'Failed to create store' });
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/partners')}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <div>
            <h1 className="text-4xl font-bold text-gray-800">Manage Stores</h1>
            <p className="text-gray-600">Create and manage your store locations</p>
          </div>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition shadow-lg hover:shadow-xl"
        >
          <Plus className="w-5 h-5" />
          Create Store
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Create New Store</h2>
          <form onSubmit={handleCreateStore} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Store Name *
              </label>
              <input
                type="text"
                value={formData.store_name}
                onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 ${
                  errors.store_name ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Enter store name"
              />
              {errors.store_name && (
                <p className="mt-1 text-sm text-red-600">{errors.store_name}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Store Address *
              </label>
              <textarea
                value={formData.store_address}
                onChange={(e) => setFormData({ ...formData, store_address: e.target.value })}
                rows={3}
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 ${
                  errors.store_address ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Enter store address"
              />
              {errors.store_address && (
                <p className="mt-1 text-sm text-red-600">{errors.store_address}</p>
              )}
            </div>
            {errors.submit && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
                {errors.submit}
              </div>
            )}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setFormData({ store_name: '', store_address: '' });
                  setErrors({});
                }}
                className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Store'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Your Stores</h2>
        {stores.length === 0 ? (
          <div className="text-center py-12">
            <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">No stores yet. Create your first store to get started!</p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              Create Store
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stores.map((store) => (
              <div
                key={store._id}
                className="border border-gray-200 rounded-lg p-6 hover:shadow-lg transition cursor-pointer"
                onClick={() => navigate(`/partners/stores/${store._id}/items`)}
              >
                <div className="flex items-start justify-between mb-4">
                  <Store className="w-8 h-8 text-green-600" />
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/partners/stores/${store._id}/items`);
                      }}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // TODO: Implement delete functionality
                      }}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-800 mb-2">
                  {store.store_name || store.name}
                </h3>
                <p className="text-gray-600 text-sm">
                  {store.store_address || store.address || 'No address provided'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
