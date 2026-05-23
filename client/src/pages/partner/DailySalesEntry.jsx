import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { recordDailySales, getInventoryBatches } from '../../services/api';

export default function DailySalesEntry() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);
  
  const [formData, setFormData] = useState({
    product_id: '',
    sale_date: new Date().toISOString().split('T')[0],
    units_sold: '',
    avg_price: '',
    avg_discount_pct: ''
  });

  useEffect(() => {
    fetchBatches();
  }, [storeId]);

  const fetchBatches = async () => {
    try {
      const response = await getInventoryBatches(storeId);
      setBatches(response.data.batches || response.data || []);
    } catch (err) {
      console.error('Failed to fetch batches:', err);
      // Continue even if batches fail to load
      setBatches([]);
    } finally {
      setLoading(false);
    }
  };

  // Get unique products from batches
  const products = [];
  const seen = new Set();
  batches.forEach(batch => {
    if (batch.product_id && !seen.has(batch.product_id)) {
      seen.add(batch.product_id);
      products.push({
        product_id: batch.product_id,
        product_name: batch.product_name,
        category: batch.category
      });
    }
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.product_id) {
      setError('Please select a product.');
      return;
    }
    
    if (!formData.units_sold || parseInt(formData.units_sold) < 0) {
      setError('Please enter valid units sold.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const payload = {
        store_id: storeId,
        product_id: formData.product_id,
        sale_date: formData.sale_date,
        units_sold: parseInt(formData.units_sold),
        avg_price: formData.avg_price ? parseFloat(formData.avg_price) : null,
        avg_discount_pct: formData.avg_discount_pct ? parseFloat(formData.avg_discount_pct) : null
      };

      const response = await recordDailySales(payload);
      setSuccess(response.data);
      
      // Reset form for next entry
      setFormData(prev => ({
        ...prev,
        units_sold: '',
        avg_price: '',
        avg_discount_pct: ''
      }));
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to record sales. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <p className="text-gray-600">Loading products...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Record Daily Sales</h1>
          <p className="text-gray-600 mt-1">Enter the sales data for each product</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sale Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sale Date *
            </label>
            <input
              type="date"
              name="sale_date"
              value={formData.sale_date}
              onChange={handleChange}
              max={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>

          {/* Product Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Product *
            </label>
            <select
              name="product_id"
              value={formData.product_id}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            >
              <option value="">Select a product</option>
              {products.map(product => (
                <option key={product.product_id} value={product.product_id}>
                  {product.product_name} ({product.category})
                </option>
              ))}
            </select>
            {products.length === 0 && (
              <p className="text-sm text-yellow-600 mt-1">
                No products found. Please upload inventory first.
              </p>
            )}
          </div>

          {/* Units Sold */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Units Sold *
            </label>
            <input
              type="number"
              name="units_sold"
              value={formData.units_sold}
              onChange={handleChange}
              min="0"
              placeholder="Enter number of units sold"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>

          {/* Average Price (Optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Average Price (₹) <span className="text-gray-400">(optional)</span>
            </label>
            <input
              type="number"
              name="avg_price"
              value={formData.avg_price}
              onChange={handleChange}
              min="0"
              step="0.01"
              placeholder="e.g., 12.50"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Average Discount (Optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Average Discount (%) <span className="text-gray-400">(optional)</span>
            </label>
            <input
              type="number"
              name="avg_discount_pct"
              value={formData.avg_discount_pct}
              onChange={handleChange}
              min="0"
              max="100"
              step="0.01"
              placeholder="e.g., 10.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-4">
            <button
              type="submit"
              disabled={submitting || !formData.product_id}
              className={`w-full py-3 rounded-lg font-medium transition-colors ${
                submitting || !formData.product_id
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Recording...
                </span>
              ) : (
                'Record Sales'
              )}
            </button>
          </div>
        </form>

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600">{error}</p>
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center gap-2 text-green-800">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <p className="font-medium">Sales recorded successfully!</p>
            </div>
            <p className="text-sm text-gray-600 mt-2">
              {success.units_sold} units recorded for {success.sale_date}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => navigate(`/partners/stores/${storeId}/inventory/suggestions`)}
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View ML Suggestions →
              </button>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <div className="flex justify-between">
            <button
              onClick={() => navigate(`/partners/stores/${storeId}/inventory/upload`)}
              className="text-blue-600 hover:text-blue-700 text-sm"
            >
              ← Upload Inventory
            </button>
            <button
              onClick={() => navigate(`/partners/stores/${storeId}/inventory/suggestions`)}
              className="text-blue-600 hover:text-blue-700 text-sm"
            >
              View ML Suggestions →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}