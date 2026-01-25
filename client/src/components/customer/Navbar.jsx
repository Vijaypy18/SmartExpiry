import { UtensilsCrossed, Home } from 'lucide-react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { logout } from '../../services/api.js';
import { CartIcon } from '../cart/CartIcon.jsx';
import { CartDropdown } from '../cart/CartDropdown.jsx';
import { useState } from 'react';

export default function Navbar ({ onLoginClick, onCartClick, onViewAllCarts, onHomeClick, storeName = {} }) {
  const { user, setUser } = useAuth();
  const [isCartOpen, setIsCartOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setUser(null);
  };

  const handleSelectCart = (storeId) => {
    if (storeId === null) {
      onViewAllCarts?.(); // View all carts
    } else {
      onCartClick?.(storeId); // View specific cart
    }
  };
  
  return (
    <nav className="bg-green-600 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-6">
            <button 
              onClick={onHomeClick}
              className="flex items-center gap-2 hover:bg-green-700 px-3 py-2 rounded-lg transition"
              title="Go to Home"
            >
              <Home className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="w-8 h-8" />
              <span className="text-2xl font-bold">SaveBite</span>
            </div>
          </div>
          <div className="flex items-center gap-4 relative">
            {user && (
              <div className="relative">
                <CartIcon 
                  onClick={() => setIsCartOpen(!isCartOpen)}
                  onLoginClick={onLoginClick}
                />
                <CartDropdown 
                  isOpen={isCartOpen}
                  onClose={() => setIsCartOpen(false)}
                  onSelectCart={handleSelectCart}
                  storeName={storeName}
                />
              </div>
            )}
            
            {!user ? (
              <button
                onClick={onLoginClick}
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </button>
            ) : (
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 text-red-100 hover:text-red-200 px-3 py-2"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}