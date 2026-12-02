// AuthContext centralizes shared React state so pages stay simple to reason about.
import { createContext, useState } from 'react';
import { userAPI } from '../services/api.js';
import { clearLocalSavedItems, syncSavedItems } from '../utility/accountSync.js';
import { closeSocket } from '../utility/socket.js';

const AuthContext = createContext();

const readInitialAuth = () => {
  const savedToken = localStorage.getItem('token');
  const savedUser = localStorage.getItem('user');

  if (!savedToken || !savedUser) {
    return { token: null, user: null };
  }

  try {
    return { token: savedToken, user: JSON.parse(savedUser) };
  } catch {
    return { token: null, user: null };
  }
};

export const AuthProvider = ({ children }) => {
  const initialAuth = readInitialAuth();
  const [user, setUser] = useState(initialAuth.user);
  const [token, setToken] = useState(initialAuth.token);
  // Manage component state
  const [loading] = useState(false);
  const [error, setError] = useState(null);

  const register = async (name, email, password, phone = '') => {
    try {
      setError(null);
      const response = await userAPI.register({ name, email, password, phone });
      const { token: newToken, user: userData } = response.data;

      setToken(newToken);
      setUser(userData);
      localStorage.setItem('token', newToken);
      localStorage.setItem('user', JSON.stringify(userData));
      // Bring in the cart and wishlist saved on the account (don't block login on it)
      syncSavedItems().catch(() => {});

      return response.data;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Registration failed';
      setError(errorMsg);
      throw err;
    }
  };

  const login = async (email, password) => {
    try {
      setError(null);
      const response = await userAPI.login(email, password);
      const { token: newToken, user: userData } = response.data;

      setToken(newToken);
      setUser(userData);
      localStorage.setItem('token', newToken);
      localStorage.setItem('user', JSON.stringify(userData));
      // Bring in the cart and wishlist saved on the account (don't block login on it)
      syncSavedItems().catch(() => {});

      return response.data;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Login failed';
      setError(errorMsg);
      throw err;
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setError(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    clearLocalSavedItems();
    closeSocket();
  };

  const updateUserProfile = async (profileData) => {
    try {
      setError(null);
      const response = await userAPI.updateProfile(profileData);
      const updatedUser = response.data.user;

      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return response.data;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Update failed';
      setError(errorMsg);
      throw err;
    }
  };

  const value = {
    user,
    token,
    loading,
    error,
    register,
    login,
    logout,
    updateUserProfile,
    isAuthenticated: !!token,
  };

  // Render component UI
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export { AuthContext };