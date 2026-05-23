import { Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import StoreDetailView from './pages/StoreDetailView.jsx';
import { CartPage } from './pages/cart/CartPage.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import Navbar from './components/customer/Navbar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Home from './pages/Home.jsx';
import PartnersPage from './pages/partner/PartnersPage.jsx';
import PartnerProfile from './pages/partner/PartnerProfile.jsx';
import PartnerDashboardPage from './pages/partner/PartnerDashboardPage.jsx';
import StoresManagement from './pages/partner/StoresManagement.jsx';
import RestaurantsManagement from './pages/partner/RestaurantsManagement.jsx';
import PartnerStoreItems from './pages/partner/PartnerStoreItems.jsx';
import StoreProfile from './pages/partner/StoreProfile.jsx';
import InventoryUpload from './pages/partner/InventoryUpload.jsx';
import DailySalesEntry from './pages/partner/DailySalesEntry.jsx';
import InventorySuggestions from './pages/partner/InventorySuggestions.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import VerificationRequestsList from './pages/admin/VerificationRequestsList.jsx';
import VerificationRequestDetail from './pages/admin/VerificationRequestDetail.jsx';
import { getStores } from './services/api.js';

export default function App() {
  const [stores, setStores] = useState({});
  
  return (
    <AuthProvider>
      <CartProvider>
        <Routes>
          {/* Admin Routes - without navbar */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="verification-requests" element={<VerificationRequestsList />} />
            <Route path="verification-requests/:requestId" element={<VerificationRequestDetail />} />
          </Route>
          
          {/* Regular Routes - with navbar */}
          <Route 
            path="*" 
            element={
              <div className="min-h-screen bg-[url('/src/assets/bg_food_waste.png')] bg-cover bg-center bg-no-repeat">
                <Navbar storeName={stores} />
                
                <main className="max-w-7xl mx-auto px-4 py-8">
                  <Routes>
                    <Route path="/" element={<Navigate to="/home" replace />} />
                    <Route path="/home" element={<Home />} />
                    <Route path="/stores" element={<Home />} />
                    <Route path="/items" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/partners" element={<PartnersPage />} />
                    <Route path="/partners/dashboard" element={<PartnerDashboardPage />} />
                    <Route path="/partners/profile" element={<PartnerProfileWrapper />} />
                    <Route path="/partners/stores" element={<StoresManagement />} />
                    <Route path="/partners/stores/:storeId/items" element={<PartnerStoreItems />} />
                    <Route path="/partners/stores/:storeId/profile" element={<StoreProfile />} />
                    <Route path="/partners/restaurants" element={<RestaurantsManagement />} />
                    <Route path="/partners/restaurants/:storeId/items" element={<PartnerStoreItems />} />
                    <Route path="/partners/restaurants/:storeId/profile" element={<StoreProfile />} />
                    <Route path="/partners/stores/:storeId/inventory/upload" element={<InventoryUpload />} />
                    <Route path="/partners/stores/:storeId/inventory/daily-sales" element={<DailySalesEntry />} />
                    <Route path="/partners/stores/:storeId/inventory/suggestions" element={<InventorySuggestions />} />
                    <Route 
                      path="/store/:storeId" 
                      element={<StoreDetailViewWrapper setStores={setStores} />} 
                    />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/cart/:storeId" element={<CartPage />} />
                  </Routes>
                </main>
              </div>
            } 
          />
        </Routes>
      </CartProvider>
    </AuthProvider>
  );
}

// Wrapper component to handle store detail view with route params
function StoreDetailViewWrapper({ setStores }) {
  const { storeId } = useParams();
  const navigate = useNavigate();
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fetch store data based on storeId
  useEffect(() => {
    const fetchStore = async () => {
      try {
        const response = await getStores();
        const foundStore = response.data['stores'].find(s => s._id === storeId);
        if (foundStore) {
          setStore(foundStore);
          setStores(prev => ({ ...prev, [foundStore._id]: foundStore.name }));
        } else {
          navigate('/home');
        }
      } catch (error) {
        console.error('Error fetching store:', error);
        navigate('/home');
      } finally {
        setLoading(false);
      }
    };
    fetchStore();
  }, [storeId, navigate, setStores]);

  if (loading) {
    return <div className="text-center py-8">Loading store...</div>;
  }

  if (!store) {
    return null;
  }

  return (
    <StoreDetailView
      store={store}
      onBack={() => navigate('/home')}
      onLoginClick={() => navigate('/login')}
      onAddToCartSuccess={() => {
        // Can add any additional logic here
      }}
    />
  );
}

// Wrapper component to handle partner profile with partner data
function PartnerProfileWrapper() {
  const navigate = useNavigate();
  const [partner, setPartner] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPartner = async () => {
      try {
        const { getPartnerProfile } = await import('./services/api.js');
        const response = await getPartnerProfile();
        if (response?.success && response?.data) {
          setPartner(response.data);
        } else {
          navigate('/partners');
        }
      } catch (error) {
        console.error('Error fetching partner:', error);
        navigate('/partners');
      } finally {
        setLoading(false);
      }
    };

    fetchPartner();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!partner) {
    return null;
  }

  return <PartnerProfile partner={partner} />;
}
