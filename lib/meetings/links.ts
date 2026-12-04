import type { MeetingPlatform } from '@/lib/dashboard/types';

/**
 * Normalizes a pasted or stored meeting URL, prepending https:// when a bare
 * host/path is provided and rejecting unsafe non-HTTP(S) schemes.
 */
export function normalizeMeetingUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  // Reject whitespace inside URLs or dangerous schemes early.
  if (/\s/.test(trimmed)) return '';
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed) ? `https://${trimmed}` : '');

  if (!candidate) return '';

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Detects the video conferencing platform from a meeting URL without modifying the URL.
 */
export function detectMeetingPlatform(rawUrl?: string | null): MeetingPlatform | null {
  const normalized = normalizeMeetingUrl(rawUrl);
  if (!normalized) return null;

  try {
    const host = new URL(normalized).hostname.toLowerCase();
    if (host === 'meet.google.com' || host.endsWith('.meet.google.com')) return 'google_meet';
    if (host === 'zoom.us' || host.endsWith('.zoom.us') || host === 'zoom.com' || host.endsWith('.zoom.com')) return 'zoom';
    if (host === 'teams.microsoft.com' || host === 'teams.live.com') return 'teams';
    return 'other';
  } catch {
    return null;
  }
}

export function isGoogleMeetUrl(rawUrl?: string | null): boolean {
  return detectMeetingPlatform(rawUrl) === 'google_meet';
}

function randomRoomSuffix(length = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

/**
 * Generates a real, persistent, shareable Jitsi Meet room link so every
 * attendee clicking the link joins the same conference room.
 */
export function generateInstantMeetingUrl(title?: string): string {
  const slug = String(title || 'sync')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'sync';
  return `https://meet.jit.si/cursis-${slug}-${randomRoomSuffix(8)}`;
}

/**
 * Returns a human-friendly label for the meeting's conferencing platform.
 */
export function getMeetingPlatformLabel(platform?: MeetingPlatform, meetingUrl?: string | null): string {
  const normalized = normalizeMeetingUrl(meetingUrl);
  if (normalized) {
    try {
      const host = new URL(normalized).hostname.toLowerCase();
      if (host === 'meet.jit.si') return 'Instant Room';
    } catch {}
  }

  switch (platform) {
    case 'zoom':
      return 'Zoom';
    case 'teams':
      return 'Teams';
    case 'other':
      return 'Conference';
    case 'google_meet':
      return 'Google Meet';
    default:
      return 'Meeting Link';
  }
}
