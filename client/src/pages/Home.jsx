import { useState } from 'react';
import { Store, UtensilsCrossed, Mail, Phone, Building2, ExternalLink } from 'lucide-react';
import StoreListView from './StoreListView.jsx';
import { useNavigate, Link } from 'react-router-dom';

export default function Home() {
  const [selectedType, setSelectedType] = useState('store');
  const navigate = useNavigate();

  const handleStoreSelect = (store) => {
    navigate(`/store/${store._id}`);
  };

  return (
    <>
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Save Food, Save Money</h1>
        <p className="text-gray-600 text-lg">Discover discounted food from local stores and restaurants</p>
      </div>
      
      <div className="flex gap-4 mb-8">
        <button
          onClick={() => setSelectedType('store')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition ${
            selectedType === 'store'
              ? 'bg-green-600 text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Store className="w-5 h-5" />
          Stores
        </button>
        <button
          onClick={() => setSelectedType('restaurant')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-semibold transition ${
            selectedType === 'restaurant'
              ? 'bg-green-600 text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          <UtensilsCrossed className="w-5 h-5" />
          Restaurants
        </button>
      </div>
      
      <StoreListView
        selectedType={selectedType}
        onStoreSelect={handleStoreSelect}
      />

      {/* Footer Section */}
      <footer className="mt-16 bg-gradient-to-br from-green-50 to-green-100 border-t-2 border-green-200 rounded-t-3xl">
        <div className="max-w-7xl mx-auto px-4 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Organization Details */}
            <div className="lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <Building2 className="w-6 h-6 text-green-600" />
                <h3 className="text-xl font-bold text-gray-800">SmartExpiry</h3>
              </div>
              <p className="text-gray-600 mb-4">
                We're committed to reducing food waste and helping you save money while supporting local businesses. 
                Join us in making a positive impact on our community and environment.
              </p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-700">
                  <Building2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm">Food Waste Management Platform</span>
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Contact Us</h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Email</p>
                    <a href="mailto:support@SmartExpiry.com" className="text-sm text-gray-600 hover:text-green-600 transition">
                      support@SmartExpiry.com
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Phone</p>
                    <a href="tel:+1234567890" className="text-sm text-gray-600 hover:text-green-600 transition">
                      +1 (234) 567-890
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Admin & Partner Section */}
            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4">For Partners</h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Admin Email</p>
                    <a href="mailto:admin@SmartExpiry.com" className="text-sm text-gray-600 hover:text-green-600 transition">
                      admin@SmartExpiry.com
                    </a>
                  </div>
                </div>
                <Link
                  to="/partners"
                  className="inline-flex items-center gap-2 mt-4 px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                >
                  Partner with us
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-green-200 text-center">
            <p className="text-sm text-gray-600">
              © {new Date().getFullYear()} SmartExpiry. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
