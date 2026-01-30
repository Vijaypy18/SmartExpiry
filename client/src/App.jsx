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
import { getStores } from './services/api.js';

export default function App() {
  const [stores, setStores] = useState({}); // Cache store names by id
  
  return (
    <AuthProvider>
      <CartProvider>
        <div className="min-h-screen bg-gray-50">
          <Navbar storeName={stores} />
          
          <main className="max-w-7xl mx-auto px-4 py-8">
            <Routes>
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<Home />} />
              <Route path="/stores" element={<Home />} />
              <Route path="/items" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route 
                path="/store/:storeId" 
                element={
                  <StoreDetailViewWrapper 
                    setStores={setStores}
                  />
                } 
              />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/cart/:storeId" element={<CartPage />} />
            </Routes>
          </main>
          
        </div>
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
