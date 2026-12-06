'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { fetchSessionShared, readSessionHint } from '@/lib/auth/client-cache';

export default function WorkspaceFooterLink() {
  const [authenticated, setAuthenticated] = useState(false);

  useLayoutEffect(() => {
    if (readSessionHint() || (typeof window !== 'undefined' && localStorage.getItem('cursis_token'))) {
      setAuthenticated(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSessionShared({ maxAgeMs: 30_000 })
      .then((res) => {
        if (!active) return;
        if (res.ok && res.user) {
          setAuthenticated(true);
        } else if (res.status === 401 || res.status === 403) {
          setAuthenticated(false);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return <Link prefetch={false} href={authenticated ? '/dashboard' : '/login'} className="lp-footer-link">{authenticated ? 'Open Workspace' : 'Sign In'}</Link>;
}
