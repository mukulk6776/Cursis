'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { fetchSessionShared, readSessionHint } from '@/lib/auth/client-cache';

export default function WorkspaceFooterLink() {
  const [authenticated, setAuthenticated] = useState(false);
  const [hasPaidAccess, setHasPaidAccess] = useState(false);

  useLayoutEffect(() => {
    const hint = readSessionHint();
    if (hint) {
      setAuthenticated(true);
      setHasPaidAccess(Boolean(hint.hasPaidAccess || hint.activePlan?.status === 'active'));
    } else if (typeof window !== 'undefined' && localStorage.getItem('cursis_token')) {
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
          setHasPaidAccess(Boolean(res.user.hasPaidAccess || res.user.activePlan?.status === 'active'));
        } else if (res.status === 401 || res.status === 403) {
          setAuthenticated(false);
          setHasPaidAccess(false);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  if (!authenticated) {
    return <Link prefetch={false} href="/login" className="lp-footer-link">Sign In</Link>;
  }
  return (
    <Link prefetch={false} href={hasPaidAccess ? '/dashboard' : '/pay?plan=pro&required=1'} className="lp-footer-link">
      {hasPaidAccess ? 'Open Workspace' : 'Activate Plan'}
    </Link>
  );
}
