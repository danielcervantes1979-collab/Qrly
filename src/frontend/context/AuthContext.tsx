import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserProfile } from '../../shared/types.ts';
import { apiClient, setAccessToken } from '../services/api.ts';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  newlyIssuedApiKey: string | null;
  clearNewlyIssuedApiKey: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    regimenFiscal?: string;
    rfc?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [newlyIssuedApiKey, setNewlyIssuedApiKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .tryRestoreSession()
      .then((restored) => {
        if (active && restored) {
          setUser(restored);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.login({ email, password });
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      regimenFiscal?: string;
      rfc?: string;
    }) => {
      const res = await apiClient.register(payload);
      setUser(res.user);
      if (res.initialApiKey?.rawKey) {
        setNewlyIssuedApiKey(res.initialApiKey.rawKey);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
      setNewlyIssuedApiKey(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await apiClient.getProfile();
    setUser(res.user);
  }, []);

  const clearNewlyIssuedApiKey = useCallback(() => {
    setNewlyIssuedApiKey(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        newlyIssuedApiKey,
        clearNewlyIssuedApiKey,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
