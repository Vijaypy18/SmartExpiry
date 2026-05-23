import { createContext, useContext, useState, useEffect } from 'react';
import { getStoreCarts, addToCart as apiAddToCart, updateCartItemQuantity, removeFromCart, getAllCartsForUser } from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [carts, setCarts] = useState({}); // { storeId: cartData }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {

    if (user) {
      getAllCartsForUser(user._id || user.user?._id).then((data) => {
        data = data?.data || [];
        for (const cart of data) {
          setCarts(prev => ({
            ...prev,
            [cart.store_id]: cart
          }));
        }
      })
    }
  }, [user])
  // Load cart for a specific store
  const loadStoreCart = async (storeId) => {
    if (!user) return;
    
    try {
      console.log('CartContext.loadStoreCart ->', storeId);
      setLoading(true);
      setError(null);
      const response = await getStoreCarts(storeId);
      console.log('CartContext.loadStoreCart response ->', response && response.status, response && response.data);
      
      if (response.data && response.data.success) {
        setCarts(prev => ({
          ...prev,
          [storeId]: response.data.data
        }));
      }
    } catch (err) {
      console.error('Error loading cart:', err);
      setError(err.response?.data?.message || 'Failed to load cart');
    } finally {
      setLoading(false);
    }
  };

  // Add item to cart
  const addToCart = async (storeId, itemId, quantity) => {
    if (!user) {
      setError('Please login to add items to cart');
      return false;
    }

    try {
      console.log('CartContext.addToCart ->', { storeId, itemId, quantity });
      setError(null);
      const response = await apiAddToCart(storeId, {
        item_id: itemId,
        quantity: quantity
      });
      console.log('CartContext.addToCart response ->', response && response.status, response && response.data);

      if (response.data && response.data.success) {
        // Reload cart after adding
        await loadStoreCart(storeId);
        return true;
      }
      return false;
    } catch (err) {
      console.error('CartContext.addToCart error ->', err.response?.status, err.response?.data);
      const errorMsg = err.response?.data?.message || 'Failed to add item to cart';
      setError(errorMsg);
      return false;
    }
  };

  // Update item quantity in cart
  const updateQuantity = async (storeId, itemId, quantity) => {
    if (!user) return false;

    try {
      setError(null);
      const response = await updateCartItemQuantity(storeId, itemId, {
        quantity: quantity
      });

      if (response.data && response.data.success) {
        await loadStoreCart(storeId);
        return true;
      }
      return false;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Failed to update quantity';
      setError(errorMsg);
      return false;
    }
  };

  // Remove item from cart
  const removeItem = async (storeId, itemId) => {
    if (!user) return false;

    try {
      setError(null);
      const response = await removeFromCart(storeId, itemId);

      if (response.data && response.data.success) {
        await loadStoreCart(storeId);
        return true;
      }
      return false;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Failed to remove item';
      setError(errorMsg);
      return false;
    }
  };

  // Get cart for specific store
  const getCart = (storeId) => carts[storeId] || null;

  // Get all carts with items
  const getAllCarts = () => Object.values(carts).filter(cart => cart && cart.items && cart.items.length > 0);

  // Get total cart count (number of stores with items)
  const getCartCount = () => getAllCarts().length;

  // Clear error
  const clearError = () => setError(null);

  const value = {
    carts,
    loading,
    error,
    clearError,
    addToCart,
    updateQuantity,
    removeItem,
    loadStoreCart,
    getCart,
    getAllCarts,
    getCartCount
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};
