import { User, LogOut, Settings, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PartnerProfileDropdown({ partner, isOpen, onClose, onLogout }) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  return (
    <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl z-50 border border-gray-200">
      <div className="py-2">
        <div className="px-4 py-3 border-b border-gray-200">
          <p className="text-sm font-semibold text-gray-800">{partner?.business_name || 'Partner'}</p>
          <p className="text-xs text-gray-500">{partner?.business_email}</p>
        </div>
        
        <button
          onClick={() => {
            navigate('/partners/profile');
            onClose();
          }}
          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition"
        >
          <User className="w-4 h-4" />
          Profile
        </button>

        <button
          onClick={() => {
            navigate('/partners');
            onClose();
          }}
          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition"
        >
          <Building2 className="w-4 h-4" />
          Dashboard
        </button>

        <button
          onClick={() => {
            navigate('/partners/stores');
            onClose();
          }}
          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition"
        >
          <Settings className="w-4 h-4" />
          Manage Stores
        </button>

        <div className="border-t border-gray-200 mt-2 pt-2">
          <button
            onClick={() => {
              onLogout();
              onClose();
            }}
            className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
