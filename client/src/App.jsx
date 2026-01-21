import { useState } from 'react'
import { Store, UtensilsCrossed } from 'lucide-react'
import StoreListView from './pages/StoreListView.jsx'
import StoreDetailView from './pages/StoreDetailView.jsx'
import { AuthProvider } from './context/AuthContext.jsx';
import Navbar from './components/customer/NavBar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
// import PartnerRegistration from './pages/PartnerRegistration.jsx'
// import PartnerDashboard from './pages/PartnerDashboard.jsx'
// import CartView from './components/customer/CartView.jsx'
// import Navbar from './components/customer/NavBar.jsx'

export default function App() {
  const [view, setView] = useState('home'); // home, store-detail, partner-register, partner-dashboard
  const [selectedType, setSelectedType] = useState('store');
  const [selectedStore, setSelectedStore] = useState(null);
  // const [cart, setCart] = useState({});
  // const [showCart, setShowCart] = useState(false);
  
  // const cartCount = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  
  // const handleUpdateCart = (productId, quantity) => {
  //   setCart(prev => ({
  //     ...prev,
  //     [productId]: Math.max(0, quantity)
  //   }));
  // };
  
  // const handlePartnerSubmit = (data) => {
  //   console.log('Partner registration:', data);
  //   alert('Registration submitted successfully! Redirecting to dashboard...');
  //   setView('partner-dashboard');
  // };
  
  return (
    <AuthProvider>
      <div className="min-h-screen bg-gray-50">
        {/* <Navbar
          cartCount={cartCount}
          onCartClick={() => setShowCart(true)}
          onPartnerClick={() => setView('partner-register')}
        /> */}
        <Navbar onLoginClick={() => setView('login')} />
        
        <main className="max-w-7xl mx-auto px-4 py-8">
          {view === 'login' && (
            <Login
              onSuccess={() => setView('home')}
              onRegisterClick={() => setView('register')}
            />
          )}

          {view === 'register' && (
            <Register onBack={() => setView('login')} />
          )}
          {view === 'home' && (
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
                onStoreSelect={(store) => {
                  setSelectedStore(store);
                  setView('store-detail');
                }}
              />
            </>
          )}
          
          {view === 'store-detail' && selectedStore && (
            <StoreDetailView
              store={selectedStore}
              onBack={() => setView('home')}
            />
          )}
          
          {/* {view === 'partner-register' && (
            <PartnerRegistration
              onBack={() => setView('home')}
              onSubmit={handlePartnerSubmit}
            />
          )}
          
          {view === 'partner-dashboard' && (
            <PartnerDashboard onBack={() => setView('home')} />
          )} */}
        </main>
        
        {/* {showCart && (
          <CartView
            cart={cart}
            onClose={() => setShowCart(false)}
            onUpdateCart={handleUpdateCart}
          />
        )} */}
      </div>
    </AuthProvider>
  );
}
