'use client';

import React, { useEffect, useState } from 'react';
import { DashboardProvider } from '@/lib/dashboard/DashboardContext';
import DashboardShell from '@/components/dashboard/DashboardShell';
import { WorkHubProvider } from '@/lib/work-hub/WorkHubContext';
import { clearClientAuthCache, fetchSessionShared, readSessionHint } from '@/lib/auth/client-cache';
import '@/styles/dashboard.css';

type AccessState = 'checking' | 'allowed';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [accessState, setAccessState] = useState<AccessState>(() => {
    return readSessionHint() ? 'allowed' : 'checking';
  });

  useEffect(() => {
    let isMounted = true;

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
        Loading workspace…
      </div>
    );
  }

  return (
    <DashboardProvider>
      <WorkHubProvider><DashboardShell>{children}</DashboardShell></WorkHubProvider>
    </DashboardProvider>
  );
}
