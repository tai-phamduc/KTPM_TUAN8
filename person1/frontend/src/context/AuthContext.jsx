import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import API from '../api/config';

const AuthContext = createContext(null);

function normalizeAuthPayload(payload, usernameFallback = '') {
  return {
    userId: payload.userId,
    username: payload.username || usernameFallback,
    fullName: payload.fullName,
    token: payload.token,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const bootstrapAuth = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setInitializing(false);
        return;
      }

      try {
        const response = await axios.get(`${API.AUTH}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser({ ...response.data, token });
      } catch (error) {
        localStorage.removeItem('token');
        setUser(null);
      } finally {
        setInitializing(false);
      }
    };

    bootstrapAuth();
  }, []);

  const login = async (username, password) => {
    const response = await axios.post(`${API.AUTH}/auth/login`, { username, password });
    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Login failed');
    }

    const authUser = normalizeAuthPayload(response.data, username);
    localStorage.setItem('token', authUser.token);
    setUser(authUser);
    return authUser;
  };

  const register = async (username, password, fullName) => {
    const response = await axios.post(`${API.AUTH}/auth/register`, {
      username,
      password,
      fullName,
    });
    if (!response.data?.success) {
      throw new Error(response.data?.message || 'Register failed');
    }

    const authUser = normalizeAuthPayload(response.data, username);
    localStorage.setItem('token', authUser.token);
    setUser(authUser);
    return authUser;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      initializing,
      login,
      register,
      logout,
    }),
    [user, initializing],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
