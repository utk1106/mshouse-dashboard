import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  setLogoutCallback,
} from '../api/client';
import { AuthAPI } from '../api/endpoints';
import type { OwnerResponse } from '../api/types';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  owner: OwnerResponse | null;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    owner: null,
    error: null,
  });

  const doLogout = useCallback(async () => {
    try {
      const rt = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      if (rt) await AuthAPI.logout(rt);
    } catch {}
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    setState({ isAuthenticated: false, isLoading: false, owner: null, error: null });
  }, []);

  // Register logout callback before making any API calls (interceptor uses it)
  useEffect(() => {
    setLogoutCallback(doLogout);
  }, [doLogout]);

  // Restore session on startup — the axios interceptor transparently refreshes
  // the access token if it's expired, so we just call /auth/me
  useEffect(() => {
    (async () => {
      try {
        const accessToken = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
        if (!accessToken) {
          setState(s => ({ ...s, isLoading: false }));
          return;
        }
        const { data: owner } = await AuthAPI.me();
        setState({ isAuthenticated: true, isLoading: false, owner, error: null });
      } catch {
        // Access token expired + refresh failed → interceptor already cleared tokens
        await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
        setState({ isAuthenticated: false, isLoading: false, owner: null, error: null });
      }
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setState(s => ({ ...s, isLoading: true, error: null }));
    try {
      const { data: tokens } = await AuthAPI.login(email, password);
      await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.access_token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refresh_token);
      const { data: owner } = await AuthAPI.me();
      setState({ isAuthenticated: true, isLoading: false, owner, error: null });
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } };
      const msg = e?.response?.data?.detail ?? 'Login failed. Check your credentials.';
      setState(s => ({ ...s, isLoading: false, error: msg }));
      throw err;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout: doLogout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
