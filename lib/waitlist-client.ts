'use client';

const DEVICE_ID_KEY = 'cursis_waitlist_device_id';
const JOINED_KEY = 'cursis_free_waitlist_joined';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign'] as const;

export function getOrCreateWaitlistDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return '';
  }
}

export function readLocalWaitlistJoined(): { position?: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(JOINED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      position: typeof parsed.position === 'number' ? parsed.position : undefined,
    };
  } catch {
    return null;
  }
}

export function saveLocalWaitlistJoined(position?: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      JOINED_KEY,
      JSON.stringify({
        ...(typeof position === 'number' ? { position } : {}),
        savedAt: Date.now(),
      })
    );
  } catch {}
}

export function readAndPersistUtmParams(): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof window === 'undefined') return result;

  try {
    const current = new URLSearchParams(window.location.search);
    for (const key of UTM_KEYS) {
      const fromUrl = current.get(key);
      if (fromUrl) {
        sessionStorage.setItem(`cursis_waitlist_${key}`, fromUrl);
        result[key] = fromUrl;
      } else {
        const stored = sessionStorage.getItem(`cursis_waitlist_${key}`);
        if (stored) result[key] = stored;
      }
    }
  } catch {}

  return result;
}

export function buildWaitlistHref(options?: {
  from?: string;
  email?: string;
  alreadyReserved?: boolean;
  position?: number;
}): string {
  const utm = readAndPersistUtmParams();
  const params = new URLSearchParams();

  if (options?.alreadyReserved) {
    if (typeof options.position === 'number') {
      params.set('pos', String(options.position));
    }
    params.set('already', '1');
    if (utm.utm_source) params.set('utm_source', utm.utm_source);
    return `/waitlist/joined?${params.toString()}`;
  }

  for (const key of UTM_KEYS) {
    if (utm[key]) params.set(key, utm[key]);
  }
  if (options?.email && options.email !== 'user@cursis.io') {
    params.set('email', options.email);
  }
  if (options?.from) {
    params.set('from', options.from);
  }
  const qs = params.toString();
  return qs ? `/waitlist?${qs}` : '/waitlist';
}
