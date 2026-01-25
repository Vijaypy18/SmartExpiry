import { useState } from 'react'
import { Store, UtensilsCrossed } from 'lucide-react'
import StoreListView from './pages/StoreListView.jsx'
import StoreDetailView from './pages/StoreDetailView.jsx'
import { CartPage } from './pages/cart/CartPage.jsx'
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import Navbar from './components/customer/NavBar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

export default function App() {
  const [view, setView] = useState('home'); // home, store-detail, cart, partner-register, partner-dashboard
  const [selectedType, setSelectedType] = useState('store');
  const [selectedStore, setSelectedStore] = useState(null);
  const [cartStoreId, setCartStoreId] = useState(null);
  const [stores, setStores] = useState({}); // Cache store names by id
  
  return (
    <AuthProvider>
      <CartProvider>
        <div className="min-h-screen bg-gray-50">
          <Navbar 
            onLoginClick={() => setView('login')}
            onCartClick={(storeId) => {
              setCartStoreId(storeId);
              setView('cart');
            }}
            onViewAllCarts={() => {
              setCartStoreId(null);
              setView('cart');
            }}
            onHomeClick={() => setView('home')}
            storeName={stores}
          />
          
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
                    setStores(prev => ({ ...prev, [store._id]: store.name }));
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
                onLoginClick={() => setView('login')}
                onAddToCartSuccess={() => {
                  // Can add any additional logic here
                }}
              />
            )}

            {view === 'cart' && (
              <CartPage
                storeId={cartStoreId}
                storeName={cartStoreId ? stores[cartStoreId] : null}
                onBack={() => setView('home')}
              />
            )}
            
          </main>
          
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
