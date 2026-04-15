import { useState, useEffect } from 'react';
import { MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { ProductCard } from '../components/customer/ProductCard.jsx';
import { getStoreCarts, getStoreItems } from '../services/api.js';

const StoreDetailView = ({ store, onBack, onAddToCartSuccess, onLoginClick }) => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');
  const [cartItems, setCartItems] = useState([]); // already in cart

  useEffect(() => {
    setLoading(true);
    getStoreItems(store._id)
      .then(response => setProducts(response.data['items'] || []))
      .catch(error => {
        console.error('Error fetching products:', error);
        setProducts([]);
      })
      .finally(() => setLoading(false));
    getStoreItemsInCart(store._id)
      .then(items => setCartItems(items))
      .catch(error => {
        console.error('Error fetching cart items:', error);
        setCartItems([]);
      });
  }, [store._id]);

  const getStoreItemsInCart = async (storeId) => {
    try {
      const response = await getStoreCarts(storeId);
      if (response.data && response.data.success) {
        return response.data.data.items || [];
      }
    }
    catch (error) {
      console.error('Error fetching store cart items:', error);
    }
  }

  const handleAddSuccess = () => {
    setSuccessMessage('Item added to cart! 🎉');
    onAddToCartSuccess?.();
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  return (
    <div>
      <button
        onClick={() => onBack ? onBack() : navigate('/home')}
        className="mb-6 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-semibold"
      >
        ← Back to Stores
      </button>
      
      {successMessage && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}
      
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center overflow-hidden">
            {(store?.media?.[0] || store?.image) ? (
              <img
                src={store.media?.[0] || store.image}
                alt={store?.name || 'Store'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-4xl">🏪</span>
            )}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-800">{store.name}</h2>
            <div className="flex items-start gap-1 text-gray-600 text-sm mt-1">
              <MapPin className="w-4 h-4 mt-0.5" />
              <span>{store.address}</span>
            </div>
          </div>
        </div>
      </div>
      
      {loading ? (
        <div className="text-center py-8">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="text-center py-8 bg-white rounded-lg shadow-md">
          <p className="text-gray-500">No products available from this store</p>
        </div>
      ) : (
        <div className="space-y-4">
          {products.map(product => (
            <ProductCard
              key={product._id}
              product={product}
              cartItems={cartItems}
              storeId={store._id}
              onLoginClick={() => onLoginClick ? onLoginClick() : navigate('/login')}
              onAddSuccess={handleAddSuccess}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default StoreDetailView;