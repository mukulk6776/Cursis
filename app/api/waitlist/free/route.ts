export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import crypto from 'crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/api/response';
import { checkRateLimit, getClientIP, recordAttempt } from '@/lib/auth/rateLimit';
import { getFreeWaitlistStatus, joinFreeWaitlist } from '@/lib/db/waitlist';

const WAITLIST_DEVICE_COOKIE = 'cursis_waitlist_device';
const DEVICE_TOKEN_RE = /^[a-zA-Z0-9_-]{12,64}$/;

const joinSchema = z.object({
  email: z.string().trim().min(3).max(160),
  name: z.string().trim().max(80).optional(),
  source: z.string().trim().max(40).optional(),
  utmSource: z.string().trim().max(80).optional(),
  utmMedium: z.string().trim().max(80).optional(),
  utmCampaign: z.string().trim().max(80).optional(),
  deviceId: z.string().trim().max(64).optional(),
});

function resolveClientIp(request: Request): string {
  const vercelIp = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  return vercelIp || getClientIP(request);
}

function readDeviceCookie(cookieValue?: string): string | undefined {
  if (!cookieValue || !DEVICE_TOKEN_RE.test(cookieValue)) return undefined;
  return cookieValue;
}

export async function GET(request: Request) {
  try {
    const ip = resolveClientIp(request);
    const cookieStore = await cookies().catch(() => null);
    const cookieDeviceId = readDeviceCookie(cookieStore?.get(WAITLIST_DEVICE_COOKIE)?.value);
    const { searchParams } = new URL(request.url);
    const rawClientDeviceId = searchParams.get('deviceId') || undefined;
    const clientDeviceId = rawClientDeviceId && DEVICE_TOKEN_RE.test(rawClientDeviceId) ? rawClientDeviceId : undefined;

    const status = await getFreeWaitlistStatus({ ip, deviceId: cookieDeviceId, clientDeviceId });
    return apiSuccess(status, 200, { 'Cache-Control': 'private, no-store' });
  } catch (err: any) {
    return apiError(err?.message || 'Unable to load Free plan waitlist status.', 500);
  }
}

export async function POST(request: Request) {
  try {
    const ip = resolveClientIp(request);
    const rateKey = `waitlist_${ip}`;
    const rateCheck = await checkRateLimit(rateKey);
    if (!rateCheck.allowed) {
      return apiError(rateCheck.message || 'Too many waitlist requests. Please try again shortly.', 429);
    }

    const raw = await request.json().catch(() => null);
    const parsed = joinSchema.safeParse(raw);
    if (!parsed.success) {
      await recordAttempt(rateKey);
      return apiError('Please provide a valid email address.', 400);
    }

    const cookieStore = await cookies().catch(() => null);
    const existingCookieDeviceId = readDeviceCookie(cookieStore?.get(WAITLIST_DEVICE_COOKIE)?.value);
    const clientDeviceId =
      parsed.data.deviceId && DEVICE_TOKEN_RE.test(parsed.data.deviceId) ? parsed.data.deviceId : undefined;
    const assignedDeviceId = existingCookieDeviceId || clientDeviceId || crypto.randomUUID();

    await recordAttempt(rateKey);
    const result = await joinFreeWaitlist({
      email: parsed.data.email,
      name: parsed.data.name,
      source: parsed.data.source,
      utmSource: parsed.data.utmSource,
      utmMedium: parsed.data.utmMedium,
      utmCampaign: parsed.data.utmCampaign,
      ip,
      deviceId: assignedDeviceId,
      clientDeviceId,
    });

    const host = request.headers.get('host') || '';
    const isCursisDomain = host.includes('cursis.in');
    const cookieOptions = {
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      sameSite: 'lax' as const,
      ...(isCursisDomain ? { domain: '.cursis.in' } : {}),
    };

    if (result.blockedByDeviceOrIp) {
      const response = apiError(
        `A Free plan waitlist spot${result.position ? ` (#${result.position} of ${result.limit})` : ''} has already been reserved from this device or IP address.`,
        409,
        {
          blockedByDeviceOrIp: true,
          alreadyReserved: true,
          reservedPosition: result.position ?? null,
          position: result.position ?? null,
          count: result.count,
          remaining: result.remaining,
          limit: result.limit,
          full: result.full,
        }
      );
      response.cookies.set(WAITLIST_DEVICE_COOKIE, assignedDeviceId, cookieOptions);
      return response;
    }

    if (result.full && !result.joined && !result.alreadyJoined) {
      return apiError('The Free Cursis plan waitlist is full (300 spots claimed).', 409, {
        full: true,
        count: result.count,
        remaining: result.remaining,
        limit: result.limit,
      });
    }

    const response = apiSuccess(
      {
        ...result,
        message: result.alreadyJoined
          ? `You're already on the Free plan waitlist at #${result.position} of ${result.limit}.`
          : `You're on the Free plan waitlist (#${result.position} of ${result.limit}).`,
      },
      result.joined ? 201 : 200,
      { 'Cache-Control': 'private, no-store' }
    );
    response.cookies.set(WAITLIST_DEVICE_COOKIE, assignedDeviceId, cookieOptions);
    return response;
  } catch (err: any) {
    const msg = err?.message || 'Unable to join the Free plan waitlist.';
    const status = /valid email/i.test(msg) ? 400 : 500;
    return apiError(msg, status);
  }
}
