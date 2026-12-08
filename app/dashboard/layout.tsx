'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardProvider } from '@/lib/dashboard/DashboardContext';
import DashboardShell from '@/components/dashboard/DashboardShell';
import { WorkHubProvider } from '@/lib/work-hub/WorkHubContext';
import { clearClientAuthCache, fetchSessionShared, readSessionHint } from '@/lib/auth/client-cache';
import { PLAN_CATALOG } from '@/lib/plans';
import { BRAND_NAME } from '@/lib/site';
import '@/styles/dashboard.css';

type AccessState = 'checking' | 'allowed' | 'payment_required';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [accessState, setAccessState] = useState<AccessState>(() => {
    const hint = readSessionHint();
    if (hint && (hint.hasPaidAccess || hint.activePlan?.status === 'active')) {
      return 'allowed';
    }
    return 'checking';
  });
  const [userEmail, setUserEmail] = useState<string>('');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    const handleRevoked = () => {
      if (isMounted) setAccessState('payment_required');
    };
    window.addEventListener('cursis:paid-access-revoked', handleRevoked);

    async function verifyAuth() {
      try {
        const res = await fetchSessionShared({ forceFresh: true });
        if (!isMounted) return;

        if (res.status === 403) {
          clearClientAuthCache();
          await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
          window.location.href = res.suspended ? '/login?suspended=true' : '/login';
          return;
        }

        if (!res.ok || !res.user) {
          clearClientAuthCache();
          await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/dashboard';
          window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
          return;
        }

        const u = res.user;
        setUserEmail(u.email || '');
        setIsAdmin(u.platformRole === 'admin');

        const paid = Boolean(u.hasPaidAccess || (u.activePlan && u.activePlan.status === 'active'));
        setAccessState(paid ? 'allowed' : 'payment_required');
      } catch (err) {
        console.warn('Auth verification notice:', err);
        if (isMounted) {
          setAccessState((prev) => (prev === 'allowed' ? prev : 'payment_required'));
        }
      }
    }

    verifyAuth();

    return () => {
      isMounted = false;
      window.removeEventListener('cursis:paid-access-revoked', handleRevoked);
    };
  }, []);

  const handleSignOut = async () => {
    const { signOutUser } = await import('@/lib/auth/firebase');
    await signOutUser('/login');
  };

  if (accessState === 'checking') {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--c-bg, #FAF6EE)',
          color: 'var(--text-secondary, #57534E)',
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        Verifying workspace subscription…
      </div>
    );
  }

  if (accessState === 'payment_required') {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--c-bg, #FAF6EE)',
          color: 'var(--text-primary, #0A0A0A)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '720px',
            background: 'var(--surface-card, #FFFFFF)',
            border: '1px solid var(--border-color, #E5E7EB)',
            borderRadius: '16px',
            padding: '32px 28px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <Link href="/" style={{ fontSize: '17px', fontWeight: 800, color: 'inherit', textDecoration: 'none' }}>
              {BRAND_NAME}
            </Link>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isAdmin && (
                <Link href="/admin" className="btn btn-secondary btn-sm">
                  Admin Console
                </Link>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
                Sign Out
              </button>
            </div>
          </div>

          <h1 style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 8px' }}>
            A paid plan is required to access {BRAND_NAME}
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary, #57534E)', margin: '0 0 24px', lineHeight: 1.55 }}>
            {userEmail ? (
              <>Signed in as <strong>{userEmail}</strong>. Activate Starter or Pro to unlock your workspace and team tools.</>
            ) : (
              'Activate Starter or Pro to unlock your workspace and team tools.'
            )}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '22px' }}>
            <div style={{ border: '1px solid var(--border-color, #E5E7EB)', borderRadius: '12px', padding: '18px' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>Starter</div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginBottom: '6px' }}>
                ${PLAN_CATALOG.starter.priceUsd}<span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}> / mo</span>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '0 0 14px' }}>
                Up to 6 members, 10 projects, Ordis in your workspace, tasks, calendar &amp; CRM.
              </p>
              <Link href="/pay?plan=starter&required=1" className="btn btn-secondary btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
                Choose Starter →
              </Link>
            </div>

            <div style={{ border: '1.5px solid #FF5500', borderRadius: '12px', padding: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '14px', fontWeight: 700 }}>Pro</span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#FF5500' }}>Recommended</span>
              </div>
              <div style={{ fontSize: '26px', fontWeight: 800, marginBottom: '6px' }}>
                ${PLAN_CATALOG.pro.priceUsd}<span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}> / mo</span>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '0 0 14px' }}>
                Up to 10 members, unlimited projects &amp; tasks, unlimited Ordis AI &amp; My Day.
              </p>
              <Link href="/pay?plan=pro&required=1" className="btn btn-primary btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
                Choose Pro →
              </Link>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
            <span>Need Business for 100+ seats? <Link href="/contact?plan=business" style={{ color: '#FF5500', fontWeight: 600 }}>Contact Sales</Link></span>
            <Link href="/pricing" style={{ color: 'inherit', textDecoration: 'underline' }}>Compare plan details</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardProvider>
      <WorkHubProvider><DashboardShell>{children}</DashboardShell></WorkHubProvider>
    </DashboardProvider>
  );
}
