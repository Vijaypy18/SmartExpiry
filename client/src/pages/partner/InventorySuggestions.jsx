import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getDiscountSuggestions, confirmSale, createPartnerItem } from '../../services/api';

function SuggestionCard({ suggestion, onPublish }) {
  const [editing, setEditing] = useState(false);
  const [finalDiscount, setFinalDiscount] = useState(suggestion.ml_suggested_discount);
  const [finalQty, setFinalQty] = useState(suggestion.ml_suggested_qty);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);

  const getRiskColor = (riskScore) => {
    if (riskScore >= 0.7) return 'bg-red-100 border-red-400 text-red-800';
    if (riskScore >= 0.4) return 'bg-yellow-100 border-yellow-400 text-yellow-800';
    return 'bg-green-100 border-green-400 text-green-800';
  };

  const getRiskLabel = (riskScore) => {
    if (riskScore >= 0.7) return 'Critical';
    if (riskScore >= 0.4) return 'Warning';
    return 'Safe';
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      // Step 1: Create item in MongoDB first
      const itemData = {
        name: suggestion.product_name,
        description: `Discounted item from ML suggestion - ${suggestion.reasoning || 'At-risk inventory'}`,
        selling_price: Math.round(suggestion.base_price * (1 - finalDiscount / 100), 2),
        base_price: suggestion.base_price,
        quantity: finalQty,
        unit: suggestion.unit || 'piece',
        stock_quantity: finalQty,
        expiry_date: suggestion.expiry_date,
      };

      const itemResponse = await createPartnerItem(suggestion.store_id, itemData);
      const mongo_item_id = itemResponse.data?.item_id;

      if (!mongo_item_id) {
        throw new Error('Failed to create item in database');
      }

      // Step 2: Then confirm the sale with the mongo_item_id
      await onPublish({
        batch_id: suggestion.batch_id,
        store_id: suggestion.store_id,
        mongo_item_id: mongo_item_id,
        final_discount: finalDiscount,
        final_qty: finalQty,
        ml_suggested_discount: suggestion.ml_suggested_discount,
        ml_suggested_qty: suggestion.ml_suggested_qty
      });
      setPublished(true);
    } catch (err) {
      console.error('Failed to publish:', err);
      throw err;
    } finally {
      setPublishing(false);
    }
  };

  if (published) {
    return (
      <div className="bg-green-50 border-2 border-green-400 rounded-lg p-4">
        <div className="flex items-center gap-2 text-green-800">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          <span className="font-medium">Sale Published!</span>
        </div>
        <p className="text-sm text-gray-600 mt-1">
          {finalDiscount}% discount on {finalQty} units
        </p>
      </div>
    );
  }

  return (
    <div className={`border-2 rounded-lg p-4 ${getRiskColor(suggestion.risk_score)}`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="font-semibold text-lg">{suggestion.product_name}</h3>
          <p className="text-sm opacity-75">{suggestion.category}</p>
        </div>
        <div className="text-right">
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
            suggestion.risk_score >= 0.7 ? 'bg-red-600 text-white' :
            suggestion.risk_score >= 0.4 ? 'bg-yellow-600 text-white' :
            'bg-green-600 text-white'
          }`}>
            {getRiskLabel(suggestion.risk_score)} • {(suggestion.risk_score * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-2 gap-3 text-sm mb-4">
        <div>
          <p className="text-gray-600">Quantity Remaining</p>
          <p className="font-medium">{suggestion.qty_remaining} units</p>
        </div>
        <div>
          <p className="text-gray-600">Days to Expiry</p>
          <p className="font-medium">{suggestion.days_to_expiry} days</p>
        </div>
        <div>
          <p className="text-gray-600">Expiry Date</p>
          <p className="font-medium">{suggestion.expiry_date}</p>
        </div>
        <div>
          {/* <p className="text-gray-600">Expected Revenue</p>
          <p className="font-medium">₹{suggestion.expected_revenue?.toFixed(2) || '0.00'}</p> */}
        </div>
      </div>

      {/* ML Recommendation */}
      <div className="bg-white bg-opacity-50 rounded p-3 mb-4">
        <p className="text-sm font-medium mb-2">ML Recommendation:</p>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-gray-600">Discount:</span>
            <span className="ml-2 font-medium">{suggestion.ml_suggested_discount}%</span>
          </div>
          <div>
            <span className="text-gray-600">Quantity:</span>
            <span className="ml-2 font-medium">{suggestion.ml_suggested_qty} units</span>
          </div>
        </div>
        <p className="text-xs mt-2 opacity-75">{suggestion.reasoning}</p>
      </div>

      {/* Edit Fields */}
      {editing ? (
        <div className="space-y-3 mb-4">
          <div>
            <label className="text-sm text-gray-700">Custom Discount (%)</label>
            <input
              type="number"
              value={finalDiscount}
              onChange={(e) => setFinalDiscount(parseFloat(e.target.value) || 0)}
              min="0"
              max="100"
              className="w-full mt-1 px-2 py-1 border rounded"
            />
          </div>
          <div>
            <label className="text-sm text-gray-700">Custom Quantity</label>
            <input
              type="number"
              value={finalQty}
              onChange={(e) => setFinalQty(parseInt(e.target.value) || 0)}
              min="1"
              max={suggestion.qty_remaining}
              className="w-full mt-1 px-2 py-1 border rounded"
            />
          </div>
        </div>
      ) : null}

      {/* Actions */}
      <div className="flex gap-2">
        {editing ? (
          <>
            <button
              onClick={handlePublish}
              disabled={publishing}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded text-sm font-medium transition-colors disabled:opacity-50"
            >
              {publishing ? 'Publishing...' : 'Confirm Sale'}
            </button>
            <button
              onClick={() => {
                setFinalDiscount(suggestion.ml_suggested_discount);
                setFinalQty(suggestion.ml_suggested_qty);
                setEditing(false);
              }}
              className="px-3 py-2 border border-gray-400 rounded text-sm transition-colors hover:bg-gray-100"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setEditing(true)}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded text-sm font-medium transition-colors"
            >
              Edit & Publish
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function InventorySuggestions() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchSuggestions();
  }, [storeId]);

  const fetchSuggestions = async () => {
    try {
      const response = await getDiscountSuggestions(storeId);
      setSuggestions(response.data);
    } catch (err) {
      if (err.response?.status === 503) {
        setError('ML model not trained yet. Please upload inventory data first.');
      } else {
        setError(err.response?.data?.error || err.message || 'Failed to load suggestions.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async (saleData) => {
    const response = await confirmSale(saleData);
    // Refresh suggestions after publish
    fetchSuggestions();
    return response;
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <p className="text-gray-600">Loading ML suggestions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="text-center py-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-yellow-500 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">ML Not Available</h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => navigate(`/partners/stores/${storeId}/inventory/upload`)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                Upload Inventory
              </button>
              <button
                onClick={() => navigate(`/partners/stores/${storeId}/inventory/daily-sales`)}
                className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
              >
                Enter Daily Sales
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const criticalCount = suggestions.filter(s => s.risk_score >= 0.7).length;
  const warningCount = suggestions.filter(s => s.risk_score >= 0.4 && s.risk_score < 0.7).length;

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">ML Discount Suggestions</h1>
            <p className="text-gray-600 mt-1">Products at risk of expiry that could benefit from discounts</p>
          </div>
          <button
            onClick={fetchSuggestions}
            className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
          >
            Refresh
          </button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
            <p className="text-3xl font-bold text-red-600">{criticalCount}</p>
            <p className="text-sm text-gray-600">Critical Risk</p>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
            <p className="text-3xl font-bold text-yellow-600">{warningCount}</p>
            <p className="text-sm text-gray-600">Warning</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <p className="text-3xl font-bold text-green-600">{suggestions.length - criticalCount - warningCount}</p>
            <p className="text-sm text-gray-600">Low Risk</p>
          </div>
        </div>

        {/* Suggestions Grid */}
        {suggestions.length === 0 ? (
          <div className="text-center py-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-green-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-gray-600">No at-risk products found. Your inventory is looking good!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions.map((suggestion, idx) => (
              <SuggestionCard
                key={suggestion.batch_id || idx}
                suggestion={suggestion}
                onPublish={handlePublish}
              />
            ))}
          </div>
        )}

        {/* Navigation Links */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <div className="flex justify-between">
            <button
              onClick={() => navigate(`/partners/stores/${storeId}/inventory/daily-sales`)}
              className="text-blue-600 hover:text-blue-700 text-sm"
            >
              ← Enter Daily Sales
            </button>
            <button
              onClick={() => navigate(`/partners/stores/${storeId}/inventory/upload`)}
              className="text-blue-600 hover:text-blue-700 text-sm"
            >
              Upload Inventory →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}