import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAccessToken, setAccessToken } from '@/lib/api';
import type { AuthRole, AuthUser } from '@/types/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (params: { email: string; password: string; role: AuthRole }) => Promise<AuthUser>;
  register: (params: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    timeZone?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (params: { email: string; password: string; role: AuthRole }) => {
      const res = await api.post('/auth/login', params);
      const { accessToken, user: loggedInUser } = res.data.data as {
        accessToken: string;
        user: AuthUser;
      };
      setAccessToken(accessToken);
      setUser(loggedInUser);
      return loggedInUser;
    },
    [],
  );

  const register = useCallback(
    async (params: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      timeZone?: string;
    }) => {
      const res = await api.post('/auth/register', params);
      const { accessToken, user: createdUser } = res.data.data as {
        accessToken: string;
        user: AuthUser;
      };
      setAccessToken(accessToken);
      setUser(createdUser);
      return createdUser;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
