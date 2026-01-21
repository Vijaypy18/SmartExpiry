import { useState, useEffect } from 'react';
import { StoreCard } from '../components/customer/StoreCard.jsx';

const StoreListView = ({ selectedType, onStoreSelect }) => {
  const [filteredStores, setFilteredStores] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch('http://localhost:5000/api/store/')
      .then(response => response.json())
      .then(data => {
        const filtered = data['stores'].filter(store => store.category === selectedType);
        setFilteredStores(filtered);
      })
      .catch(error => {
        console.error('Error fetching stores:', error);
        setFilteredStores([]);
      })
      .finally(() => setLoading(false));
  }, [selectedType]);

  if (loading) {
    return <div className="text-center py-8">Loading stores...</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredStores.map(store => (
        <StoreCard key={store._id} store={store} onClick={() => onStoreSelect(store)} />
      ))}
    </div>
  );
};

export default StoreListView;