import { ShoppingCart } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export const CartIcon = ({ onClick, onLoginClick }) => {
  const { user } = useAuth();
  const { getCartCount } = useCart();
  const cartCount = user ? getCartCount() : 0;

  return (
    <button
      onClick={user ? onClick : onLoginClick}
      className="relative p-2 text-white hover:bg-green-700 rounded-lg transition"
      title={user ? 'View cart' : 'Login to view cart'}
    >
      <ShoppingCart className="w-6 h-6" />
      {cartCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
          {cartCount > 9 ? '9+' : cartCount}
        </span>
      )}
    </button>
  );
};
