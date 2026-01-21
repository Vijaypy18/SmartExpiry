import axios from 'axios';

export const authApi = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true, // VERY IMPORTANT
});

export const checkAuth = async () => {
  try {
    const res = await authApi.get('/auth/me');
    return res.data; // user object
  } catch {
    return null;
  }
};

export const login = (data) =>
  authApi.post('/auth/login', data);

export const register = (data) =>
  authApi.post('/auth/register', data);

export const logout = () =>
  authApi.post('/auth/logout');
