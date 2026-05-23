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

export const getUserProfile = async () => {
  try {
    const res = await apiservice.get('/user/profile');
    return res.data; // user object
  } catch (error) {
    throw new Error(error.response?.data?.message || 'Failed to fetch user profile');
  };
}

export const updateUserProfile = async (data) => {
  try {
    const res = await apiservice.put('/user/profile', data);
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.message || 'Failed to update profile');
  }
};

// Store APIs
export const getStores = () =>
  apiservice.get('/store/');

export const getStoreItems = (storeId) =>
  apiservice.get(`/item/store/${storeId}`);

export const createPartnerItem = (storeId, data) =>
  apiservice.post(`/item/create/${storeId}`, data);

export const createPartnerStore = (data) =>
  apiservice.post('/store/create', data);

// Cart APIs
export const getStoreCarts = (storeId) =>
  apiservice.get(`/cart/${storeId}`);

export const getAllCartsForUser = async (userId) => {
  const res = await apiservice.get(`/cart/user/${userId}`);
  return res.data;
}

export const addToCart = (storeId, data) =>
  apiservice.post(`/cart/${storeId}/items`, data);

export const updateCartItemQuantity = (storeId, itemId, data) =>
  apiservice.put(`/cart/${storeId}/items/${itemId}`, data);

export const removeFromCart = (storeId, itemId) =>
  apiservice.delete(`/cart/${storeId}/items/${itemId}`);

export const getCartSummary = (storeId) =>
  apiservice.get(`/cart/${storeId}/summary`);

// Partner APIs
export const getPartnerProfile = async () => {
  try {
    const res = await apiservice.get('/partner/me');
    return res.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return null; // No partner account
    }
    throw error;
  }
};

export const registerPartner = (data) =>
  apiservice.post('/partner/register', data);

export const updatePartnerProfile = (partnerId, data) =>
  apiservice.put(`/partner/update/${partnerId}`, data);

export const getPartnerStores = async () => {
  try {
    const res = await apiservice.get('/store/partner/all');
    return res.data;
  } catch (error) {
    throw error;
  }
};

export const getPartnerStoreProfile = async (storeId) => {
  const res = await apiservice.get(`/store/partner/${storeId}`);
  return res.data;
};

export const updatePartnerStoreProfile = (storeId, data) =>
  apiservice.put(`/store/partner/${storeId}`, data);

export const uploadToCloudinary = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiservice.post('/store/partner/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const upsertStoreDocument = (storeId, data) =>
  apiservice.put(`/store/partner/${storeId}/documents`, data);

export const addMenuImages = (storeId, files) => {
  const formData = new FormData();
  if (Array.isArray(files)) {
    files.forEach((f) => formData.append('files', f));
  } else {
    formData.append('file', files);
  }
  return apiservice.post(`/store/partner/${storeId}/documents/menu-images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const removeMenuImage = (storeId, link) =>
  apiservice.delete(`/store/partner/${storeId}/documents/menu-images`, {
    data: { link },
  });

// ============================================================
// Inventory Management APIs
// ============================================================

// Download inventory template Excel
export const downloadInventoryTemplate = () => {
  return apiservice.get('/inventory/template', {
    responseType: 'blob',
  });
};

// Upload inventory Excel file
export const uploadInventory = (file, storeId) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('store_id', storeId);
  return apiservice.post('/inventory/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// Get ML discount suggestions for a store
export const getDiscountSuggestions = (storeId) => {
  return apiservice.get(`/inventory/suggestions/${storeId}`);
};

// Confirm and publish a discount sale
export const confirmSale = (saleData) => {
  return apiservice.post('/inventory/confirm-sale', saleData);
};

// Record daily sales data
export const recordDailySales = (salesData) => {
  return apiservice.post('/inventory/daily-sales', salesData);
};

// Get all inventory batches for a store
export const getInventoryBatches = (storeId, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const query = params ? `?${params}` : '';
  return apiservice.get(`/inventory/batches/${storeId}${query}`);
};

// Store media (images) - array of URLs in MongoDB
export const uploadStoreMedia = (storeId, files) => {
  const formData = new FormData();
  if (Array.isArray(files)) {
    files.forEach((f) => formData.append('files', f));
  } else {
    formData.append('file', files);
  }
  return apiservice.post(`/store/partner/${storeId}/media/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const deleteStoreMedia = (storeId, link) =>
  apiservice.delete(`/store/partner/${storeId}/media`, {
    data: { link },
  });

// Item media
export const uploadItemMedia = (itemId, files) => {
  const formData = new FormData();
  if (Array.isArray(files)) {
    files.forEach((f) => formData.append('files', f));
  } else {
    formData.append('file', files);
  }
  return apiservice.post(`/item/${itemId}/media/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// ============================================================
// Admin APIs
// ============================================================

export const fetchAdminStats = async () => {
  try {
    const res = await apiservice.get('/admin/stats');
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to fetch admin stats');
  }
};

export const fetchVerificationRequests = async (filters = {}) => {
  try {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.skip) params.append('skip', filters.skip);
    if (filters.limit) params.append('limit', filters.limit);
    
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiservice.get(`/admin/verification-requests${query}`);
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to fetch verification requests');
  }
};

export const fetchVerificationRequestDetail = async (requestId) => {
  try {
    const res = await apiservice.get(`/admin/verification-requests/${requestId}`);
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to fetch request details');
  }
};

export const approveVerificationRequest = async (requestId, data = {}) => {
  try {
    const res = await apiservice.post(`/admin/verification-requests/${requestId}/approve`, data);
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to approve request');
  }
};

export const rejectVerificationRequest = async (requestId, data) => {
  try {
    const res = await apiservice.post(`/admin/verification-requests/${requestId}/reject`, data);
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to reject request');
  }
};

export const updateVerificationAdminNotes = async (requestId, adminNotes) => {
  try {
    const res = await apiservice.put(`/admin/verification-requests/${requestId}/notes`, {
      admin_notes: adminNotes
    });
    return res.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to update notes');
  }
};