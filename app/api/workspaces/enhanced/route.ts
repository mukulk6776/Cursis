import { getUserWorkspaceRole } from '@/lib/auth/rbac';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { apiSuccess, apiError } from '@/lib/api/response';
import { verifySessionToken, isSessionRevoked } from '@/lib/auth/session';
import { getCollection } from '@/lib/mongodb';
import type { UserProfile } from '@/lib/db/types';
import { resolveUserPaidAccess } from '@/lib/plans-server';
import {
  createWorkspace,
  getUserWorkspaces,
  getWorkspace,
  hasWorkspaceAccess
} from '@/lib/db/workspaces-enhanced';

/**
 * GET /api/workspaces - Get all user's workspaces
 * POST /api/workspaces - Create new workspace
 */

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '') || request.headers.get('cookie')?.match(/cursis_session=([^;]+)/)?.[1];

    if (!token) {
      return apiError('Authentication required', 401);
    }

    const session = verifySessionToken(token);
    if (!session || await isSessionRevoked(session)) {
      return apiError('Invalid or expired session', 401);
    }

    const usersCol = await getCollection<UserProfile>('users');
    const userDoc = usersCol
      ? await usersCol.findOne({ $or: [{ uid: session.uid }, { id: session.uid }] }, { projection: { subscription: 1 } })
      : null;
    const paidAccess = await resolveUserPaidAccess(session.uid, session.workspaceId, userDoc?.subscription, session.email);
    if (!paidAccess.hasPaidAccess) {
      return apiError('An active Starter, Pro, or Business plan is required to create a workspace.', 402);
    }

    const workspaces = await getUserWorkspaces(session.uid);

    return apiSuccess({
      workspaces: await Promise.all(workspaces.map(async w => ({
        workspaceId: w.workspaceId,
        name: w.name,
        slug: w.slug,
        role: await getUserWorkspaceRole(session.uid, w.id || w.workspaceId),
        memberCount: w.memberCount || w.members?.length || 1,
        createdAt: w.createdAt,
        settings: w.settings,
      }))),
    });
  } catch (error: any) {
    console.error('Get workspaces error:', error);
    return apiError(error.message || 'Failed to fetch workspaces', 500);
  }
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '') || request.headers.get('cookie')?.match(/cursis_session=([^;]+)/)?.[1];

    if (!token) {
      return apiError('Authentication required', 401);
    }

    const session = verifySessionToken(token);
    if (!session || await isSessionRevoked(session)) {
      return apiError('Invalid or expired session', 401);
    }

    const usersCol = await getCollection<UserProfile>('users');
    const userDoc = usersCol
      ? await usersCol.findOne({ $or: [{ uid: session.uid }, { id: session.uid }] }, { projection: { subscription: 1 } })
      : null;
    const paidAccess = await resolveUserPaidAccess(session.uid, session.workspaceId, userDoc?.subscription, session.email);
    if (!paidAccess.hasPaidAccess) {
      return apiError('An active Starter, Pro, or Business plan is required to create a workspace.', 402);
    }

    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();

    if (!name) {
      return apiError('Workspace name is required', 400);
    }

    if (name.length < 3) {
      return apiError('Workspace name must be at least 3 characters', 400);
    }

    const workspace = await createWorkspace({
      name,
      ownerId: session.uid,
      ownerEmail: session.email,
    });

    return apiSuccess({
      message: 'Workspace created successfully',
      workspace: {
        workspaceId: workspace.workspaceId,
        name: workspace.name,
        slug: workspace.slug,
        url: `/dashboard?workspace=${workspace.workspaceId || workspace.id}`,
      },
    }, 201);
  } catch (error: any) {
    console.error('Create workspace error:', error);
    return apiError(error.message || 'Failed to create workspace', 500);
  }
}
