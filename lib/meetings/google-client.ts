'use client';

export interface GoogleCalendarClientStatus {
  configured: boolean;
  connected: boolean;
  googleEmail?: string | null;
  hasClientId?: boolean;
  hasClientSecret?: boolean;
  redirectUri?: string | null;
  authError?: string | null;
  statusCode?: number;
}

export interface GenerateGoogleMeetResult {
  ok: boolean;
  meetingUrl?: string;
  googleEventId?: string;
  googleEmail?: string | null;
  code?: string;
  error?: string;
  status?: GoogleCalendarClientStatus;
}

function getBearerHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const token = localStorage.getItem('cursis_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function fetchGoogleCalendarStatus(
  workspaceId?: string
): Promise<GoogleCalendarClientStatus> {
  try {
    const qs = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    const res = await fetch(`/api/integrations/google-calendar/status${qs}`, {
      method: 'GET',
      credentials: 'include',
      headers: getBearerHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        configured: false,
        connected: false,
        googleEmail: null,
        statusCode: res.status,
        authError: data?.error || `Google Calendar status check failed (HTTP ${res.status}).`,
      };
    }
    return {
      configured: Boolean(data?.configured),
      connected: Boolean(data?.connected),
      googleEmail: data?.googleEmail || null,
      hasClientId: typeof data?.hasClientId === 'boolean' ? data.hasClientId : undefined,
      hasClientSecret: typeof data?.hasClientSecret === 'boolean' ? data.hasClientSecret : undefined,
      redirectUri: typeof data?.redirectUri === 'string' ? data.redirectUri : null,
      authError: null,
      statusCode: res.status,
    };
  } catch {
    return {
      configured: false,
      connected: false,
      googleEmail: null,
      authError: 'Network error checking Google Calendar status.',
    };
  }
}

export function buildGoogleCalendarRedirectUrl(workspaceId?: string, returnTo?: string): string {
  const params = new URLSearchParams({ popup: '0' });
  if (workspaceId) params.set('workspaceId', workspaceId);
  const targetPath =
    returnTo || (typeof window !== 'undefined' ? window.location.pathname : '/dashboard');
  if (targetPath) params.set('returnTo', targetPath);
  return `/api/integrations/google-calendar/connect?${params.toString()}`;
}

