import crypto from 'node:crypto';
import { getCollection } from '@/lib/mongodb';
import { SESSION_SECRET } from '@/lib/auth/token';
import { SITE_URL } from '@/lib/site';
import { normalizeMeetingUrl } from '@/lib/meetings/links';

const TOKEN_AAD = Buffer.from('cursis_gcal_token_v1', 'utf8');
const STATE_AAD = Buffer.from('cursis_gcal_state_v1', 'utf8');
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const GOOGLE_USERINFO_EMAIL_SCOPE = 'https://www.googleapis.com/auth/userinfo.email';
const COLLECTION_NAME = 'google_calendar_connections';

export interface GoogleCalendarConnection {
  id: string; // `${workspaceId}::${userId}`
  workspaceId: string;
  userId: string;
  googleEmail?: string;
  scope?: string;
  encryptedAccessToken: string;
  encryptedRefreshToken?: string;
  expiresAt: number;
  connectedAt: string;
  updatedAt: string;
}

export interface GoogleOAuthStatePayload {
  uid: string;
  email: string;
  workspaceId: string;
  returnTo: string;
  popup: boolean;
  nonce: string;
  exp: number;
}

export class GoogleCalendarError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code: string, statusCode: number = 400) {
    super(message);
    this.name = 'GoogleCalendarError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

declare global {
  var _cursisGcalConnections: Map<string, GoogleCalendarConnection> | undefined;
}

function getMemoryStore(): Map<string, GoogleCalendarConnection> {
  if (!global._cursisGcalConnections) {
    global._cursisGcalConnections = new Map<string, GoogleCalendarConnection>();
  }
  return global._cursisGcalConnections;
}

function cleanEnv(value?: string): string {
  return String(value || '').trim().replace(/^["']|["']$/g, '').trim();
}

function deriveGcalKeys() {
  const macSecret = (process.env.AUTH_SESSION_SECRET || SESSION_SECRET).trim();
  const encSecret = (process.env.SESSION_ENCRYPTION_SECRET || macSecret).trim();
  return {
    tokenEncKey: crypto.createHmac('sha256', encSecret).update('cursis:gcal:token:aes256gcm:v1').digest(),
    stateEncKey: crypto.createHmac('sha256', encSecret).update('cursis:gcal:state:aes256gcm:v1').digest(),
    stateMacKey: crypto.createHmac('sha256', macSecret).update('cursis:gcal:state:hmacsha256:v1').digest(),
  };
}

function encryptSecret(plaintext: string): string {
  const { tokenEncKey } = deriveGcalKeys();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', tokenEncKey, iv);
  cipher.setAAD(TOKEN_AAD);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${ciphertext.toString('base64url')}.${tag.toString('base64url')}`;
}

function decryptSecret(encoded?: string): string | null {
  try {
    if (!encoded) return null;
    const parts = encoded.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, ctB64, tagB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const ciphertext = Buffer.from(ctB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) return null;
    const { tokenEncKey } = deriveGcalKeys();
    const decipher = crypto.createDecipheriv('aes-256-gcm', tokenEncKey, iv);
    decipher.setAAD(TOKEN_AAD);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function sanitizeInternalPath(raw?: string | null, fallback = '/dashboard'): string {
  const value = String(raw || '').trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\') || value.includes('\\')) {
    return fallback;
  }
  if (/[\r\n\0]/.test(value)) return fallback;
  return value;
}

export function resolveRequestOrigin(request?: Request): string {
  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const rawHost = (forwardedHost || request.headers.get('host') || '').trim();
    const host = rawHost.toLowerCase() === 'www.cursis.in' ? 'cursis.in' : rawHost;
    const proto =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      (host && (host.startsWith('localhost') || host.startsWith('127.0.0.1')) ? 'http' : 'https');
    if (host) {
      return `${proto}://${host}`;
    }
    try {
      const parsedOrigin = new URL(request.url).origin;
      return parsedOrigin === 'https://www.cursis.in' ? 'https://cursis.in' : parsedOrigin;
    } catch {}
  }
  return cleanEnv(process.env.NEXT_PUBLIC_APP_URL) || SITE_URL;
}

export function getGoogleOAuthConfig(request?: Request) {
  const clientId =
    cleanEnv(process.env.GOOGLE_OAUTH_CLIENT_ID) ||
    cleanEnv(process.env.GOOGLE_CLIENT_ID);
  const clientSecret =
    cleanEnv(process.env.GOOGLE_OAUTH_CLIENT_SECRET) ||
    cleanEnv(process.env.GOOGLE_CLIENT_SECRET);
  const explicitRedirect = cleanEnv(process.env.GOOGLE_OAUTH_REDIRECT_URI);
  const origin = resolveRequestOrigin(request);
  const redirectUri = explicitRedirect || `${origin}/api/integrations/google-calendar/callback`;

  return {
    configured: Boolean(clientId && clientSecret),
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(clientSecret),
    clientId,
    clientSecret,
    redirectUri,
    origin,
  };
}

export function isGoogleCalendarOAuthConfigured(): boolean {
  return getGoogleOAuthConfig().configured;
}

export function createGoogleOAuthState(input: {
  uid: string;
  email: string;
  workspaceId: string;
  returnTo?: string;
  popup?: boolean;
}): string {
  const payload: GoogleOAuthStatePayload = {
    uid: input.uid,
    email: input.email,
    workspaceId: input.workspaceId,
    returnTo: sanitizeInternalPath(input.returnTo, '/dashboard'),
    popup: Boolean(input.popup),
    nonce: crypto.randomBytes(16).toString('base64url'),
    exp: Math.floor(Date.now() / 1000) + 15 * 60,
  };
  const { stateEncKey, stateMacKey } = deriveGcalKeys();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', stateEncKey, iv);
  cipher.setAAD(STATE_AAD);
  const ct = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const envelope = `${iv.toString('base64url')}.${ct.toString('base64url')}.${tag.toString('base64url')}`;
  const mac = crypto.createHmac('sha256', stateMacKey).update(envelope).digest('base64url');
  return `${envelope}.${mac}`;
}

export function verifyGoogleOAuthState(stateToken?: string | null): GoogleOAuthStatePayload | null {
  try {
    if (!stateToken || typeof stateToken !== 'string') return null;
    const parts = stateToken.trim().split('.');
    if (parts.length !== 4) return null;
    const [ivB64, ctB64, tagB64, macB64] = parts;
    if (!ivB64 || !ctB64 || !tagB64 || !macB64) return null;

    const { stateEncKey, stateMacKey } = deriveGcalKeys();
    const envelope = `${ivB64}.${ctB64}.${tagB64}`;
    const expectedMac = crypto.createHmac('sha256', stateMacKey).update(envelope).digest('base64url');
    const macBuf = Buffer.from(macB64);
    const expBuf = Buffer.from(expectedMac);
    if (macBuf.length !== expBuf.length || !crypto.timingSafeEqual(macBuf, expBuf)) return null;

    const iv = Buffer.from(ivB64, 'base64url');
    const ct = Buffer.from(ctB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || ct.length === 0) return null;

    const decipher = crypto.createDecipheriv('aes-256-gcm', stateEncKey, iv);
    decipher.setAAD(STATE_AAD);
    decipher.setAuthTag(tag);
    const parsed = JSON.parse(Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8')) as GoogleOAuthStatePayload;
    if (!parsed?.uid || !parsed?.workspaceId || !parsed?.exp) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return {
      ...parsed,
      returnTo: sanitizeInternalPath(parsed.returnTo, '/dashboard'),
      popup: Boolean(parsed.popup),
    };
  } catch {
    return null;
  }
}

export function buildGoogleCalendarAuthUrl(input: {
  request: Request;
  uid: string;
  email: string;
  workspaceId: string;
  returnTo?: string;
  popup?: boolean;
  switchAccount?: boolean;
}): string {
  const cfg = getGoogleOAuthConfig(input.request);
  if (!cfg.configured) {
    throw new GoogleCalendarError(
      'Google Calendar OAuth is not configured on the server yet. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in your environment.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
      412
    );
  }

  const state = createGoogleOAuthState({
    uid: input.uid,
    email: input.email,
    workspaceId: input.workspaceId,
    returnTo: input.returnTo,
    popup: input.popup,
  });

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: `${GOOGLE_CALENDAR_SCOPE} ${GOOGLE_USERINFO_EMAIL_SCOPE}`,
    access_type: 'offline',
    include_granted_scopes: 'true',
    // Default to 'consent' only so users aren't forced to re-pick/re-sign into Google when already signed in.
    prompt: input.switchAccount ? 'select_account consent' : 'consent',
    state,
  });

