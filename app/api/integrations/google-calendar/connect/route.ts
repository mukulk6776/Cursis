import { NextResponse } from 'next/server';
import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { apiSuccess, apiError } from '@/lib/api/response';
import {
  buildGoogleCalendarAuthUrl,
  GoogleCalendarError,
} from '@/lib/integrations/google-calendar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function resolveAuthUrl(
  request: Request,
  options: { workspaceId?: string; returnTo?: string; popup?: boolean; switchAccount?: boolean }
) {
  const auth = await authorizeWorkspaceAccess(request, options.workspaceId || '');
  if (auth.errorResponse || !auth.user || !auth.workspaceId) {
    return { errorResponse: auth.errorResponse || apiError('Unauthorized', 401), authUrl: null };
  }

  const authUrl = buildGoogleCalendarAuthUrl({
    request,
    uid: auth.user.uid,
    email: auth.user.email,
    workspaceId: auth.workspaceId,
    returnTo: options.returnTo,
    popup: options.popup,
    switchAccount: options.switchAccount,
  });

  return { errorResponse: null, authUrl };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId') || '';
    const returnTo = searchParams.get('returnTo') || '/dashboard';
    const popup = searchParams.get('popup') === '1' || searchParams.get('popup') === 'true';
    const switchAccount = searchParams.get('switchAccount') === '1' || searchParams.get('switchAccount') === 'true';

    const { errorResponse, authUrl } = await resolveAuthUrl(request, {
      workspaceId,
      returnTo,
      popup,
      switchAccount,
    });
    if (errorResponse || !authUrl) return errorResponse!;

    return NextResponse.redirect(authUrl);
  } catch (error: any) {
    if (error instanceof GoogleCalendarError) {
      return apiError(error.message, error.statusCode, { code: error.code });
    }
    return apiError(error?.message || 'Failed to start Google Calendar OAuth', 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { errorResponse, authUrl } = await resolveAuthUrl(request, {
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : '',
      returnTo: typeof body.returnTo === 'string' ? body.returnTo : '/dashboard',
      popup: body.popup !== false,
      switchAccount: body.switchAccount === true,
    });
    if (errorResponse || !authUrl) return errorResponse!;

    return apiSuccess({ authUrl }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error: any) {
    if (error instanceof GoogleCalendarError) {
      return apiError(error.message, error.statusCode, { code: error.code });
    }
    return apiError(error?.message || 'Failed to start Google Calendar OAuth', 500);
  }
}
