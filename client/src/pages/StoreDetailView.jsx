import { useState, useEffect } from 'react';
import { MapPin } from 'lucide-react';

import { ProductCard } from '../components/customer/ProductCard.jsx';

const StoreDetailView = ({ store, onBack }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`http://localhost:5000/api/item/store/${store._id}`)
      .then(response => response.json())
      .then(data => setProducts(data['items']))
      .catch(error => {
        console.error('Error fetching products:', error);
        setProducts([]);
      })
      .finally(() => setLoading(false));
  }, [store._id]);

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-6 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-semibold"
      >
        ← Back to Stores
      </button>
      
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center text-4xl">
            {store.image}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-800">{store.name}</h2>
            <div className="flex items-center gap-4 mt-1">
              <div className="flex items-start gap-1 text-gray-600 text-sm">
                <MapPin className="w-4 h-4 mt-0.5" />
                <span>{store.address}</span>
              </div>
              {/* <StarRating rating={store.rating} /> */}
            </div>
          </div>
        </div>
      </div>
      
      {loading ? (
        <div className="text-center py-8">Loading products...</div>
      ) : (
        <div className="space-y-4">
          {products.map(product => (
            <ProductCard
              key={product._id}
              product={product}
              quantity={product.stock_quantity || 0}
              // onAdd={() => onUpdateCart(product.id, 1)}
              // onIncrease={() => onUpdateCart(product.id, (cart[product.id] || 0) + 1)}
              // onDecrease={() => onUpdateCart(product.id, Math.max(0, (cart[product.id] || 0) - 1))}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default StoreDetailView;