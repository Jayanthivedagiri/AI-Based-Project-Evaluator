import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000') + '/api',
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    // Check sessionStorage first, then localStorage
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      // Dev log for tracking authentication requests
      const userStr = sessionStorage.getItem('user') || localStorage.getItem('user');
      let userEmail = 'unknown';
      let userRole = 'unknown';
      if (userStr) {
        try {
          const u = JSON.parse(userStr);
          userEmail = u.email;
          userRole = u.role;
        } catch (e) {}
      }
      console.log(`[API REQUEST] ${config.method?.toUpperCase()} ${config.url} | Auth user: ${userEmail} (${userRole})`);
    } else {
      delete config.headers.Authorization;
      console.log(`[API REQUEST] ${config.method?.toUpperCase()} ${config.url} | No auth token`);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn('[API 401] Unauthorized response received. Clearing stale authentication storage.');
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Don't redirect if already on login/register/landing
      const publicPaths = ['/', '/login', '/register', '/student/login', '/mentor/login', '/research', '/about'];
      if (!publicPaths.includes(window.location.pathname)) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
