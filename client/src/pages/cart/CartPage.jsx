import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { CartItems } from '../../components/cart/CartItems';

export const CartPage = ({ storeId: propStoreId, storeName: propStoreName, onBack }) => {
  const { storeId: paramStoreId } = useParams();
  const navigate = useNavigate();
  const { getCart, getAllCarts, loading } = useCart();
  
  // Use route param if available, otherwise use prop
  const storeId = paramStoreId || propStoreId;
  const [selectedStore, setSelectedStore] = useState(storeId);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [deliveryDetails, setDeliveryDetails] = useState({
    address: '',
    notes: ''
  });

  // Sync selectedStore when route param changes
  useEffect(() => {
    if (paramStoreId) {
      setSelectedStore(paramStoreId);
    } else if (propStoreId) {
      setSelectedStore(propStoreId);
    } else {
      setSelectedStore(null);
    }
  }, [paramStoreId, propStoreId]);

  // If no specific store selected, show all carts
  const cartsToDisplay = selectedStore ? [{ store_id: selectedStore, ...getCart(selectedStore) }] : getAllCarts();
  const currentCart = getCart(selectedStore) || (cartsToDisplay[0] ? getCart(cartsToDisplay[0].store_id) : null);
  const currentStoreName = propStoreName || 'Your Store';

  // Calculate totals
  const calculateTotals = () => {
    if (!currentCart || !currentCart.items) return { totalItems: 0, totalPrice: 0 };
    
    return {
      totalItems: currentCart.items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: currentCart.items.reduce((sum, item) => sum + item.total_price, 0)
    };
  };

  const { totalItems, totalPrice } = calculateTotals();

  const handleCheckout = () => {
    // TODO: Implement checkout logic
    console.log('Proceeding to checkout with details:', deliveryDetails);
    alert('Checkout will be implemented in next phase');
    setShowCheckoutModal(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-lg">Loading cart...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-md p-4 mb-6">
        <div className="max-w-7xl mx-auto flex items-center gap-4">
          <button
            onClick={() => onBack ? onBack() : navigate('/home')}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Shopping Cart</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pb-8">
        {/* Store Selector for Multiple Carts */}
        {cartsToDisplay.length > 1 && !storeId && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Select Store</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {cartsToDisplay.map((cart) => (
                <button
                  key={cart.store_id}
                  onClick={() => {
                    setSelectedStore(cart.store_id);
                    navigate(`/cart/${cart.store_id}`);
                  }}
                  className={`p-4 rounded-lg border-2 transition font-semibold ${
                    selectedStore === cart.store_id
                      ? 'border-green-600 bg-green-50 text-green-600'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-green-300'
                  }`}
                >
                  <div className="text-sm">{cart.store_id.slice(0, 8)}...</div>
                  <div className="text-xs text-gray-600 mt-1">{cart.item_count} items</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cart Items */}
          <div className="lg:col-span-2">
            <CartItems 
              cart={currentCart} 
              storeId={selectedStore} 
              storeName={currentStoreName}
            />
          </div>

          {/* Order Summary */}
          {currentCart && currentCart.items && currentCart.items.length > 0 && (
            <div className="lg:col-span-1">
              <div className="bg-white rounded-lg shadow-md p-6 sticky top-4">
                <h2 className="text-xl font-bold text-gray-800 mb-4">Order Summary</h2>

                {/* Breakdown */}
                <div className="space-y-3 mb-4 pb-4 border-b border-gray-200">
                  <div className="flex justify-between text-gray-700">
                    <span>Items ({totalItems})</span>
                    <span>₹{totalPrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-gray-700">
                    <span>Delivery</span>
                    <span className="text-green-600 font-semibold">Free</span>
                  </div>
                </div>

                {/* Total */}
                <div className="flex justify-between items-center mb-6">
                  <span className="text-lg font-bold text-gray-800">Total</span>
                  <span className="text-2xl font-bold text-green-600">₹{totalPrice.toFixed(2)}</span>
                </div>

                {/* Checkout Button */}
                <button
                  onClick={() => setShowCheckoutModal(true)}
                  className="w-full bg-green-600 text-white py-3 rounded-lg font-bold hover:bg-green-700 transition"
                >
                  Proceed to Checkout
                </button>

                {/* Savings Info */}
                <div className="mt-4 p-3 bg-green-50 rounded-lg">
                  <p className="text-sm text-green-700">
                    <span className="font-bold">🎉 You're saving food & money!</span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Checkout Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">Delivery Details</h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckout();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Delivery Address
                </label>
                <textarea
                  value={deliveryDetails.address}
                  onChange={(e) =>
                    setDeliveryDetails({ ...deliveryDetails, address: e.target.value })
                  }
                  required
                  rows="3"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600"
                  placeholder="Enter your delivery address"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Special Instructions (Optional)
                </label>
                <textarea
                  value={deliveryDetails.notes}
                  onChange={(e) =>
                    setDeliveryDetails({ ...deliveryDetails, notes: e.target.value })
                  }
                  rows="2"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600"
                  placeholder="Any special requests?"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition"
                >
                  Place Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
