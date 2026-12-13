export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/api/response';
import { checkRateLimit, getClientIP, recordAttempt } from '@/lib/auth/rateLimit';
import { getFreeWaitlistStatus, joinFreeWaitlist } from '@/lib/db/waitlist';

const joinSchema = z.object({
  email: z.string().trim().min(3).max(160),
  name: z.string().trim().max(80).optional(),
  source: z.string().trim().max(40).optional(),
  utmSource: z.string().trim().max(80).optional(),
  utmMedium: z.string().trim().max(80).optional(),
  utmCampaign: z.string().trim().max(80).optional(),
});

export async function GET() {
  try {
    const status = await getFreeWaitlistStatus();
    return apiSuccess(status, 200, { 'Cache-Control': 'private, no-store' });
  } catch (err: any) {
    return apiError(err?.message || 'Unable to load Free plan waitlist status.', 500);
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIP(request);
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

    await recordAttempt(rateKey);
    const result = await joinFreeWaitlist({
      email: parsed.data.email,
      name: parsed.data.name,
      source: parsed.data.source,
      utmSource: parsed.data.utmSource,
      utmMedium: parsed.data.utmMedium,
      utmCampaign: parsed.data.utmCampaign,
    });

    if (result.full && !result.joined && !result.alreadyJoined) {
      return apiError('The Free Cursis plan waitlist is full (300 spots claimed).', 409, {
        full: true,
        count: result.count,
        remaining: result.remaining,
        limit: result.limit,
      });
    }

    return apiSuccess(
      {
        ...result,
        message: result.alreadyJoined
          ? `You're already on the Free plan waitlist at #${result.position} of ${result.limit}.`
          : `You're on the Free plan waitlist (#${result.position} of ${result.limit}).`,
      },
      result.joined ? 201 : 200,
      { 'Cache-Control': 'private, no-store' }
    );
  } catch (err: any) {
    const msg = err?.message || 'Unable to join the Free plan waitlist.';
    const status = /valid email/i.test(msg) ? 400 : 500;
    return apiError(msg, status);
  }
}
