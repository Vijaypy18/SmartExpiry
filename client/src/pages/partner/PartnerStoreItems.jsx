import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Plus, Package, Loader2, Settings, TrendingUp } from 'lucide-react';
import {
  getPartnerStores,
  getStoreItems,
  createPartnerItem,
  uploadItemMedia,
} from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function PartnerStoreItems() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [store, setStore] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [itemMediaFiles, setItemMediaFiles] = useState([]);
  const itemMediaInputRef = useRef(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    base_price: '',
    selling_price: '',
    quantity: '1',
    unit: 'piece',
    stock_quantity: '1',
    expiry_date: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      if (authLoading) return;
      if (!user) {
        navigate('/login');
        return;
      }

      try {
        const storesResponse = await getPartnerStores();
        const partnerStores = storesResponse?.stores || [];
        const foundStore = partnerStores.find((s) => s._id === storeId);
        if (!foundStore) {
          navigate('/partners/stores');
          return;
        }
        setStore(foundStore);

        const itemsResponse = await getStoreItems(storeId);
        setItems(itemsResponse.data?.items || []);
      } catch (error) {
        console.error('Error fetching data:', error);
        navigate('/partners/stores');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [storeId, user, authLoading, navigate]);

  const handleCreateItem = async (e) => {
    e.preventDefault();
    setErrors({});

    const bp = parseFloat(formData.base_price);
    const sp = parseFloat(formData.selling_price);
    const qty = parseFloat(formData.quantity) || 1;
    const stock = parseInt(formData.stock_quantity, 10) || 1;

    if (!formData.name.trim()) {
      setErrors({ name: 'Item name is required' });
      return;
    }
    if (!formData.base_price || isNaN(bp) || bp <= 0) {
      setErrors({ base_price: 'Valid original price is required' });
      return;
    }
    if (!formData.selling_price || isNaN(sp) || sp <= 0) {
      setErrors({ selling_price: 'Valid discounted price is required' });
      return;
    }
    if (sp > bp) {
      setErrors({ selling_price: 'Discounted price must be less than original price' });
      return;
    }
    if (!formData.expiry_date) {
      setErrors({ expiry_date: 'Expiry date is required' });
      return;
    }
    if (stock < 1) {
      setErrors({ stock_quantity: 'Stock must be at least 1' });
      return;
    }

    setSubmitting(true);
    try {
      const createRes = await createPartnerItem(storeId, {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        base_price: bp,
        selling_price: sp,
        quantity: qty,
        unit: formData.unit || 'piece',
        stock_quantity: stock,
        expiry_date: formData.expiry_date,
      });

      const newItemId = createRes?.data?.item_id;
      if (newItemId && itemMediaFiles.length > 0) {
        await uploadItemMedia(newItemId, itemMediaFiles);
      }

      setShowCreateForm(false);
      setFormData({
        name: '',
        description: '',
        base_price: '',
        selling_price: '',
        quantity: '1',
        unit: 'piece',
        stock_quantity: '1',
        expiry_date: '',
      });
      setItemMediaFiles([]);
      if (itemMediaInputRef.current) itemMediaInputRef.current.value = '';
      const itemsResponse = await getStoreItems(storeId);
      setItems(itemsResponse.data?.items || []);
    } catch (error) {
      console.error('Error creating item:', error);
      setErrors({
        submit:
          error.response?.data?.message ||
          error.response?.data?.error ||
          'Failed to create item',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isRestaurant = location.pathname.includes('/restaurants/');
  const backPath = isRestaurant ? '/partners/restaurants' : '/partners/stores';
  const profilePath = isRestaurant
    ? `/partners/restaurants/${storeId}/profile`
    : `/partners/stores/${storeId}/profile`;

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  if (!store) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(backPath)}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <div>
            <h1 className="text-4xl font-bold text-gray-800">
              {store.name || store.store_name}
            </h1>
            <p className="text-gray-600">Manage items with discounted prices</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate(profilePath)}
            className="flex items-center gap-2 px-5 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
          >
            <Settings className="w-5 h-5" />
            Profile
          </button>
          <button
            onClick={() => navigate(`/partners/stores/${storeId}/inventory/upload`)}
            className="flex items-center gap-2 px-5 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
          >
            <Package className="w-5 h-5" />
            Inventory
          </button>
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition shadow-lg hover:shadow-xl"
          >
            <Plus className="w-5 h-5" />
            Add Item
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Inventory Management</h2>
        </div>
        <p className="text-gray-600 text-sm mb-4">
          Upload inventory, record daily sales, and view ML-powered discount suggestions for this store.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => navigate(`/partners/stores/${storeId}/inventory/upload`)}
            className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
          >
            <Package className="w-8 h-8 text-blue-600" />
            <div>
              <p className="font-medium text-gray-800">Upload Inventory</p>
              <p className="text-sm text-gray-600">Import from Excel</p>
            </div>
          </button>

          <button
            onClick={() => navigate(`/partners/stores/${storeId}/inventory/daily-sales`)}
            className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
          >
            <TrendingUp className="w-8 h-8 text-green-600" />
            <div>
              <p className="font-medium text-gray-800">Daily Sales</p>
              <p className="text-sm text-gray-600">Record sales data</p>
            </div>
          </button>

          <button
            onClick={() => navigate(`/partners/stores/${storeId}/inventory/suggestions`)}
            className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition text-left"
          >
            <TrendingUp className="w-8 h-8 text-purple-600" />
            <div>
              <p className="font-medium text-gray-800">ML Suggestions</p>
              <p className="text-sm text-gray-600">Discount recommendations</p>
            </div>
          </button>
        </div>
      </div>

      {showCreateForm && (
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Add New Item</h2>
          <form onSubmit={handleCreateItem} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Item Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 ${
                    errors.name ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="e.g. Fresh Sandwich"
                />
                {errors.name && (
                  <p className="mt-1 text-sm text-red-600">{errors.name}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Expiry Date *
                </label>
                <input
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) =>
                    setFormData({ ...formData, expiry_date: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 ${
                    errors.expiry_date ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.expiry_date && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.expiry_date}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Item Images (optional)
                </label>
                <input
                  ref={itemMediaInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setItemMediaFiles(files);
                  }}
                  className="w-full text-sm text-gray-500"
                />
                {itemMediaFiles.length > 0 && (
                  <p className="mt-2 text-sm text-gray-600">
                    Selected: {itemMediaFiles.length} image(s)
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={2}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                placeholder="Brief description of the item"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Original Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.base_price}
                  onChange={(e) =>
                    setFormData({ ...formData, base_price: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 ${
                    errors.base_price ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="200"
                />
                {errors.base_price && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.base_price}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Discounted Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.selling_price}
                  onChange={(e) =>
                    setFormData({ ...formData, selling_price: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 ${
                    errors.selling_price ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="120"
                />
                {errors.selling_price && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.selling_price}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quantity
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.quantity}
                  onChange={(e) =>
                    setFormData({ ...formData, quantity: e.target.value })
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Unit
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) =>
                    setFormData({ ...formData, unit: e.target.value })
                  }
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                >
                  <option value="piece">Piece</option>
                  <option value="kg">Kg</option>
                  <option value="g">Gram</option>
                  <option value="pack">Pack</option>
                  <option value="box">Box</option>
                  <option value="dozen">Dozen</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Stock Quantity *
              </label>
              <input
                type="number"
                min="1"
                value={formData.stock_quantity}
                onChange={(e) =>
                  setFormData({ ...formData, stock_quantity: e.target.value })
                }
                className={`w-full max-w-xs px-4 py-3 border rounded-lg focus:ring-2 focus:ring-green-500 ${
                  errors.stock_quantity ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="10"
              />
              {errors.stock_quantity && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.stock_quantity}
                </p>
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
                {submitting ? 'Adding...' : 'Add Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Items</h2>
        {items.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">
              No items yet. Add your first discounted item!
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              Add Item
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Item
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Original
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Discounted
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Stock
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Unit
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">
                    Expiry
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const discount =
                    item.base_price > 0
                      ? Math.round(
                          (1 - item.selling_price / item.base_price) * 100
                        )
                      : 0;
                  return (
                    <tr
                      key={item._id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-3">
                          {item.media?.[0] && (
                            <img
                              src={item.media[0]}
                              alt={item.name}
                              className="w-14 h-14 rounded-lg object-cover border border-gray-200 flex-shrink-0"
                            />
                          )}
                          <div>
                            <p className="font-medium text-gray-800">
                              {item.name}
                            </p>
                            {item.description && (
                              <p className="text-sm text-gray-500 truncate max-w-xs">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-gray-600">
                        ₹{item.base_price}
                      </td>
                      <td className="py-4 px-4">
                        <span className="font-medium text-green-700">
                          ₹{item.selling_price}
                        </span>
                        {discount > 0 && (
                          <span className="ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                            {discount}% off
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4">{item.stock_quantity}</td>
                      <td className="py-4 px-4 text-gray-600">
                        {item.unit || 'piece'}
                      </td>
                      <td className="py-4 px-4 text-gray-600 text-sm">
                        {item.expiry_date
                          ? new Date(item.expiry_date).toLocaleDateString()
                          : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
