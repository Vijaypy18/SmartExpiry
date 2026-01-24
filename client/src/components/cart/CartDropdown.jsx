import { useEffect, useRef } from 'react';
import { useCart } from '../../context/CartContext';
import { ChevronRight } from 'lucide-react';

export const CartDropdown = ({ isOpen, onClose, onSelectCart, storeName = {} }) => {
  const { getAllCarts, loading } = useCart();
  const dropdownRef = useRef(null);
  const carts = getAllCarts();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={dropdownRef}
      className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl z-50 border border-gray-200"
    >
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-bold text-gray-800">Your Carts</h3>
      </div>

      {loading ? (
        <div className="p-4 text-center text-gray-500">Loading carts...</div>
      ) : carts.length === 0 ? (
        <div className="p-4 text-center text-gray-500">No items in cart</div>
      ) : (
        <div className="max-h-96 overflow-y-auto">
          {carts.map((cart) => (
            <button
              key={cart.store_id}
              onClick={() => {
                onSelectCart(cart.store_id);
                onClose();
              }}
              className="w-full px-4 py-3 flex justify-between items-center hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition"
            >
              <div className="text-left">
                <p className="font-semibold text-gray-800">
                  {storeName[cart.store_id] || `Store ${cart.store_id.slice(0, 8)}`}
                </p>
                <p className="text-sm text-gray-600">
                  {cart.item_count} item{cart.item_count !== 1 ? 's' : ''} • ₹{cart.total_price.toFixed(2)}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </button>
          ))}
        </div>
      )}

      {carts.length > 0 && (
        <div className="p-4 bg-gray-50 border-t border-gray-200">
          <button
            onClick={() => {
              onSelectCart(null); // Navigate to full cart view
              onClose();
            }}
            className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700 transition"
          >
            View All Carts
          </button>
        </div>
      )}
    </div>
  );
};
