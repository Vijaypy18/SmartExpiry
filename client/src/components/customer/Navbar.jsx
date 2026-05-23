import { UtensilsCrossed, Home } from 'lucide-react';
import { LogIn, User, Building2 } from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { logout, getPartnerProfile } from '../../services/api.js';
import { CartIcon } from '../cart/CartIcon.jsx';
import { CartDropdown } from '../cart/CartDropdown.jsx';
import ProfileDropdown from './ProfileDropdown.jsx';
import PartnerProfileDropdown from '../partners/PartnerProfileDropdown.jsx';
import UpdateProfileModal from './UpdateProfileModal.jsx';
import { useState, useEffect } from 'react';

export default function Navbar ({ storeName = {} }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [partner, setPartner] = useState(null);
  const [isPartner, setIsPartner] = useState(false);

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

  // Check if user is a partner
  useEffect(() => {
    const checkPartner = async () => {
      if (user) {
        // Check user role first
        if (user.role === 'partner' || user.role === 'partner_pending') {
          try {
            const response = await getPartnerProfile();
            if (response?.success && response?.data) {
              setPartner(response.data);
              setIsPartner(true);
            } else {
              setIsPartner(false);
            }
          } catch (error) {
            setIsPartner(false);
          }
        } else {
          setIsPartner(false);
        }
      } else {
        setPartner(null);
        setIsPartner(false);
      }
    };

    checkPartner();
  }, [user]);
  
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
              <span className="text-2xl font-bold">SmartExpiry</span>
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
            ) : user.role === 'admin' ? (
              <div className="flex items-center gap-3">
                <Link
                  to="/admin/dashboard"
                  className="bg-white text-green-600 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100"
                >
                  Admin Panel
                </Link>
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
              </div>
            ) : isPartner && location.pathname.startsWith('/partners') ? (
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="bg-green-700 text-white p-2 rounded-full hover:bg-green-800 transition"
                  title="Partner Profile"
                >
                  <Building2 className="w-5 h-5" />
                </button>
                <PartnerProfileDropdown 
                  partner={partner}
                  isOpen={isProfileOpen}
                  onClose={() => setIsProfileOpen(false)}
                  onLogout={handleLogout}
                />
              </div>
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