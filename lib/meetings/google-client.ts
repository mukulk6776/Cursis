'use client';

export interface GoogleCalendarClientStatus {
  configured: boolean;
  connected: boolean;
  googleEmail?: string | null;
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
    if (!res.ok) {
      return { configured: false, connected: false, googleEmail: null };
    }
    const data = await res.json().catch(() => ({}));
    return {
      configured: Boolean(data?.configured),
      connected: Boolean(data?.connected),
      googleEmail: data?.googleEmail || null,
    };
  } catch {
    return { configured: false, connected: false, googleEmail: null };
  }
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
      error: 'Popup blocked by browser. Allow popups for this site and click again.',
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

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (timeoutTimer !== null) window.clearTimeout(timeoutTimer);
    };

    const finish = (result: { ok: boolean; googleEmail?: string | null; code?: string; error?: string }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'cursis:google-calendar-connected') return;

      if (event.data.ok) {
        finish({ ok: true, googleEmail: event.data.googleEmail || null });
      } else {
        finish({
          ok: false,
          code: 'GOOGLE_OAUTH_FAILED',
          error: event.data.error || 'Google Calendar authorization failed.',
        });
      }
    };

    window.addEventListener('message', onMessage);

    pollTimer = window.setInterval(async () => {
      if (popup.closed) {
        if (pollTimer !== null) window.clearInterval(pollTimer);
        // Fallback status check in case browser COOP prevented window.opener postMessage
        const status = await fetchGoogleCalendarStatus(workspaceId);
        if (status.connected) {
          finish({ ok: true, googleEmail: status.googleEmail || null });
        } else {
          finish({
            ok: false,
            code: 'OAUTH_CANCELED',
            error: 'Google Calendar authorization window was closed before completing.',
          });
        }
      }
    }, 450);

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
  const status = input.currentStatus;

  if (!status.configured) {
    return {
      ok: false,
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
      error:
        'Google Calendar OAuth is not configured on the server yet (missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET). Use "Open Google Meet to create a link" and paste it here, or pick Instant Video Room.',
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
