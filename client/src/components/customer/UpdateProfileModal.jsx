import { X, Loader, Edit2, Check, XCircle } from 'lucide-react';
import { useState } from 'react';
import { updateUserProfile } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function UpdateProfileModal({ user, onClose }) {
  const { setUser } = useAuth();
  const [editingField, setEditingField] = useState(null);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [tempValue, setTempValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleEditClick = (field) => {
    setEditingField(field);
    setTempValue(formData[field]);
    setError('');
    setSuccess('');
  };

  const handleCancelEdit = () => {
    setEditingField(null);
    setTempValue('');
  };

  const handleSaveField = async (field) => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const updateData = { [field]: tempValue };
      const res = await updateUserProfile(updateData);
      setFormData((prev) => ({
        ...prev,
        [field]: tempValue,
      }));
      setUser(res.user);
      setSuccess(`${field.charAt(0).toUpperCase() + field.slice(1)} updated successfully!`);
      setLoading(false);
      setEditingField(null);
      setTempValue('');
      setTimeout(() => {
        setSuccess('');
      }, 2000);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b bg-green-50">
          <h2 className="text-2xl font-bold text-gray-800">Profile</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Profile Content */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded text-sm">
              {success}
            </div>
          )}

          {/* Email (Non-editable) */}
          <div className="py-3 border-b">
            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
              Email
            </label>
            <p className="text-gray-800 font-medium">{user?.email}</p>
          </div>

          {/* Name Field */}
          <div className="py-3 border-b">
            <div className="flex justify-between items-start mb-1">
              <label className="block text-xs font-semibold text-gray-500 uppercase">
                Full Name
              </label>
            </div>
            {editingField === 'name' ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  className="w-full border border-green-600 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600 text-gray-800 font-medium"
                  placeholder="Enter your full name"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSaveField('name')}
                    disabled={loading || !tempValue.trim()}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    Save
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    disabled={loading}
                    className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center">
                <p className="text-gray-800 font-medium">{formData.name || 'Not provided'}</p>
                <button
                  onClick={() => handleEditClick('name')}
                  className="text-blue-600 hover:text-blue-700 p-1 hover:bg-blue-50 rounded transition"
                  title="Edit name"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Phone Field */}
          <div className="py-3 border-b">
            <div className="flex justify-between items-start mb-1">
              <label className="block text-xs font-semibold text-gray-500 uppercase">
                Phone
              </label>
            </div>
            {editingField === 'phone' ? (
              <div className="space-y-2">
                <input
                  type="tel"
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  className="w-full border border-green-600 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600 text-gray-800 font-medium"
                  placeholder="Enter your phone number"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSaveField('phone')}
                    disabled={loading || !tempValue.trim()}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    Save
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    disabled={loading}
                    className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center">
                <p className="text-gray-800 font-medium">{formData.phone || 'Not provided'}</p>
                <button
                  onClick={() => handleEditClick('phone')}
                  className="text-blue-600 hover:text-blue-700 p-1 hover:bg-blue-50 rounded transition"
                  title="Edit phone"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Address Field */}
          <div className="py-3">
            <div className="flex justify-between items-start mb-1">
              <label className="block text-xs font-semibold text-gray-500 uppercase">
                Address
              </label>
            </div>
            {editingField === 'address' ? (
              <div className="space-y-2">
                <textarea
                  value={tempValue}
                  onChange={(e) => setTempValue(e.target.value)}
                  className="w-full border border-green-600 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600 text-gray-800 font-medium"
                  placeholder="Enter your address"
                  rows="3"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSaveField('address')}
                    disabled={loading || !tempValue.trim()}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    Save
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    disabled={loading}
                    className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-start">
                <p className="text-gray-800 font-medium flex-1">{formData.address || 'Not provided'}</p>
                <button
                  onClick={() => handleEditClick('address')}
                  className="text-blue-600 hover:text-blue-700 p-1 hover:bg-blue-50 rounded transition ml-2 flex-shrink-0"
                  title="Edit address"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
