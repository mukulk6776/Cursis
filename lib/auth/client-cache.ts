'use client';

import type {
  ActivePlanSummary,
  Employee,
  Meeting,
  NotificationItem,
  Project,
  Task,
  User,
  Workspace,
} from '@/lib/dashboard/types';

const SESSION_HINT_KEY = 'cursis_session_hint_v1';
const AUTH_HINT_COOKIE_NAME = 'cursis_authed';

export function hasAuthCookieHint(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    return document.cookie
      .split(';')
      .some((part) => part.trim().startsWith(`${AUTH_HINT_COOKIE_NAME}=1`));
  } catch {
    return false;
  }
}

function setAuthCookieHint(): void {
  if (typeof document === 'undefined') return;
  try {
    const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isCursisDomain = typeof window !== 'undefined' && window.location.hostname.endsWith('cursis.in');
    document.cookie = `${AUTH_HINT_COOKIE_NAME}=1; path=/; max-age=${7 * 24 * 60 * 60}; samesite=lax${isSecure ? '; secure' : ''}${isCursisDomain ? '; domain=.cursis.in' : ''}`;
  } catch {}
}

function clearAuthCookieHint(): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${AUTH_HINT_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;`;
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('cursis.in')) {
      document.cookie = `${AUTH_HINT_COOKIE_NAME}=; domain=.cursis.in; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0;`;
    }
  } catch {}
}
const DASHBOARD_BOOTSTRAP_KEY = 'cursis_dash_bootstrap_v1';
const HINT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface CachedSessionHint {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  workspaceId?: string;
  workspaceRole?: User['workspaceRole'];
  platformRole?: 'admin' | 'user';
  activePlan?: ActivePlanSummary | null;
  hasPaidAccess?: boolean;
  title?: string;
  department?: string;
  skills?: string[];
  planTier?: 'standard';
  cachedAt: number;
}

export interface CachedDashboardBootstrap {
  uid: string;
  user?: User;
  workspaces?: Workspace[];
  activeWorkspaceId?: string;
  tasks?: Task[];
  projects?: Project[];
  meetings?: Meeting[];
  employees?: Employee[];
  notifications?: NotificationItem[];
  cachedAt: number;
}

export interface SharedSessionResult {
  ok: boolean;
  status: number;
  suspended?: boolean;
  user?: any;
}

let inFlightSessionPromise: Promise<SharedSessionResult> | null = null;
let lastVerifiedAt = 0;
let lastSessionResult: SharedSessionResult | null = null;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

export function saveSessionHint(user: any): void {
  if (!canUseStorage() || !user?.email) return;
  try {
    const payload: CachedSessionHint = {
      uid: String(user.uid || user.id || ''),
      email: String(user.email || '').trim().toLowerCase(),
      displayName: String(user.displayName || user.name || user.email.split('@')[0] || 'Workspace Member'),
      photoURL: user.photoURL || user.avatar || null,
      workspaceId: user.workspaceId || undefined,
      workspaceRole: user.workspaceRole || user.role || undefined,
      platformRole: user.platformRole === 'admin' ? 'admin' : 'user',
      activePlan: user.activePlan ?? null,
      hasPaidAccess:
        typeof user.hasPaidAccess === 'boolean'
          ? user.hasPaidAccess
          : Boolean(user.activePlan && user.activePlan.status === 'active'),
      title: user.title,
      department: user.department,
      skills: Array.isArray(user.skills) ? user.skills.slice(0, 8) : undefined,
      planTier: user.planTier || 'standard',
      cachedAt: Date.now(),
    };
    localStorage.setItem(SESSION_HINT_KEY, JSON.stringify(payload));
    setAuthCookieHint();
  } catch {}
}

export function readSessionHint(): CachedSessionHint | null {
  if (!canUseStorage()) return null;
  try {
    const raw = localStorage.getItem(SESSION_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSessionHint;
    if (!parsed?.email || !parsed?.cachedAt) return null;
    if (Date.now() - parsed.cachedAt > HINT_MAX_AGE_MS) {
      localStorage.removeItem(SESSION_HINT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDashboardBootstrap(snapshot: Omit<CachedDashboardBootstrap, 'cachedAt'>): void {
  if (!canUseStorage() || !snapshot?.uid) return;
  try {
    const compact: CachedDashboardBootstrap = {
      uid: snapshot.uid,
      user: snapshot.user,
      workspaces: Array.isArray(snapshot.workspaces) ? snapshot.workspaces.slice(0, 12) : undefined,
      activeWorkspaceId: snapshot.activeWorkspaceId,
      tasks: Array.isArray(snapshot.tasks) ? snapshot.tasks.slice(0, 80) : undefined,
      projects: Array.isArray(snapshot.projects) ? snapshot.projects.slice(0, 30) : undefined,
      meetings: Array.isArray(snapshot.meetings) ? snapshot.meetings.slice(0, 40) : undefined,
      employees: Array.isArray(snapshot.employees) ? snapshot.employees.slice(0, 40) : undefined,
      notifications: Array.isArray(snapshot.notifications) ? snapshot.notifications.slice(0, 30) : undefined,
      cachedAt: Date.now(),
    };
    localStorage.setItem(DASHBOARD_BOOTSTRAP_KEY, JSON.stringify(compact));
  } catch {}
}

export function readDashboardBootstrap(expectedUid?: string): CachedDashboardBootstrap | null {
  if (!canUseStorage()) return null;
  try {
    const raw = localStorage.getItem(DASHBOARD_BOOTSTRAP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedDashboardBootstrap;
    if (!parsed?.uid || !parsed?.cachedAt) return null;
    if (Date.now() - parsed.cachedAt > HINT_MAX_AGE_MS) {
      localStorage.removeItem(DASHBOARD_BOOTSTRAP_KEY);
      return null;
    }
    if (expectedUid && parsed.uid !== expectedUid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearClientAuthCache(): void {
  inFlightSessionPromise = null;
  lastVerifiedAt = 0;
  lastSessionResult = null;
  clearAuthCookieHint();
  if (!canUseStorage()) return;
  try {
    localStorage.removeItem(SESSION_HINT_KEY);
    localStorage.removeItem(DASHBOARD_BOOTSTRAP_KEY);
    localStorage.removeItem('cursis_token');
  } catch {}
}

async function performSessionFetch(): Promise<SharedSessionResult> {
  const storedToken = canUseStorage() ? localStorage.getItem('cursis_token') : null;
  const headers: Record<string, string> = {};
  if (storedToken) {
    headers['Authorization'] = `Bearer ${storedToken}`;
  }

  let res = await fetch('/api/auth/session', {
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  // Attempt cookie recovery once if local signed token exists but cookie was absent
  if (!res.ok && res.status !== 403 && storedToken && storedToken.startsWith('cursis_usr_')) {
    try {
      const reAuthRes = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ idToken: storedToken }),
      });
      if (reAuthRes.ok) {
        res = await fetch('/api/auth/session', {
          headers,
          credentials: 'include',
          cache: 'no-store',
        });
      }
    } catch {}
  }

  const data = await res.json().catch(() => ({}));
  if (res.status === 403) {
    clearClientAuthCache();
    return { ok: false, status: 403, suspended: Boolean(data?.suspended) };
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearClientAuthCache();
    }
    return { ok: false, status: res.status };
  }

  const user = data?.data?.user || data?.user || null;
  if (user) {
    saveSessionHint(user);
    return { ok: true, status: 200, user };
  }

  return { ok: false, status: 401 };
}

/**
 * Deduplicates concurrent /api/auth/session calls across layout, nav, footer, and dashboard context.
 */
export function fetchSessionShared(options?: {
  forceFresh?: boolean;
  maxAgeMs?: number;
}): Promise<SharedSessionResult> {
  const maxAge = options?.maxAgeMs ?? 5000;
  if (!options?.forceFresh && lastSessionResult?.ok && Date.now() - lastVerifiedAt < maxAge) {
    return Promise.resolve(lastSessionResult);
  }
  if (!options?.forceFresh && inFlightSessionPromise) {
    return inFlightSessionPromise;
  }

  inFlightSessionPromise = performSessionFetch()
    .then((result) => {
      if (result.ok) {
        lastSessionResult = result;
        lastVerifiedAt = Date.now();
      }
      return result;
    })
    .finally(() => {
      inFlightSessionPromise = null;
    });

  return inFlightSessionPromise;
}
