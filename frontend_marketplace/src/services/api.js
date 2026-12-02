// api view
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://marketplace-backend-oc9v.onrender.com/api';

// Root of the backend (without /api), used for the /health check
export const SERVER_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Redirect to login on 401 (except auth endpoints)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = error.config?.url?.includes('/users/login') || 
                          error.config?.url?.includes('/users/register');
    
    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// User authentication and profile endpoints
export const userAPI = {
  register: (userData) => apiClient.post('/users/register', userData),
  login: (email, password) => apiClient.post('/users/login', { email, password }),
  getProfile: () => apiClient.get('/users/profile'),
  updateProfile: (userData) => apiClient.put('/users/profile', userData),
  getAllUsers: () => apiClient.get('/users'),
  // Address management endpoints
  addAddress: (addressData) => apiClient.post('/users/addresses', addressData),
  getAddresses: () => apiClient.get('/users/addresses'),
  updateAddress: (addressId, addressData) => apiClient.put(`/users/addresses/${addressId}`, addressData),
  deleteAddress: (addressId) => apiClient.delete(`/users/addresses/${addressId}`),
  setDefaultAddress: (addressId) => apiClient.patch(`/users/addresses/${addressId}/default`),
};

// Cart and wishlist saved on the account (logged-in users only)
const toCartPayload = (items) => items.map((item) => ({ id: String(item.id), qty: item.qty ?? 1 }));
const toWishlistPayload = (items) => items.map((item) => String(item.id));

export const savedItemsAPI = {
  getCart: () => apiClient.get('/users/cart'),
  saveCart: (items) => apiClient.put('/users/cart', { items: toCartPayload(items) }),
  mergeCart: (items) => apiClient.post('/users/cart/merge', { items: toCartPayload(items) }),
  getWishlist: () => apiClient.get('/users/wishlist'),
  saveWishlist: (items) => apiClient.put('/users/wishlist', { productIds: toWishlistPayload(items) }),
  mergeWishlist: (items) => apiClient.post('/users/wishlist/merge', { productIds: toWishlistPayload(items) }),
};

// Product listing and management endpoints
export const productAPI = {
  // filters: { category, search, minPrice, maxPrice, condition, location, featured, sort, page, limit }
  getAllProducts: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.append(key, value);
    });
    return apiClient.get(`/products?${params.toString()}`);
  },
  getProductById: (productId) => apiClient.get(`/products/${productId}`),
  createProduct: (productData) => {
    if (productData instanceof FormData) {
      return apiClient.post('/products', productData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    return apiClient.post('/products', productData);
  },
  updateProduct: (productId, productData) => apiClient.put(`/products/${productId}`, productData),
  deleteProduct: (productId) => apiClient.delete(`/products/${productId}`),
  getProductsBySeller: (sellerId) => apiClient.get(`/products/seller/${sellerId}`),
  getSellerDashboard: () => apiClient.get('/products/dashboard'),
};

// Order creation and management endpoints
export const orderAPI = {
  createOrder: (orderData) => apiClient.post('/orders', orderData),
  previewOrder: (orderData) => apiClient.post('/orders/preview', orderData),
  getUserOrders: () => apiClient.get('/orders'),
  getOrderById: (orderId) => apiClient.get(`/orders/${orderId}`),
  updateOrderStatus: (orderId, statusData) => apiClient.put(`/orders/${orderId}`, statusData),
  getAllOrders: () => apiClient.get('/orders/admin/all'),
};

// Admin panel (the server checks the admin role)
const cleanParams = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));

export const adminAPI = {
  getStats: () => apiClient.get('/admin/stats'),
  getProducts: (params) => apiClient.get('/admin/products', { params: cleanParams(params) }),
  moderateProduct: (id, change) => apiClient.patch(`/admin/products/${id}`, change),
  getUsers: (params) => apiClient.get('/admin/users', { params: cleanParams(params) }),
  setUserActive: (id, isActive) => apiClient.patch(`/admin/users/${id}`, { isActive }),
  getOrders: (params) => apiClient.get('/admin/orders', { params: cleanParams(params) }),
};

// Buyer–seller chat (new messages also arrive live over Socket.IO)
export const chatAPI = {
  listConversations: () => apiClient.get('/chats'),
  startConversation: (productId) => apiClient.post('/chats', { productId }),
  getMessages: (conversationId, before) =>
    apiClient.get(`/chats/${conversationId}/messages`, { params: before ? { before } : {} }),
  sendMessage: (conversationId, text) => apiClient.post(`/chats/${conversationId}/messages`, { text }),
  markRead: (conversationId) => apiClient.post(`/chats/${conversationId}/read`),
};

// AI helpers (Claude). Disabled gracefully when the server has no API key.
export const aiAPI = {
  getStatus: () => apiClient.get('/ai/status'),
  draftListing: (image, note) => apiClient.post('/ai/listing-draft', { image, note }, { timeout: 90000 }),
};

// Online payments (Razorpay). The server prices the cart and verifies the payment signature.
export const paymentAPI = {
  getConfig: () => apiClient.get('/payments/config'),
  createRazorpayOrder: (orderData) => apiClient.post('/payments/razorpay/order', orderData),
  verify: (data) => apiClient.post('/payments/razorpay/verify', data),
  cancel: (orderId) => apiClient.post('/payments/razorpay/cancel', { orderId }),
};

// Product review endpoints
export const reviewAPI = {
  getProductReviews: (productId) => apiClient.get(`/reviews/product/${productId}`),
  createReview: (reviewData) => apiClient.post('/reviews', reviewData),
  updateReview: (reviewId, reviewData) => apiClient.put(`/reviews/${reviewId}`, reviewData),
  deleteReview: (reviewId) => apiClient.delete(`/reviews/${reviewId}`),
};

export default apiClient;

