import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { apiSuccess, apiError } from '@/lib/api/response';
import {
  deleteGoogleCalendarConnection,
  getGoogleCalendarStatus,
} from '@/lib/integrations/google-calendar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId') || '';

    const auth = await authorizeWorkspaceAccess(request, workspaceId);
    if (auth.errorResponse || !auth.user || !auth.workspaceId) {
      return auth.errorResponse || apiError('Unauthorized', 401);
    }

    const status = await getGoogleCalendarStatus(auth.user.uid, auth.workspaceId, request);
    return apiSuccess(status, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error: any) {
    return apiError(error?.message || 'Failed to inspect Google Calendar status', 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId') || '';

    const auth = await authorizeWorkspaceAccess(request, workspaceId);
    if (auth.errorResponse || !auth.user || !auth.workspaceId) {
      return auth.errorResponse || apiError('Unauthorized', 401);
    }

    await deleteGoogleCalendarConnection(auth.user.uid, auth.workspaceId);
    return apiSuccess({ disconnected: true }, 200, { 'Cache-Control': 'private, no-store' });
  } catch (error: any) {
    return apiError(error?.message || 'Failed to disconnect Google Calendar', 500);
  }
}
