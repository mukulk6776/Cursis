import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { apiSuccess, apiError } from '@/lib/api/response';
import {
  createGoogleMeetEvent,
  GoogleCalendarError,
} from '@/lib/integrations/google-calendar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : '';

    const auth = await authorizeWorkspaceAccess(request, workspaceId);
    if (auth.errorResponse || !auth.user || !auth.workspaceId) {
      return auth.errorResponse || apiError('Unauthorized', 401);
    }

    const result = await createGoogleMeetEvent({
      userId: auth.user.uid,
      workspaceId: auth.workspaceId,
      title: typeof body.title === 'string' ? body.title : typeof body.name === 'string' ? body.name : undefined,
      date: typeof body.date === 'string' ? body.date : undefined,
      time: typeof body.time === 'string' ? body.time : undefined,
      durationMinutes: Number(body.durationMinutes ?? body.duration) || 30,
      agenda: typeof body.agenda === 'string' ? body.agenda : undefined,
      timeZone: typeof body.timeZone === 'string' ? body.timeZone : undefined,
    });

    return apiSuccess(result, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error: any) {
    if (error instanceof GoogleCalendarError) {
      return apiError(error.message, error.statusCode, { code: error.code });
    }
    return apiError(error?.message || 'Failed to generate Google Meet link', 500);
  }
}
