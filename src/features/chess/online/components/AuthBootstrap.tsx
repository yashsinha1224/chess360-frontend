'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { setStoredToken, setAuthError, consumePostLoginRedirect } from '@/lib/authToken';

/**
 * The Go backend's OAuth callback always redirects to FRONTEND_URL (the
 * site root) with ?token=... or ?error=... — it has no idea which page
 * (/online, /puzzle) the user actually started the login flow from.
 *
 * This component is mounted once at the app root, so it catches the token
 * no matter which page the redirect lands on, stores it, then sends the
 * user back to wherever `login()` remembered they came from.
 */
export function AuthBootstrap() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const urlError = params.get('error');

    if (!urlToken && !urlError) return;

    if (urlToken) setStoredToken(urlToken);
    if (urlError) setAuthError(urlError);

    const dest = consumePostLoginRedirect() ?? window.location.pathname;
    router.replace(dest);
  }, [router]);

  return null;
}
