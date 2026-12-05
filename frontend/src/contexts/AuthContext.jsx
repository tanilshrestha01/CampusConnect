import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from '../services/apiClient';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [setupStatus, setSetupStatus] = useState({
    databaseConnected: true,
    setupRequired: false,
  });
  const { setTheme } = useTheme();

  const fetchSetupStatus = useCallback(async () => {
    try {
      const data = await apiRequest('/api/v1/auth/setup-status', { skipAuthRetry: true });
      setSetupStatus({
        databaseConnected: Boolean(data?.databaseConnected),
        setupRequired: Boolean(data?.setupRequired),
      });
      return data;
    } catch {
      setSetupStatus({ databaseConnected: false, setupRequired: false });
      return null;
    }
  }, []);

  const restoreSession = useCallback(async () => {
    setLoading(true);
    try {
      await fetchSetupStatus();
      const data = await apiRequest('/api/v1/auth/refresh', {
        method: 'POST',
        body: {},
        skipAuthRetry: true,
      });
      if (data?.accessToken && data?.user) {
        setAccessToken(data.accessToken);
        setUser(data.user);
        if (data.user.profile?.themePreference && data.user.profile.themePreference !== 'system') {
          setTheme(data.user.profile.themePreference);
        }
      } else {
        setAccessToken(null);
        setUser(null);
      }
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [fetchSetupStatus, setTheme]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = async ({ email, password, rememberMe = true }) => {
    const data = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password, rememberMe },
      skipAuthRetry: true,
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
    if (data.user?.profile?.themePreference && data.user.profile.themePreference !== 'system') {
      setTheme(data.user.profile.themePreference);
    }
    return data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST', body: {}, skipAuthRetry: true });
    } catch {
      // Ignore logout network issues
    }
    setAccessToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    const data = await apiRequest('/api/v1/auth/me');
    if (data?.user) setUser(data.user);
    return data?.user;
  };

  const hasPermission = (code) => {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return Array.isArray(user.permissions) && user.permissions.includes(code);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setupStatus,
        fetchSetupStatus,
        login,
        logout,
        refreshUser,
        setUser,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
