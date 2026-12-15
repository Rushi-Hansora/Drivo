'use client';

import { useRouter } from 'next/navigation';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { apiFetch, configureApiAuthBridge } from '@/lib/api/client';
import type { AuthTokenResponse, AuthUser } from './types';

interface AuthContextValue {
  user: AuthUser | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  devLogin: (role: AuthUser['role']) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const AUTH_CHANNEL_NAME = 'drivo-auth';

let inFlightRefresh: Promise<AuthTokenResponse> | null = null;
let initialRestorePromise: Promise<AuthTokenResponse | null> | null = null;

async function callRefreshEndpoint(): Promise<AuthTokenResponse> {
  const { data } = await apiFetch<AuthTokenResponse>('/auth/refresh', {
    method: 'POST',
    skipAuth: true,
    skipAuthRetry: true,
    suppressAuthRedirect: true,
    skipGlobalLoader: true,
  });
  return data;
}

export function refreshSessionSingleFlight(): Promise<AuthTokenResponse> {
  if (!inFlightRefresh) {
    const run = (): Promise<AuthTokenResponse> => callRefreshEndpoint();
    const execute = async (): Promise<AuthTokenResponse> => {
      if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
        return await navigator.locks.request('drivo-auth-refresh', run);
      }
      return run();
    };

    const activePromise = execute().finally(() => {
      inFlightRefresh = null;
    });
    inFlightRefresh = activePromise;
    return activePromise;
  }
  return inFlightRefresh;
}

function restoreInitialSessionOnce(): Promise<AuthTokenResponse | null> {
  if (!initialRestorePromise) {
    initialRestorePromise = refreshSessionSingleFlight().catch(() => null);
  }
  return initialRestorePromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  // Access token stays strictly in memory (never localStorage, sessionStorage, or cookies).
  const accessTokenRef = useRef<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const clearLocalAuth = useCallback(() => {
    accessTokenRef.current = null;
    setUser(null);
  }, []);

  const broadcastLogout = useCallback(() => {
    channelRef.current?.postMessage({ type: 'LOGOUT' });
  }, []);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const result = await refreshSessionSingleFlight();
      accessTokenRef.current = result.accessToken;
      setUser(result.user);
      return result.accessToken;
    } catch {
      clearLocalAuth();
      return null;
    }
  }, [clearLocalAuth]);

  const handleSessionEnded = useCallback(() => {
    clearLocalAuth();
    initialRestorePromise = null;
    if (
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/session-expired')
    ) {
      router.replace('/session-expired');
    }
  }, [clearLocalAuth, router]);

  const handleReauthRequired = useCallback(() => {
    if (typeof window !== 'undefined') {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?reason=reauth&next=${encodeURIComponent(next)}`);
    }
  }, [router]);

  useEffect(() => {
    configureApiAuthBridge({
      getAccessToken: () => accessTokenRef.current,
      refreshAccessToken,
      onSessionEnded: handleSessionEnded,
      onReauthRequired: handleReauthRequired,
    });
  }, [handleReauthRequired, handleSessionEnded, refreshAccessToken]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === 'LOGOUT') {
          clearLocalAuth();
          router.replace('/login?reason=logged_out');
        }
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
    return undefined;
  }, [clearLocalAuth, router]);

  // Silent restore once on app start (React Strict Mode safe: single initial promise)
  useEffect(() => {
    let active = true;
    (async () => {
      const result = await restoreInitialSessionOnce();
      if (!active) {
        return;
      }
      if (result) {
        accessTokenRef.current = result.accessToken;
        setUser(result.user);
      } else {
        accessTokenRef.current = null;
        setUser(null);
      }
      setIsInitializing(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const { data } = await apiFetch<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
      skipAuthRetry: true,
      suppressAuthRedirect: true,
    });
    accessTokenRef.current = data.accessToken;
    initialRestorePromise = Promise.resolve(data);
    setUser(data.user);
    return data.user;
  }, []);

  const devLogin = useCallback(async (role: AuthUser['role']): Promise<AuthUser> => {
    const { data } = await apiFetch<AuthTokenResponse>('/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
      skipAuth: true,
      skipAuthRetry: true,
      suppressAuthRedirect: true,
    });
    accessTokenRef.current = data.accessToken;
    initialRestorePromise = Promise.resolve(data);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch<void>('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        skipAuthRetry: true,
        suppressAuthRedirect: true,
      });
    } finally {
      clearLocalAuth();
      initialRestorePromise = null;
      broadcastLogout();
      router.push('/login?reason=logged_out');
    }
  }, [broadcastLogout, clearLocalAuth, router]);

  const logoutAll = useCallback(async () => {
    try {
      await apiFetch<void>('/auth/logout-all', {
        method: 'POST',
        suppressAuthRedirect: true,
      });
    } finally {
      clearLocalAuth();
      initialRestorePromise = null;
      broadcastLogout();
      router.push('/login?reason=logged_out');
    }
  }, [broadcastLogout, clearLocalAuth, router]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const { data } = await apiFetch<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      return null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isInitializing,
        isAuthenticated: user !== null,
        login,
        devLogin,
        logout,
        logoutAll,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