  // Only hint Gmail addresses so Microsoft/Outlook logins can pick any Google account freely.
  if (input.email && /@(gmail\.com|googlemail\.com)$/i.test(input.email.trim())) {
    params.set('login_hint', input.email.trim());
  }

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function getGoogleCalendarConnection(
  userId: string,
  workspaceId: string
): Promise<GoogleCalendarConnection | null> {
  const mem = getMemoryStore();
  const key = `${workspaceId}::${userId}`;

  try {
    const col = await getCollection<GoogleCalendarConnection>(COLLECTION_NAME);
    if (col) {
      const exact = await col.findOne({ id: key });
      if (exact) {
        mem.set(key, exact);
        return exact;
      }
      // Fall back to the same user's most recently updated connection in another workspace
      const fallback = await col.find({ userId }).sort({ updatedAt: -1 }).limit(1).next();
      if (fallback) {
        mem.set(fallback.id, fallback);
        return fallback;
      }
    }
  } catch (err) {
    console.warn('MongoDB getGoogleCalendarConnection notice:', err);
  }

  const exactMem = mem.get(key);
  if (exactMem) return exactMem;
  const userConnections = Array.from(mem.values())
    .filter((item) => item.userId === userId)
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  return userConnections[0] || null;
}

export async function saveGoogleCalendarConnection(
  conn: GoogleCalendarConnection
): Promise<void> {
  const mem = getMemoryStore();
  mem.set(conn.id, conn);

  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  try {
    const col = await getCollection<GoogleCalendarConnection>(COLLECTION_NAME);
    if (!col) {
      if (isProd) {
        throw new GoogleCalendarError(
          'Database unavailable while saving Google Calendar connection. Please try again.',
          'GOOGLE_CALENDAR_DB_ERROR',
          503
        );
      }
      return;
    }
    await col.updateOne({ id: conn.id }, { $set: conn }, { upsert: true });
  } catch (err) {
    if (err instanceof GoogleCalendarError) throw err;
    console.warn('MongoDB saveGoogleCalendarConnection notice:', err);
    if (isProd) {
      throw new GoogleCalendarError(
        'Could not persist Google Calendar authorization in database. Please retry.',
        'GOOGLE_CALENDAR_DB_ERROR',
        503
      );
    }
  }
}

export async function deleteGoogleCalendarConnection(
  userId: string,
  workspaceId: string
): Promise<void> {
  const mem = getMemoryStore();
  const exactKey = `${workspaceId}::${userId}`;
  const existing = await getGoogleCalendarConnection(userId, workspaceId);

  if (existing) {
    const tokenToRevoke = decryptSecret(existing.encryptedRefreshToken) || decryptSecret(existing.encryptedAccessToken);
    if (tokenToRevoke) {
      try {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`, {
          method: 'POST',
          signal: AbortSignal.timeout(4000),
        });
      } catch {}
    }
  }

  for (const [k, v] of mem.entries()) {
    if (k === exactKey || v.userId === userId) {
      mem.delete(k);
    }
  }

  try {
    const col = await getCollection<GoogleCalendarConnection>(COLLECTION_NAME);
    if (col) {
      await col.deleteMany({ userId });
    }
  } catch (err) {
    console.warn('MongoDB deleteGoogleCalendarConnection notice:', err);
  }
}

export async function getGoogleCalendarStatus(
  userId: string,
  workspaceId: string,
  request?: Request
) {
  const cfg = getGoogleOAuthConfig(request);
  const configured = cfg.configured;
  const conn = await getGoogleCalendarConnection(userId, workspaceId);
  const hasUsableToken = Boolean(
    conn &&
    (decryptSecret(conn.encryptedRefreshToken) ||
      (decryptSecret(conn.encryptedAccessToken) && conn.expiresAt > Date.now() + 30_000))
  );

  return {
    configured,
    hasClientId: cfg.hasClientId,
    hasClientSecret: cfg.hasClientSecret,
    redirectUri: cfg.redirectUri,
    connected: Boolean(configured && conn && hasUsableToken),
    googleEmail: conn?.googleEmail || null,
    connectedAt: conn?.connectedAt || null,
    updatedAt: conn?.updatedAt || null,
  };
}

export async function exchangeGoogleCodeAndSave(input: {
  request: Request;
  code: string;
  state: GoogleOAuthStatePayload;
}): Promise<{ googleEmail?: string }> {
  const cfg = getGoogleOAuthConfig(input.request);
  if (!cfg.configured) {
    throw new GoogleCalendarError(
      'Google Calendar OAuth credentials are missing on the server.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
      412
    );
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: input.code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData?.access_token) {
    const detail = tokenData?.error_description || tokenData?.error || `HTTP ${tokenRes.status}`;
    throw new GoogleCalendarError(
      `Google token exchange failed (${detail}). Verify your redirect URI and Calendar API settings in Google Cloud Console.`,
      'GOOGLE_OAUTH_EXCHANGE_FAILED',
      400
    );
  }

  const grantedScope = String(tokenData.scope || '');
  if (grantedScope && !grantedScope.includes('calendar')) {
    throw new GoogleCalendarError(
      'Google Calendar permission was not granted. Please allow Calendar event access to create Meet links.',
      'GOOGLE_CALENDAR_SCOPE_MISSING',
      400
    );
  }

  let googleEmail: string | undefined;
  try {
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (profileRes.ok) {
      const profile = await profileRes.json().catch(() => null);
      if (typeof profile?.email === 'string' && profile.email.trim()) {
        googleEmail = profile.email.trim();
      }
    }
  } catch {}

  const existing = await getGoogleCalendarConnection(input.state.uid, input.state.workspaceId);
  const refreshToken =
    typeof tokenData.refresh_token === 'string' && tokenData.refresh_token.trim()
      ? tokenData.refresh_token.trim()
      : null;

  const expiresInSec = typeof tokenData.expires_in === 'number' ? tokenData.expires_in : 3500;
  const nowIso = new Date().toISOString();

  const conn: GoogleCalendarConnection = {
    id: `${input.state.workspaceId}::${input.state.uid}`,
    workspaceId: input.state.workspaceId,
    userId: input.state.uid,
    googleEmail: googleEmail || existing?.googleEmail || input.state.email,
    scope: grantedScope || existing?.scope || GOOGLE_CALENDAR_SCOPE,
    encryptedAccessToken: encryptSecret(String(tokenData.access_token)),
    encryptedRefreshToken: refreshToken
      ? encryptSecret(refreshToken)
      : existing?.encryptedRefreshToken,
    expiresAt: Date.now() + expiresInSec * 1000,
    connectedAt: existing?.connectedAt || nowIso,
    updatedAt: nowIso,
  };

  await saveGoogleCalendarConnection(conn);
  return { googleEmail: conn.googleEmail };
}

async function getValidGoogleAccessToken(
  conn: GoogleCalendarConnection,
  forceRefresh: boolean = false
): Promise<string> {
  const currentAccess = decryptSecret(conn.encryptedAccessToken);
  if (!forceRefresh && currentAccess && conn.expiresAt > Date.now() + 60_000) {
    return currentAccess;
  }

  const refreshToken = decryptSecret(conn.encryptedRefreshToken);
  const cfg = getGoogleOAuthConfig();
  if (!refreshToken || !cfg.configured) {
    await deleteGoogleCalendarConnection(conn.userId, conn.workspaceId);
    throw new GoogleCalendarError(
      'Your Google Calendar session expired. Click Connect & Generate Meet Link to reconnect.',
      'GOOGLE_CALENDAR_RECONNECT_REQUIRED',
      401
    );
  }

  const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });

  const refreshData = await refreshRes.json().catch(() => ({}));
  if (!refreshRes.ok || !refreshData?.access_token) {
    if (refreshData?.error === 'invalid_grant' || refreshRes.status === 400 || refreshRes.status === 401) {
      await deleteGoogleCalendarConnection(conn.userId, conn.workspaceId);
      throw new GoogleCalendarError(
        'Google Calendar authorization was revoked or expired. Please reconnect Google Calendar.',
        'GOOGLE_CALENDAR_RECONNECT_REQUIRED',
        401
      );
    }
    throw new GoogleCalendarError(
      'Could not refresh your Google Calendar access token. Please try reconnecting.',
      'GOOGLE_CALENDAR_TOKEN_REFRESH_FAILED',
      401
    );
  }

  const expiresInSec = typeof refreshData.expires_in === 'number' ? refreshData.expires_in : 3500;
  const updated: GoogleCalendarConnection = {
    ...conn,
    encryptedAccessToken: encryptSecret(String(refreshData.access_token)),
    encryptedRefreshToken:
      typeof refreshData.refresh_token === 'string' && refreshData.refresh_token.trim()
        ? encryptSecret(refreshData.refresh_token.trim())
        : conn.encryptedRefreshToken,
    expiresAt: Date.now() + expiresInSec * 1000,
    updatedAt: new Date().toISOString(),
  };

  await saveGoogleCalendarConnection(updated);
  return String(refreshData.access_token);
}

function validateTimeZone(raw?: string): string {
  const candidate = String(raw || '').trim();
  if (!candidate) return 'UTC';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

function computeLocalWallClockRange(dateStr?: string, timeStr?: string, durationMinutes?: number) {
  const now = new Date();
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
    ? String(dateStr).trim()
    : now.toISOString().split('T')[0];

  let hour = 11;
  let minute = 0;
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = Number(timeMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      hour = h;
      minute = m;
    }
  }

  const [y, mo, d] = cleanDate.split('-').map(Number);
  const clampedDuration = Math.min(480, Math.max(5, Number(durationMinutes) || 30));
  const startUtcMs = Date.UTC(y, mo - 1, d, hour, minute, 0);
  const endDt = new Date(startUtcMs + clampedDuration * 60_000);

  const pad = (n: number) => String(n).padStart(2, '0');
  const startDateTime = `${y}-${pad(mo)}-${pad(d)}T${pad(hour)}:${pad(minute)}:00`;
  const endDateTime = `${endDt.getUTCFullYear()}-${pad(endDt.getUTCMonth() + 1)}-${pad(endDt.getUTCDate())}T${pad(endDt.getUTCHours())}:${pad(endDt.getUTCMinutes())}:00`;

  return { startDateTime, endDateTime };
}

function extractMeetUrl(eventData: any): string {
  const candidates: string[] = [];
  if (typeof eventData?.hangoutLink === 'string') {
    candidates.push(eventData.hangoutLink);
  }
  if (Array.isArray(eventData?.conferenceData?.entryPoints)) {
    for (const ep of eventData.conferenceData.entryPoints) {
      if (ep?.entryPointType === 'video' && typeof ep?.uri === 'string') {
        candidates.push(ep.uri);
      }
    }
  }
  for (const raw of candidates) {
    const normalized = normalizeMeetingUrl(raw);
    if (normalized) return normalized;
  }
  return '';
}

export async function createGoogleMeetEvent(input: {
  userId: string;
  workspaceId: string;
  title?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  agenda?: string;
  timeZone?: string;
}): Promise<{
  meetingUrl: string;
  platform: 'google_meet';
  googleEventId: string;
  googleHtmlLink?: string;
  googleEmail?: string;
}> {
  if (!isGoogleCalendarOAuthConfigured()) {
    throw new GoogleCalendarError(
      'Google Calendar OAuth is not configured on the server yet. Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET to enable 1-click Google Meet links.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
      412
    );
  }

  const conn = await getGoogleCalendarConnection(input.userId, input.workspaceId);
  if (!conn) {
    throw new GoogleCalendarError(
      'Connect your Google Calendar account to generate a real Google Meet link.',
      'GOOGLE_CALENDAR_NOT_CONNECTED',
      412
    );
  }

  const timeZone = validateTimeZone(input.timeZone);
  const { startDateTime, endDateTime } = computeLocalWallClockRange(
    input.date,
    input.time,
    input.durationMinutes
  );

  const eventPayload = {
    summary: String(input.title || '').trim() || 'Cursis Team Sync',
    description: String(input.agenda || '').trim() || undefined,
    start: { dateTime: startDateTime, timeZone },
    end: { dateTime: endDateTime, timeZone },
    conferenceData: {
      createRequest: {
        requestId: `cursis_${crypto.randomUUID()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
  };

  let accessToken = await getValidGoogleAccessToken(conn, false);
  let res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(eventPayload),
      signal: AbortSignal.timeout(12000),
    }
  );

  if (res.status === 401) {
    accessToken = await getValidGoogleAccessToken(conn, true);
    res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(eventPayload),
        signal: AbortSignal.timeout(12000),
      }
    );
  }

