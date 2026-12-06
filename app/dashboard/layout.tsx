'use client';

import React, { useEffect } from 'react';
import { DashboardProvider } from '@/lib/dashboard/DashboardContext';
import DashboardShell from '@/components/dashboard/DashboardShell';
import { WorkHubProvider } from '@/lib/work-hub/WorkHubContext';
import { clearClientAuthCache, fetchSessionShared } from '@/lib/auth/client-cache';
import '@/styles/dashboard.css';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    let isMounted = true;

    async function verifyAuth() {
      try {
        const res = await fetchSessionShared({ maxAgeMs: 5000 });
        if (!isMounted) return;

        if (res.status === 403) {
          clearClientAuthCache();
          await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
          window.location.href = res.suspended ? '/login?suspended=true' : '/login';
          return;
        }

        if (!res.ok) {
          clearClientAuthCache();
          await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/dashboard';
          window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
        }
      } catch (err) {
        console.warn('Auth verification notice:', err);
      }
    }

    verifyAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <DashboardProvider>
      <WorkHubProvider><DashboardShell>{children}</DashboardShell></WorkHubProvider>
    </DashboardProvider>
  );
}
