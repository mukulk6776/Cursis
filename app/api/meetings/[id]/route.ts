import { getAuthOrError, apiSuccess, apiError } from '@/lib/api/response';
import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { getMeetingById, updateMeeting, deleteMeeting } from '@/lib/db/meetings';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const meeting = await getMeetingById(id);
    if (!meeting) {
      return apiError('Meeting not found', 404);
    }

    const wsAuth = await authorizeWorkspaceAccess(request, meeting.workspaceId);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;

    return apiSuccess({ meeting });
  } catch (error: any) {
    return apiError(error.message || 'Failed to retrieve meeting', 500);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const existing = await getMeetingById(id);
    if (!existing) {
      return apiError('Meeting not found', 404);
    }

    const wsAuth = await authorizeWorkspaceAccess(request, existing.workspaceId);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;

    const body = await request.json().catch(() => ({}));
    const updated = await updateMeeting(id, body);

    return apiSuccess({ meeting: updated });
  } catch (error: any) {
    return apiError(error.message || 'Failed to update meeting', error?.statusCode || 500);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const existing = await getMeetingById(id);
    if (!existing) {
      return apiError('Meeting not found', 404);
    }

    const wsAuth = await authorizeWorkspaceAccess(request, existing.workspaceId);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;

    const canDelete =
      ['owner', 'admin', 'manager'].includes(wsAuth.role) ||
      existing.hostId === wsAuth.user.uid;
    if (!canDelete) {
      return apiError('Forbidden: Only workspace admins, managers, or the meeting host can delete this meeting.', 403);
    }

    const success = await deleteMeeting(id, existing.workspaceId);
    if (!success) {
      return apiError('Failed to permanently delete meeting', 500);
    }
    return apiSuccess({ success: true, message: 'Meeting deleted successfully', id });
  } catch (error: any) {
    return apiError(error.message || 'Failed to delete meeting', 500);
  }
}
