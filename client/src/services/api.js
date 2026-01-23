import axios from 'axios';

export const apiservice = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true, // VERY IMPORTANT
});

// Auth APIs
export const checkAuth = async () => {
  try {
    const res = await apiservice.get('/auth/me');
    return res.data; // user object
  } catch {
    return null;
  }
};

export const login = (data) =>
  apiservice.post('/auth/login', data);

export const register = (data) =>
  apiservice.post('/auth/register', data);

export const logout = () =>
  apiservice.post('/auth/logout');

// Store APIs
export const getStores = () =>
  apiservice.get('/store/');

export const getStoreItems = (storeId) =>
  apiservice.get(`/item/store/${storeId}`);