export async function disconnectGoogleCalendar(workspaceId?: string): Promise<boolean> {
  try {
    const qs = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
    const res = await fetch(`/api/integrations/google-calendar/status${qs}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getBearerHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function requestGoogleMeetLink(input: {
  title?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  agenda?: string;
  workspaceId?: string;
}): Promise<GenerateGoogleMeetResult> {
  let timeZone = 'UTC';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {}

  try {
    const res = await fetch('/api/meetings/generate-meet-link', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getBearerHeaders(),
      },
      body: JSON.stringify({
        ...input,
        timeZone,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.meetingUrl) {
      return {
        ok: false,
        code: data?.details?.code,
        error: data?.error || 'Could not generate a Google Meet link.',
      };
    }

    return {
      ok: true,
      meetingUrl: data.meetingUrl,
      googleEventId: data.googleEventId,
      googleEmail: data.googleEmail || null,
    };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'Network error contacting Google Meet generator.',
    };
  }
}

/**
 * Starts the Google Calendar OAuth flow in a popup synchronously opened on user click.
 */
export async function connectGoogleCalendarPopup(workspaceId?: string): Promise<{
  ok: boolean;
  googleEmail?: string | null;
  code?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Browser window unavailable.' };
  }

  const startedAt = Date.now();
  try {
    localStorage.removeItem('cursis_gcal_oauth_result');
  } catch {}

  // Open popup synchronously inside user click gesture so browsers don't block it.
  const popup = window.open(
    'about:blank',
    'cursis_gcal_oauth',
    'width=540,height=660,left=120,top=80,resizable=yes,scrollbars=yes'
  );

  if (!popup) {
    return {
      ok: false,
      code: 'POPUP_BLOCKED',
      error: 'Popup was blocked by your browser. Allow popups or use "Connect in this tab".',
    };
  }

  let authUrl = '';
  try {
    const res = await fetch('/api/integrations/google-calendar/connect', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getBearerHeaders(),
      },
      body: JSON.stringify({
        workspaceId: workspaceId || '',
        popup: true,
        returnTo: window.location.pathname || '/dashboard',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.authUrl) {
      try { popup.close(); } catch {}
      return {
        ok: false,
        code: data?.details?.code,
        error: data?.error || 'Google Calendar connection could not be started.',
      };
    }
    authUrl = data.authUrl;
  } catch {
    try { popup.close(); } catch {}
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'Network error starting Google Calendar connection.',
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;
    let statusInFlight = false;
    let bc: BroadcastChannel | null = null;

    const readStoredOAuthResult = () => {
      try {
        const raw = localStorage.getItem('cursis_gcal_oauth_result');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.type !== 'cursis:google-calendar-connected') return null;
        if (typeof parsed.ts === 'number' && parsed.ts < startedAt - 5000) return null;
        return parsed;
      } catch {
        return null;
      }
    };

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
      if (bc) {
        try { bc.close(); } catch {}
      }
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (timeoutTimer !== null) window.clearTimeout(timeoutTimer);
    };

    const finish = (result: { ok: boolean; googleEmail?: string | null; code?: string; error?: string }) => {
      if (settled) return;
      settled = true;
      cleanup();
      try { localStorage.removeItem('cursis_gcal_oauth_result'); } catch {}
      try { if (!popup.closed) popup.close(); } catch {}
      resolve(result);
    };

    const handlePayload = (payload: any) => {
      if (payload?.type !== 'cursis:google-calendar-connected') return;
      if (payload.ok) {
        finish({ ok: true, googleEmail: payload.googleEmail || null });
      } else {
        finish({
          ok: false,
          code: 'GOOGLE_OAUTH_FAILED',
          error: payload.error || 'Google Calendar authorization failed.',
        });
      }
    };

    const isAllowedOrigin = (origin: string) =>
      origin === window.location.origin ||
      origin === 'https://cursis.in' ||
      origin === 'https://www.cursis.in';

    const onMessage = (event: MessageEvent) => {
      if (!isAllowedOrigin(event.origin)) return;
      handlePayload(event.data);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'cursis_gcal_oauth_result' || !event.newValue) return;
      try {
        handlePayload(JSON.parse(event.newValue));
      } catch {}
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('cursis_gcal_oauth');
        bc.onmessage = (event) => handlePayload(event.data);
      } catch {}
    }

    let ticks = 0;
    pollTimer = window.setInterval(async () => {
      ticks += 1;
      const stored = readStoredOAuthResult();
      if (stored) {
        handlePayload(stored);
        return;
      }

      if (popup.closed) {
        if (pollTimer !== null) window.clearInterval(pollTimer);
        const storedAfterClose = readStoredOAuthResult();
        if (storedAfterClose) {
          handlePayload(storedAfterClose);
          return;
        }
        const status = await fetchGoogleCalendarStatus(workspaceId);
        if (status.connected) {
          finish({ ok: true, googleEmail: status.googleEmail || null });
        } else {
          finish({
            ok: false,
            code: 'OAUTH_CANCELED',
            error: status.authError || 'Google Calendar authorization window was closed before completing.',
          });
        }
        return;
      }

      // Periodically check server status even if browser COOP severed window.opener
      if (ticks % 4 === 0 && !statusInFlight) {
        statusInFlight = true;
        fetchGoogleCalendarStatus(workspaceId)
          .then((status) => {
            if (status.connected) {
              finish({ ok: true, googleEmail: status.googleEmail || null });
            }
          })
          .catch(() => {})
          .finally(() => {
            statusInFlight = false;
          });
      }
    }, 500);

    timeoutTimer = window.setTimeout(() => {
      try { if (!popup.closed) popup.close(); } catch {}
      finish({
        ok: false,
        code: 'OAUTH_TIMEOUT',
        error: 'Google Calendar connection timed out. Please try again.',
      });
    }, 180_000);

    try {
      popup.location.href = authUrl;
    } catch {
      try { popup.close(); } catch {}
      finish({
        ok: false,
        code: 'POPUP_NAVIGATION_FAILED',
        error: 'Could not open Google sign-in page in popup.',
      });
    }
  });
}

/**
 * Generates a real Google Meet URL for a meeting, launching Google OAuth in a
 * popup first if the workspace integration is configured and not yet connected.
 */
export async function generateOrConnectGoogleMeetLink(input: {
  title?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  agenda?: string;
  workspaceId?: string;
  currentStatus: GoogleCalendarClientStatus;
}): Promise<GenerateGoogleMeetResult> {
  let status = input.currentStatus;

  if (!status.configured || status.authError) {
    status = await fetchGoogleCalendarStatus(input.workspaceId);
  }

  if (status.authError) {
    return {
      ok: false,
      code: status.statusCode === 401 ? 'UNAUTHORIZED' : 'STATUS_CHECK_FAILED',
      error: status.authError,
      status,
    };
  }

  if (!status.configured) {
    const missingParts = [
      status.hasClientId === false ? 'GOOGLE_OAUTH_CLIENT_ID' : null,
      status.hasClientSecret === false ? 'GOOGLE_OAUTH_CLIENT_SECRET' : null,
    ].filter(Boolean);
    const missingText =
      missingParts.length > 0
        ? `missing ${missingParts.join(' and ')} on the live deployment — verify Production scope in Vercel and redeploy`
        : 'missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET on the live deployment — redeploy Vercel after saving env vars';
    return {
      ok: false,
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
      error: `Google Calendar OAuth is not active on this deployment (${missingText}).`,
      status,
    };
  }

  let activeStatus = status;
  if (!activeStatus.connected) {
    const connRes = await connectGoogleCalendarPopup(input.workspaceId);
    if (!connRes.ok) {
      return {
        ok: false,
        code: connRes.code,
        error: connRes.error || 'Could not connect Google Calendar.',
        status: activeStatus,
      };
    }
    activeStatus = {
      configured: true,
      connected: true,
      googleEmail: connRes.googleEmail || null,
    };
  }

  const genRes = await requestGoogleMeetLink({
    title: input.title,
    date: input.date,
    time: input.time,
    durationMinutes: input.durationMinutes,
    agenda: input.agenda,
    workspaceId: input.workspaceId,
  });

  if (!genRes.ok) {
    const needsReconnect =
      genRes.code === 'GOOGLE_CALENDAR_NOT_CONNECTED' ||
      genRes.code === 'GOOGLE_CALENDAR_RECONNECT_REQUIRED';
    return {
      ...genRes,
      status: needsReconnect
        ? { configured: true, connected: false, googleEmail: null }
        : activeStatus,
    };
  }

  return {
    ...genRes,
    status: {
      configured: true,
      connected: true,
      googleEmail: genRes.googleEmail || activeStatus.googleEmail || null,
    },
  };
}
