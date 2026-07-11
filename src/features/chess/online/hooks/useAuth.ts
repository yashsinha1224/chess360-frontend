'use client';
import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, clearStoredToken, setPostLoginRedirect, consumeAuthError } from '@/lib/authToken';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export function useAuth() {
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthErrorState] = useState<string | null>(null);

  // Token capture off the URL happens once, at the app root (AuthBootstrap) —
  // by the time any page mounts, it's already in storage (or it isn't).
  useEffect(() => {
    setToken(getStoredToken());
    setAuthErrorState(consumeAuthError());
    setAuthChecked(true);
  }, []);

  const login = useCallback(() => {
    setPostLoginRedirect(window.location.pathname);
    window.location.href = `${API_URL}/auth/google/login`;
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
  }, []);

  return { token, authChecked, authError, login, logout };
}
