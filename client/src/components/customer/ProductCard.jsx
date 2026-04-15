import { Plus, Minus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useState, useEffect } from 'react';

export const ProductCard = ({ product, storeId, cartItems, onLoginClick, onAddSuccess }) => {
  const { user } = useAuth();
  const { addToCart, updateQuantity, removeItem } = useCart();
  const [localQuantity, setLocalQuantity] = useState(0);
  const [loadingState, setLoadingState] = useState(false);
  const [cartLoading, setCartLoading] = useState(true); // New: Cart data loading state
  const [itemError, setItemError] = useState(null);

  // compute expiry info for display
  const daysUntilExpiry = product.expiry_date
    ? Math.ceil((new Date(product.expiry_date) - new Date()) / (1000 * 60 * 60 * 24))
    : null;
  const expiryText = daysUntilExpiry !== null
    ? (daysUntilExpiry <= 0 ? 'Expired' : `Expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}`)
    : '';
  const expiryClass = daysUntilExpiry !== null && daysUntilExpiry <= 3
    ? 'text-red-600 font-semibold'
    : '';

  // Initialize cart quantity from cartItems prop
  useEffect(() => {
    if (cartItems && Array.isArray(cartItems)) {
      const cartItem = cartItems.find(item => item.item_id === product._id);
      if (cartItem) {
        setLocalQuantity(cartItem.quantity);
      } else {
        setLocalQuantity(0);
      }
    } else {
      setLocalQuantity(0);
    }
    setCartLoading(false); // Cart data loaded
  }, [cartItems, product._id]);

  const handleAddToCart = async () => {
    if (!user) {
      onLoginClick?.();
      return;
    }

    setLoadingState(true);
    setItemError(null);
    
    const success = await addToCart(storeId, product._id, 1);
    if (success) {
      setLocalQuantity(1);
      onAddSuccess?.();
    } else {
      setItemError('Failed to add item to cart');
    }
    setLoadingState(false);
  };

  const handleIncreaseQuantity = async () => {
    if (!user) return;

    setLoadingState(true);
    setItemError(null);

    if (localQuantity === 0) {
      const success = await addToCart(storeId, product._id, 1);
      if (success) setLocalQuantity(1);
    } else {
      const success = await updateQuantity(storeId, product._id, localQuantity + 1);
      if (success) setLocalQuantity(prev => prev + 1);
    }
    setLoadingState(false);
  };

  const handleDecreaseQuantity = async () => {
    if (!user) return;

    setLoadingState(true);
    setItemError(null);

    if (localQuantity <= 1) {
      const success = await removeItem(storeId, product._id);
      if (success) setLocalQuantity(0);
    } else {
      const success = await updateQuantity(storeId, product._id, localQuantity - 1);
      if (success) setLocalQuantity(prev => prev - 1);
    }
    setLoadingState(false);
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4 hover:shadow-lg transition">
      {itemError && (
        <div className="mb-3 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded">
          {itemError}
        </div>
      )}
      <div className="flex gap-4">
        <div className="w-20 h-20 bg-gradient-to-br from-orange-200 to-orange-300 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
          {(product?.media?.[0] || product?.image) ? (
            <img
              src={product.media?.[0] || product.image}
              alt={product?.name || 'Item'}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-4xl">🍕</span>
          )}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-gray-800 mb-1">{product.name}</h4>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl font-bold text-green-600">₹{product.selling_price}</span>
            <span className="text-sm text-gray-400 line-through">₹{product.base_price}</span>
            {product.base_price && product.selling_price && (
              <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded-full font-semibold">
                {Math.round(((product.base_price - product.selling_price) / product.base_price) * 100)}% OFF
              </span>
            )}
          </div>
          <div className="text-xs text-gray-600 mb-3">
            <div className="flex flex-col gap-1">
              <span>
                Stock: {product.stock_quantity} left
                {product.stock_quantity <= 5 && (
                  <span className="ml-2 text-red-600 font-semibold">Hurry!</span>
                )}
              </span>
              {daysUntilExpiry !== null && (
                <span className={expiryClass}>
                  {expiryText}
                </span>
              )}
            </div>
          </div>
          
          {/* Cart Loading Skeleton */}
          {cartLoading ? (
            <div className="space-y-2">
              <div className="h-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 rounded-lg animate-pulse"></div>
              <div className="text-xs text-center text-gray-400 flex items-center justify-center gap-1">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                Loading cart...
              </div>
            </div>
          ) : localQuantity === 0 ? (
            <button
              onClick={handleAddToCart}
              disabled={loadingState || product.stock_quantity === 0}
              className="px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
            >
              {product.stock_quantity === 0 ? 'Out of Stock' : 'Add to Cart'}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleDecreaseQuantity}
                disabled={loadingState}
                className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-lg font-bold px-4 py-2 bg-gray-100 rounded w-16 text-center">
                {localQuantity}
              </span>
              <button
                onClick={handleIncreaseQuantity}
                disabled={
                  loadingState || 
                  localQuantity >= product.stock_quantity
                }
                className={`p-2 rounded-lg transition ${
                  localQuantity >= product.stock_quantity
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-green-600 text-white hover:bg-green-700 disabled:bg-gray-300'
                }`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};