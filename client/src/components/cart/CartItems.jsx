import { Plus, Minus, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useState } from 'react';

export const CartItems = ({ cart, storeId, storeName }) => {
  const { updateQuantity, removeItem, loading, error } = useCart();
  const [loadingItemId, setLoadingItemId] = useState(null);
  const [deleteError, setDeleteError] = useState(null);

  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-8 text-center">
        <p className="text-gray-500 text-lg">No items in cart for {storeName}</p>
      </div>
    );
  }

  const handleQuantityChange = async (storeId, itemId, newQuantity) => {
    setLoadingItemId(itemId);
    setDeleteError(null);
    const success = await updateQuantity(storeId, itemId, newQuantity);
    if (!success) {
      setDeleteError('Failed to update quantity');
    }
    setLoadingItemId(null);
  };

  const handleRemoveItem = async (itemId) => {
    setLoadingItemId(itemId);
    setDeleteError(null);
    const success = await removeItem(storeId, itemId);
    if (!success) {
      setDeleteError('Failed to remove item');
    }
    setLoadingItemId(null);
  };

  return (
    <div className="space-y-4">
      {deleteError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {deleteError}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {cart.items.map((item) => {
        const isLoading = loadingItemId === item.item_id;
        // compute days until expiry only if we have a date
        const daysUntilExpiry = item.expiry_date
          ? (item.days_until_expiry ?? Math.ceil((new Date(item.expiry_date) - new Date()) / (1000 * 60 * 60 * 24)))
          : null;
        console.log(item);
        // derive display text and warning class
        const expiryText = daysUntilExpiry !== null
          ? (daysUntilExpiry <= 0 ? 'Expired' : `Expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}`)
          : '';
        const expiryClass = daysUntilExpiry !== null && daysUntilExpiry <= 3
          ? 'text-red-600 font-semibold'
          : '';

        return (
          <div key={item.item_id} className="bg-white rounded-lg shadow-md p-4 hover:shadow-lg transition">
            <div className="flex gap-4">
              {/* Item Image Placeholder */}
              <div className="w-24 h-24 bg-gradient-to-br from-orange-200 to-orange-300 rounded-lg flex items-center justify-center text-3xl flex-shrink-0">
                {item.item_name[0]}
              </div>

              {/* Item Details */}
              <div className="flex-1">
                <h4 className="font-bold text-gray-800 mb-1">{item.item_name}</h4>
                
                {/* Price Info */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg font-bold text-green-600">₹{item.unit_price}</span>
                  <span className="text-xs text-gray-500">per {item.unit}</span>
                </div>

                {/* Stock Info */}
                {daysUntilExpiry !== null && (
                  <div className="text-xs text-gray-600 mb-3">
                    <span className={expiryClass}>
                      {expiryText}
                    </span>
                    <span className="text-gray-400 ml-2">Max stock: {item.max_stock_at_addition}</span>
                  </div>
                )}
                {daysUntilExpiry === null && (
                  <div className="text-xs text-gray-600 mb-3">
                    <span className="text-gray-400">No expiry data</span>
                  </div>
                )}

                {/* Quantity Control */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleQuantityChange(storeId, item.item_id, item.quantity - 1)}
                    disabled={isLoading || loading || item.quantity <= 1}
                    className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  
                  <span className="text-lg font-bold w-8 text-center">{item.quantity}</span>
                  
                  <button
                    onClick={() => handleQuantityChange(storeId, item.item_id, item.quantity + 1)}
                    disabled={isLoading || loading || item.quantity >= item.max_stock_at_addition}
                    className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleRemoveItem(item.item_id)}
                    disabled={isLoading || loading}
                    className="ml-auto p-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50 transition"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Total Price */}
              <div className="text-right flex flex-col justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-2xl font-bold text-gray-800">₹{item.total_price.toFixed(2)}</p>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
