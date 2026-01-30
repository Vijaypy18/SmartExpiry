import { UtensilsCrossed, Home } from 'lucide-react';
import { LogIn, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { logout } from '../../services/api.js';
import { CartIcon } from '../cart/CartIcon.jsx';
import { CartDropdown } from '../cart/CartDropdown.jsx';
import ProfileDropdown from './ProfileDropdown.jsx';
import UpdateProfileModal from './UpdateProfileModal.jsx';
import { useState } from 'react';

export default function Navbar ({ storeName = {} }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setUser(null);
    navigate('/home');
  };

  const handleSelectCart = (storeId) => {
    if (storeId === null) {
      navigate('/cart'); // View all carts
    } else {
      navigate(`/cart/${storeId}`); // View specific cart
    }
    setIsCartOpen(false);
  };
  
  return (
    <nav className="bg-green-600 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-6">
            <Link 
              to="/home"
              className="flex items-center gap-2 hover:bg-green-700 px-3 py-2 rounded-lg transition"
              title="Go to Home"
            >
              <Home className="w-6 h-6" />
            </Link>
            <Link to="/home" className="flex items-center gap-2">
              <UtensilsCrossed className="w-8 h-8" />
              <span className="text-2xl font-bold">SaveBite</span>
            </Link>
          </div>
          <div className="flex items-center gap-4 relative">
            {user && (
              <div className="relative">
                <CartIcon 
                  onClick={() => setIsCartOpen(!isCartOpen)}
                  onLoginClick={() => navigate('/login')}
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
              <Link
                to="/login"
                className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </Link>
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