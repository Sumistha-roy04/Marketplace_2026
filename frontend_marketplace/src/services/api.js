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

// Product listing and management endpoints
export const productAPI = {
  getAllProducts: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.category) params.append('category', filters.category);
    if (filters.search) params.append('search', filters.search);
    if (filters.minPrice) params.append('minPrice', filters.minPrice);
    if (filters.maxPrice) params.append('maxPrice', filters.maxPrice);
    if (filters.status) params.append('status', filters.status);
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

// Product review endpoints
export const reviewAPI = {
  getProductReviews: (productId) => apiClient.get(`/reviews/product/${productId}`),
  createReview: (reviewData) => apiClient.post('/reviews', reviewData),
  updateReview: (reviewId, reviewData) => apiClient.put(`/reviews/${reviewId}`, reviewData),
  deleteReview: (reviewId) => apiClient.delete(`/reviews/${reviewId}`),
};

export default apiClient;

