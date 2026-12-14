'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { clearClientAuthCache, fetchSessionShared, hasAuthCookieHint, readSessionHint } from '@/lib/auth/client-cache';

export default function WorkspaceFooterLink() {
  const [authenticated, setAuthenticated] = useState(false);

  useLayoutEffect(() => {
    const hint = readSessionHint();
    if (hint || hasAuthCookieHint() || (typeof window !== 'undefined' && localStorage.getItem('cursis_token'))) {
      setAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSessionShared({ maxAgeMs: 60_000 })
      .then((res) => {
        if (!active) return;
        if (res.ok && res.user) {
          setAuthenticated(true);
        } else if (res.status === 401 || res.status === 403) {
          clearClientAuthCache();
          setAuthenticated(false);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  if (!authenticated) {
    return <Link prefetch={false} href="/login" className="lp-footer-link">Sign In</Link>;
  }
  return (
    <Link prefetch={false} href="/dashboard" className="lp-footer-link">
      Open Workspace
    </Link>
  );
}
