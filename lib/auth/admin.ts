import crypto from 'crypto';
import { DEFAULT_SOVEREIGN_FOUNDER_EMAIL } from './founder';
import type { UserProfile } from '@/lib/db/types';

export const DEFAULT_ADMIN_EMAILS = [
  DEFAULT_SOVEREIGN_FOUNDER_EMAIL.toLowerCase(),
  'saranshvashistha517@gmail.com',
] as const;

/**
 * Primary server-side configured administrator email address.
 * Reads ADMIN_EMAIL first, falling back to SOVEREIGN_FOUNDER_EMAIL and default founder email.
 */
export function getAdminEmail(): string {
  const configured =
    process.env?.ADMIN_EMAIL ||
    process.env?.SOVEREIGN_FOUNDER_EMAIL ||
    DEFAULT_SOVEREIGN_FOUNDER_EMAIL;
  return String(configured).trim().replace(/^["']|["']$/g, '').toLowerCase();
}

/**
 * Returns all built-in and environment-configured platform administrator emails.
 */
export function getAdminEmails(): string[] {
  const extraRaw = process.env?.ADMIN_EMAILS || '';
  const extraList = extraRaw
    .split(',')
    .map((item) => item.trim().replace(/^["']|["']$/g, '').toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([getAdminEmail(), ...extraList, ...DEFAULT_ADMIN_EMAILS].filter(Boolean)));
}

function timingSafeEmailEqual(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, 'utf8');
  const b = Buffer.from(bStr, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Constant-time, trimmed, case-insensitive check against configured platform admin emails.
 */
export function isAdminEmail(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmails().some((target) => timingSafeEmailEqual(normalized, target));
}

/**
 * Confirms whether a database user record holds verified platform administrator privileges.
 * Covers both built-in configured admins and users assigned admin role in the Admin Console.
 * Never grants admin access to unverified or suspended accounts.
 */
export function isVerifiedAdminUser(user?: Partial<UserProfile> | null): boolean {
  if (!user) return false;
  if (user.accountStatus === 'suspended') return false;
  if (user.emailVerified !== true) return false;
  return user.platformRole === 'admin';
}
