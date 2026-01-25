import { LogOut, Edit2, User } from 'lucide-react';

export default function ProfileDropdown({ user, isOpen, onClose, onLogout, onUpdateClick }) {
  if (!isOpen) return null;

  return (
    <div className="absolute right-0 top-14 bg-white text-gray-800 rounded-lg shadow-xl z-50 w-80">
      <div className="absolute right-0 top-14 bg-white text-gray-800 rounded-lg shadow-xl z-50 w-80">
        {/* Profile Header */}
        <div className="bg-green-600 text-white p-4 rounded-t-lg flex items-center gap-3">
          <div className="bg-green-500 p-2 rounded-full">
            <User className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg">{user?.name || 'User'}</h3>
            <p className="text-sm text-green-100">{user?.email}</p>
          </div>
        </div>

        {/* Profile Details */}
        <div className="p-4 border-b space-y-3">
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase">Phone</p>
            <p className="text-gray-800">{user?.phone || 'Not provided'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase">Address</p>
            <p className="text-gray-800">{user?.address || 'Not provided'}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-3 space-y-2">
          <button
            onClick={() => onUpdateClick()}
            className="w-full flex items-center gap-2 px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
          >
            <Edit2 className="w-4 h-4" />
            Update Profile
          </button>
          <button
            onClick={() => {
              onLogout();
              onClose();
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
