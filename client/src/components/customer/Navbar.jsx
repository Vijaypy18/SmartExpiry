import { UtensilsCrossed } from 'lucide-react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { logout } from '../../services/auth.js';

export default function Navbar ({ onLoginClick, cartCount, onCartClick, onPartnerClick }) {
  const { user, setUser } = useAuth();

  const handleLogout = async () => {
    await logout();
    setUser(null);
  };
  
  return (
    <nav className="bg-green-600 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-8 h-8" />
            <span className="text-2xl font-bold">FoodSaver</span>
          </div>
          <div className="flex items-center gap-4">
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
                className="flex items-center gap-2 text-red-600 hover:text-red-700"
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