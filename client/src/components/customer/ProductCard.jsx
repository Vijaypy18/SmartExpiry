import { Plus, Minus } from 'lucide-react';

export const ProductCard = ({ product, quantity}) => (
  <div className="bg-white rounded-lg shadow-md p-4 hover:shadow-lg transition">
    <div className="flex gap-4">
      <div className="w-20 h-20 bg-gradient-to-br from-orange-200 to-orange-300 rounded-lg flex items-center justify-center text-4xl flex-shrink-0">
        {product.image}
      </div>
      <div className="flex-1">
        <h4 className="font-bold text-gray-800 mb-1">{product.name}</h4>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl font-bold text-green-600">${product.selling_price}</span>
          <span className="text-sm text-gray-400 line-through">${product.base_price}</span>
          <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded-full font-semibold">
            {product.discount}% OFF
          </span>
        </div>
        <div className="text-xs text-gray-500 mb-2">Stock: {product.stock_quantity} left</div>
        {quantity === 0 ? (
          <button
            // onClick={onAdd}
            className="px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition"
          >
            Add to Cart
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
            //   onClick={onDecrease}
              className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-lg font-bold px-4">{quantity}</span>
            <button
            //   onClick={onIncrease}
            //   disabled={quantity >= product.stock}
            //   className={`p-2 rounded-lg transition ${
            //     quantity >= product.stock
            //       ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            //       : 'bg-green-600 text-white hover:bg-green-700'
            //   }`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  </div>
);