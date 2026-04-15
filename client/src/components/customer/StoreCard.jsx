import { MapPin } from 'lucide-react';

export const StoreCard = ({ store, onClick }) => {
  const imgUrl = store?.media?.[0] || store?.image;
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg shadow-md hover:shadow-xl transition cursor-pointer overflow-hidden"
    >
      <div className="h-32 bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={store?.name || 'Store'}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-6xl">🍲</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="text-lg font-bold text-gray-800 mb-2">{store.name}</h3>
        <div className="flex items-start gap-2 text-gray-600 text-sm mb-2">
          <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{store.address}</span>
        </div>
        {/* <StarRating rating={store.rating} /> */}
      </div>
    </div>
  );
};