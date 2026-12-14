'use client';

import React, { useEffect, useState } from 'react';
import { DashboardProvider } from '@/lib/dashboard/DashboardContext';
import DashboardShell from '@/components/dashboard/DashboardShell';
import { WorkHubProvider } from '@/lib/work-hub/WorkHubContext';
import {
  clearClientAuthCache,
  fetchSessionShared,
  hasAuthCookieHint,
  readSessionHint,
} from '@/lib/auth/client-cache';
import '@/styles/dashboard.css';

type AccessState = 'checking' | 'allowed';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [accessState, setAccessState] = useState<AccessState>(() => {
    const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('cursis_token'));
    return readSessionHint() || hasAuthCookieHint() || hasToken ? 'allowed' : 'checking';
  });

  useEffect(() => {
    let isMounted = true;

    async function verifyAuth() {
      try {
        const res = await fetchSessionShared({ maxAgeMs: 15_000 });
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

        setAccessState('allowed');
      } catch (err) {
        console.warn('Auth verification notice:', err);
        if (isMounted && !readSessionHint()) {
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/dashboard';
          window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
        }
      }
    }

    verifyAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  if (accessState === 'checking') {
    return (
      <div
        className="cursis-dashboard-root"
        style={{
          minHeight: '100vh',
          display: 'grid',
          gridTemplateColumns: '240px 1fr',
          background: 'var(--c-bg, #F6F5F1)',
        }}
        aria-busy="true"
        aria-label="Loading workspace"
      >
        <div
          style={{
            borderRight: '1px solid var(--border-color, #E6E2D8)',
            background: 'var(--surface-sidebar, #FBFAF7)',
            padding: '20px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ height: 32, borderRadius: 8, background: 'var(--c-bg-secondary, #EAE6DC)', opacity: 0.7 }} />
          <div style={{ height: 28, borderRadius: 6, background: 'var(--c-bg-subtle, #F1EFE9)', width: '85%' }} />
          <div style={{ height: 28, borderRadius: 6, background: 'var(--c-bg-subtle, #F1EFE9)', width: '75%' }} />
          <div style={{ height: 28, borderRadius: 6, background: 'var(--c-bg-subtle, #F1EFE9)', width: '90%' }} />
          <div style={{ height: 28, borderRadius: 6, background: 'var(--c-bg-subtle, #F1EFE9)', width: '70%' }} />
        </div>
        <div style={{ padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ height: 48, borderRadius: 10, background: 'var(--surface-card, #FFFFFF)', border: '1px solid var(--border-color, #E6E2D8)' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px' }}>
            <div style={{ height: 108, borderRadius: 10, background: 'var(--surface-card, #FFFFFF)', border: '1px solid var(--border-color, #E6E2D8)' }} />
            <div style={{ height: 108, borderRadius: 10, background: 'var(--surface-card, #FFFFFF)', border: '1px solid var(--border-color, #E6E2D8)' }} />
            <div style={{ height: 108, borderRadius: 10, background: 'var(--surface-card, #FFFFFF)', border: '1px solid var(--border-color, #E6E2D8)' }} />
          </div>
          <div style={{ height: 260, borderRadius: 10, background: 'var(--surface-card, #FFFFFF)', border: '1px solid var(--border-color, #E6E2D8)' }} />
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
