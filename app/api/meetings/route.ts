import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { apiSuccess, apiError } from '@/lib/api/response';
import { getMeetings, createMeeting, deleteMeeting, updateMeeting } from '@/lib/db/meetings';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId') || '';

    const auth = await authorizeWorkspaceAccess(request, workspaceId);
    if (auth.errorResponse) return auth.errorResponse;

    const resolvedWsId = workspaceId || auth.user.workspaceId;
    const meetings = await getMeetings(resolvedWsId);
    return apiSuccess({ meetings });
  } catch (error: any) {
    return apiError(error.message || 'Failed to retrieve meetings', 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const workspaceId = body.workspaceId || '';

    const auth = await authorizeWorkspaceAccess(request, workspaceId);
    if (auth.errorResponse) return auth.errorResponse;
    const authUser = auth.user;

    const resolvedWsId = workspaceId || authUser.workspaceId;
    const title = body.title || body.name;
    if (!title || typeof title !== 'string' || !title.trim()) {
      return apiError('Meeting title is required', 400);
    }

    const meeting = await createMeeting(resolvedWsId, {
      id: body.id,
      title: title.trim(),
      projectId: body.projectId || body.project || undefined,
      meetingUrl: body.meetingUrl,
      generateLink: Boolean(body.generateLink),
      scheduledAt: body.scheduledAt,
      date: body.date,
      time: body.time,
      durationMinutes: body.durationMinutes || body.duration,
      duration: body.duration || body.durationMinutes,
      platform: body.platform,
      agenda: body.agenda,
      notes: body.notes,
      participants: body.participants || body.attendees || body.attendeeIds || [],
      attendees: body.attendees || body.participants || body.attendeeIds || [],
      hostId: authUser.uid,
      hostName: authUser.displayName,
    });

    return apiSuccess({ meeting }, 201);
  } catch (error: any) {
    return apiError(error.message || 'Failed to create meeting', error?.statusCode || 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { id, ...updates } = body;

    if (!id || typeof id !== 'string') {
      return apiError('Meeting ID is required for update', 400);
    }

    // Import getMeetingById to check workspace
    const { getMeetingById } = await import('@/lib/db/meetings');
    const existing = await getMeetingById(id);
    if (!existing) return apiError('Meeting not found', 404);

    const auth = await authorizeWorkspaceAccess(request, existing.workspaceId);
    if (auth.errorResponse) return auth.errorResponse;

    const meeting = await updateMeeting(id, updates);
    return apiSuccess({ meeting, message: 'Meeting updated successfully' });
  } catch (error: any) {
    return apiError(error.message || 'Failed to update meeting', error?.statusCode || 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return apiError('Meeting ID is required for deletion', 400);

    const { getMeetingById } = await import('@/lib/db/meetings');
    const existing = await getMeetingById(id);
    if (!existing) return apiError('Meeting not found', 404);

    const auth = await authorizeWorkspaceAccess(request, existing.workspaceId);
    if (auth.errorResponse) return auth.errorResponse;

    const canDelete =
      ['owner', 'admin', 'manager'].includes(auth.role) ||
      existing.hostId === auth.user.uid;
    if (!canDelete) {
      return apiError('Forbidden: Only workspace admins, managers, or the meeting host can delete this meeting.', 403);
    }

    const success = await deleteMeeting(id, existing.workspaceId);
    if (!success) {
      return apiError('Failed to permanently delete meeting', 500);
    }
    return apiSuccess({ success: true, id, message: 'Meeting deleted successfully' });
  } catch (error: any) {
    return apiError(error.message || 'Failed to delete meeting', 500);
  }
}
