import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../api/services';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    // Check sessionStorage first, fallback to localStorage
    const saved = sessionStorage.getItem('user') || localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  const clearAuth = useCallback(() => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  }, []);

  const syncAuth = useCallback((token, userData) => {
    if (token) {
      sessionStorage.setItem('token', token);
      localStorage.setItem('token', token);
    }
    if (userData) {
      sessionStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
    }
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      if (token) {
        try {
          // Always call /auth/me with the active token to ensure user object matches the token exactly
          const res = await authAPI.getMe();
          syncAuth(token, res.data);
          console.log('[AUTH SYNC] Verified active session:', res.data.email, 'Role:', res.data.role);
        } catch (err) {
          console.error('[AUTH SYNC] Auth validation failed, clearing session', err);
          clearAuth();
        }
      } else {
        clearAuth();
      }
      setLoading(false);
    };

    checkAuth();

    // Listen for storage events across tabs
    const handleStorageChange = (e) => {
      if (e.key === 'token' || e.key === 'user') {
        if (!e.newValue) {
          clearAuth();
        } else {
          checkAuth();
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [clearAuth, syncAuth]);

  const login = async (email, password) => {
    // Clear previous auth state before initiating new login
    clearAuth();
    const res = await authAPI.login(email, password);
    const { access_token, user: userData } = res.data;
    syncAuth(access_token, userData);
    console.log('[AUTH LOGIN] Logged in as:', userData.email, 'Role:', userData.role);
    return userData;
  };

  const register = async (data) => {
    clearAuth();
    const res = await authAPI.register(data);
    const { access_token, user: userData } = res.data;
    syncAuth(access_token, userData);
    console.log('[AUTH REGISTER] Registered as:', userData.email, 'Role:', userData.role);
    return userData;
  };

  const updateUser = (updatedData) => {
    const updated = { ...user, ...updatedData };
    syncAuth(null, updated);
  };

  const logout = () => {
    clearAuth();
    console.log('[AUTH LOGOUT] User logged out and storage cleared');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, clearAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
