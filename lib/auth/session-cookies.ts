import type { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'cursis_session';
export const AUTH_HINT_COOKIE_NAME = 'cursis_authed';

export interface CookieStoreLike {
  set: (name: string, value: string, options: Record<string, unknown>) => void;
  delete?: (name: string) => void;
}

export function isCursisHostDomain(host: string): boolean {
  return (host || '').toLowerCase().includes('cursis.in');
}

export function buildAuthCookieOptions(
  maxAgeSeconds: number,
  httpOnly: boolean,
  isCursisDomain: boolean
) {
  return {
    maxAge: maxAgeSeconds,
    httpOnly,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    sameSite: 'lax' as const,
    ...(isCursisDomain ? { domain: '.cursis.in' } : {}),
  };
}

export function buildExpiredCookieOptions(httpOnly: boolean, isCursisDomain: boolean) {
  return {
    ...buildAuthCookieOptions(0, httpOnly, isCursisDomain),
    expires: new Date(0),
  };
}

export function setAuthCookiesOnResponse(
  response: NextResponse,
  sessionToken: string,
  maxAgeSeconds: number,
  isCursisDomain: boolean,
  cookieStore?: CookieStoreLike | null
): void {
  const sessionOpts = buildAuthCookieOptions(maxAgeSeconds, true, isCursisDomain);
  const hintOpts = buildAuthCookieOptions(maxAgeSeconds, false, isCursisDomain);
  if (cookieStore) {
    try {
      cookieStore.set(SESSION_COOKIE_NAME, sessionToken, sessionOpts);
      cookieStore.set(AUTH_HINT_COOKIE_NAME, '1', hintOpts);
    } catch {
      // Fallback to response cookies below.
    }
  }
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionOpts);
  response.cookies.set(AUTH_HINT_COOKIE_NAME, '1', hintOpts);
}

export function clearAuthCookiesOnResponse(
  response: NextResponse,
  isCursisDomain: boolean,
  cookieStore?: CookieStoreLike | null
): void {
  const expiredSession = buildExpiredCookieOptions(true, isCursisDomain);
  const expiredHint = buildExpiredCookieOptions(false, isCursisDomain);
  if (cookieStore) {
    try {
      cookieStore.delete?.(SESSION_COOKIE_NAME);
      cookieStore.set(SESSION_COOKIE_NAME, '', expiredSession);
      cookieStore.delete?.(AUTH_HINT_COOKIE_NAME);
      cookieStore.set(AUTH_HINT_COOKIE_NAME, '', expiredHint);
    } catch {
      // Fallback to response cookies below.
    }
  }
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.set(SESSION_COOKIE_NAME, '', expiredSession);
  response.cookies.delete(AUTH_HINT_COOKIE_NAME);
  response.cookies.set(AUTH_HINT_COOKIE_NAME, '', expiredHint);
}
