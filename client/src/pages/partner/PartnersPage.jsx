import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getPartnerProfile } from '../../services/api.js';
import PartnerRegistration from '../../components/partners/PartnerRegistration.jsx';
import PartnerDashboard from '../../components/partners/PartnerDashboard.jsx';
import { Loader2 } from 'lucide-react';

export default function PartnersPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRegistration, setShowRegistration] = useState(false);

  useEffect(() => {
    // Wait for auth to finish before checking user
    if (authLoading) return;
    if (!user) {
      navigate('/login');
      return;
    }

    // Check if user has partner account
    const checkPartnerAccount = async () => {
      try {
        const response = await getPartnerProfile();
        if (response?.success && response?.data) {
          setPartner(response.data);
        } else {
          setPartner(null);
        }
      } catch (error) {
        console.error('Error checking partner account:', error);
        setPartner(null);
      } finally {
        setLoading(false);
      }
    };

    checkPartnerAccount();
  }, [user, authLoading, navigate]);

  const handleRegistrationSuccess = (partnerData) => {
    setPartner(partnerData);
    setShowRegistration(false);
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  // If no partner account, show registration page
  if (!partner) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        {!showRegistration ? (
          <div className="text-center">
            <h1 className="text-5xl font-bold text-gray-800 mb-4 bg-gradient-to-r from-green-600 to-green-800 bg-clip-text text-transparent">
              Partner with us
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
              Join SmartExpiry and help reduce food waste while growing your business. 
              Connect with customers looking for great deals on quality food.
            </p>
            
            <div className="bg-white rounded-2xl shadow-xl p-8 mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 mb-6">Why Partner with SmartExpiry?</h2>
              <div className="grid md:grid-cols-3 gap-6 text-left">
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl mb-2">📈</div>
                  <h3 className="font-semibold text-gray-800 mb-2">Increase Revenue</h3>
                  <p className="text-sm text-gray-600">
                    Turn excess inventory into sales and reduce waste costs
                  </p>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl mb-2">🌱</div>
                  <h3 className="font-semibold text-gray-800 mb-2">Reduce Waste</h3>
                  <p className="text-sm text-gray-600">
                    Make a positive environmental impact while saving money
                  </p>
                </div>
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="text-3xl mb-2">👥</div>
                  <h3 className="font-semibold text-gray-800 mb-2">Reach New Customers</h3>
                  <p className="text-sm text-gray-600">
                    Connect with value-conscious customers in your area
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowRegistration(true)}
              className="inline-flex items-center gap-2 px-8 py-4 bg-green-600 text-white rounded-lg font-semibold text-lg hover:bg-green-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              Get Started with us
              <span className="text-xl">→</span>
            </button>
          </div>
        ) : (
          <PartnerRegistration
            onSuccess={handleRegistrationSuccess}
            onCancel={() => setShowRegistration(false)}
          />
        )}
      </div>
    );
  }

  // If partner account exists, show dashboard
  return <PartnerDashboard partner={partner} />;
}
