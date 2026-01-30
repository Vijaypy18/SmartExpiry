import { useState } from 'react';
import { Store, UtensilsCrossed } from 'lucide-react';
import StoreListView from './StoreListView.jsx';
import { useNavigate } from 'react-router-dom';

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
    </>
  );
}
