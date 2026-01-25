import { UtensilsCrossed, Home } from 'lucide-react';
import { LogIn, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { logout } from '../../services/api.js';
import { CartIcon } from '../cart/CartIcon.jsx';
import { CartDropdown } from '../cart/CartDropdown.jsx';
import ProfileDropdown from './ProfileDropdown.jsx';
import UpdateProfileModal from './UpdateProfileModal.jsx';
import { useState } from 'react';

export default function Navbar ({ onLoginClick, onCartClick, onViewAllCarts, onHomeClick, storeName = {} }) {
  const { user, setUser } = useAuth();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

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
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="bg-green-700 text-white p-2 rounded-full hover:bg-green-800 transition"
                  title="Profile"
                >
                  <User className="w-5 h-5" />
                </button>
                <ProfileDropdown 
                  user={user}
                  isOpen={isProfileOpen}
                  onClose={() => setIsProfileOpen(false)}
                  onLogout={handleLogout}
                  onUpdateClick={() => {
                    setIsUpdateModalOpen(true);
                    setIsProfileOpen(false);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Update Profile Modal - rendered at navbar level to persist state */}
      {isUpdateModalOpen && (
        <UpdateProfileModal
          user={user}
          onClose={() => setIsUpdateModalOpen(false)}
        />
      )}
    </nav>
  );
}