  let data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMessage = data?.error?.message || `HTTP ${res.status}`;
    const apiReason = String(data?.error?.errors?.[0]?.reason || '');
    if (res.status === 401) {
      await deleteGoogleCalendarConnection(conn.userId, conn.workspaceId);
      throw new GoogleCalendarError(
        'Google Calendar authorization expired. Please reconnect Google Calendar.',
        'GOOGLE_CALENDAR_RECONNECT_REQUIRED',
        401
      );
    }
    if (
      res.status === 403 &&
      (/disabled|not been used|accessNotConfigured/i.test(apiMessage) ||
        /accessNotConfigured|SERVICE_DISABLED/i.test(apiReason))
    ) {
      throw new GoogleCalendarError(
        'Google Calendar API is not enabled in your Google Cloud project yet. Enable "Google Calendar API" in Google Cloud Console and retry.',
        'GOOGLE_CALENDAR_API_DISABLED',
        412
      );
    }
    if (
      res.status === 403 &&
      (/insufficient/i.test(apiMessage) || /insufficientPermissions/i.test(apiReason))
    ) {
      await deleteGoogleCalendarConnection(conn.userId, conn.workspaceId);
      throw new GoogleCalendarError(
        'Google Calendar event permission is missing. Please reconnect and approve Calendar access.',
        'GOOGLE_CALENDAR_RECONNECT_REQUIRED',
        403
      );
    }
    throw new GoogleCalendarError(
      `Google Calendar could not create a Meet link (${apiMessage}).`,
      'GOOGLE_CALENDAR_API_ERROR',
      400
    );
  }

  let meetingUrl = extractMeetUrl(data);
  if (!meetingUrl && data?.id) {
    // Poll briefly if Google provisions conferenceData asynchronously
    for (let attempt = 0; attempt < 2; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      const pollRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(data.id)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (pollRes.ok) {
        data = await pollRes.json().catch(() => data);
        meetingUrl = extractMeetUrl(data);
        if (meetingUrl) break;
      }
    }
  }

  if (!meetingUrl) {
    throw new GoogleCalendarError(
      'Google Calendar created the event without a Google Meet room link. Check that Google Meet is enabled for this Google account.',
      'GOOGLE_MEET_LINK_UNAVAILABLE',
      422
    );
  }

  return {
    meetingUrl,
    platform: 'google_meet',
    googleEventId: String(data.id || ''),
    googleHtmlLink: typeof data.htmlLink === 'string' ? data.htmlLink : undefined,
    googleEmail: conn.googleEmail,
  };
}
