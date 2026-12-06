import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import {
  exchangeGoogleCodeAndSave,
  GoogleCalendarError,
  resolveRequestOrigin,
  verifyGoogleOAuthState,
} from '@/lib/integrations/google-calendar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPopupHtml(payload: {
  ok: boolean;
  googleEmail?: string;
  error?: string;
  returnTo: string;
}) {
  const safeJson = JSON.stringify({
    type: 'cursis:google-calendar-connected',
    ok: payload.ok,
    googleEmail: payload.googleEmail || null,
    error: payload.error || null,
  }).replace(/</g, '\\u003c');

  const safeHref = escapeHtml(payload.returnTo || '/dashboard');
  const title = payload.ok ? 'Google Calendar Connected' : 'Google Calendar Connection Failed';
  const bodyMsg = payload.ok
    ? `Connected${payload.googleEmail ? ` as ${escapeHtml(payload.googleEmail)}` : ''}. Returning to Cursis...`
    : escapeHtml(payload.error || 'Could not connect Google Calendar.');

  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #fafaf9; color: #111827; margin: 0; display: grid; place-items: center; min-height: 100vh; padding: 24px; }
    .card { max-width: 420px; width: 100%; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; box-shadow: 0 8px 24px rgba(0,0,0,0.06); }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 14px; color: #4b5563; line-height: 1.5; margin: 0 0 18px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    a, button { display: inline-block; padding: 8px 14px; border-radius: 8px; background: #18181b; color: #fff; text-decoration: none; font-size: 13px; font-weight: 600; border: none; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${bodyMsg}</p>
    <div class="actions">
      <button type="button" onclick="window.close()">Close window</button>
      <a href="${safeHref}">Return to Cursis</a>
    </div>
  </div>
  <script>
    (function() {
      var msg = ${safeJson};
      msg.ts = Date.now();
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          var ch = new BroadcastChannel('cursis_gcal_oauth');
          ch.postMessage(msg);
          ch.close();
        }
      } catch (e) {}
      try {
        localStorage.setItem('cursis_gcal_oauth_result', JSON.stringify(msg));
      } catch (e) {}
      try {
        if (window.opener && !window.opener.closed) {
          var targets = [window.location.origin];
          if (window.location.hostname === 'cursis.in') targets.push('https://www.cursis.in');
          if (window.location.hostname === 'www.cursis.in') targets.push('https://cursis.in');
          for (var i = 0; i < targets.length; i++) {
            try { window.opener.postMessage(msg, targets[i]); } catch (err) {}
          }
        }
      } catch (e) {}
      if (msg.ok) {
        setTimeout(function() {
          try { window.close(); } catch (e) {}
        }, 250);
        setTimeout(function() {
          if (!window.closed) {
            window.location.href = ${JSON.stringify(payload.returnTo || '/dashboard').replace(/</g, '\\u003c')};
          }
        }, 1600);
      }
    })();
  </script>
</body>
</html>`,
    {
      status: payload.ok ? 200 : 400,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code') || '';
  const stateParam = searchParams.get('state') || '';
  const oauthError = searchParams.get('error') || '';
  const origin = resolveRequestOrigin(request);

  const verifiedState = verifyGoogleOAuthState(stateParam);
  if (!verifiedState) {
    return renderPopupHtml({
      ok: false,
      error: 'Invalid or expired Google authorization state. Please try connecting again.',
      returnTo: '/dashboard',
    });
  }

  // If a session cookie is present in this browser, ensure the callback belongs to the same user.
  const currentUser = await getAuthenticatedUser(request).catch(() => null);
  if (currentUser && currentUser.uid !== verifiedState.uid) {
    return renderPopupHtml({
      ok: false,
      error: 'Signed-in Cursis user does not match this Google Calendar authorization request.',
      returnTo: verifiedState.returnTo,
    });
  }

  if (oauthError) {
    const errorMsg =
      oauthError === 'access_denied'
        ? 'Google Calendar permission was canceled or denied.'
        : `Google authorization error: ${oauthError}`;

    if (verifiedState.popup) {
      return renderPopupHtml({
        ok: false,
        error: errorMsg,
        returnTo: verifiedState.returnTo,
      });
    }

    const redirectUrl = new URL(verifiedState.returnTo, origin);
    redirectUrl.searchParams.set('gcal_error', errorMsg);
    return NextResponse.redirect(redirectUrl);
  }

  if (!code) {
    return renderPopupHtml({
      ok: false,
      error: 'Authorization code missing from Google callback.',
      returnTo: verifiedState.returnTo,
    });
  }

  try {
    const saved = await exchangeGoogleCodeAndSave({
      request,
      code,
      state: verifiedState,
    });

    if (verifiedState.popup) {
      return renderPopupHtml({
        ok: true,
        googleEmail: saved.googleEmail,
        returnTo: verifiedState.returnTo,
      });
    }

    const redirectUrl = new URL(verifiedState.returnTo, origin);
    redirectUrl.searchParams.set('gcal', 'connected');
    return NextResponse.redirect(redirectUrl);
  } catch (err: any) {
    const message =
      err instanceof GoogleCalendarError
        ? err.message
        : err?.message || 'Failed to complete Google Calendar connection.';

    if (verifiedState.popup) {
      return renderPopupHtml({
        ok: false,
        error: message,
        returnTo: verifiedState.returnTo,
      });
    }

    const redirectUrl = new URL(verifiedState.returnTo, origin);
    redirectUrl.searchParams.set('gcal_error', message);
    return NextResponse.redirect(redirectUrl);
  }
}
