import { getAuthOrError, apiSuccess, apiError } from '@/lib/api/response';
import { authorizeWorkspaceAccess, getUserWorkspaceRole } from '@/lib/auth/rbac';
import { getUserWorkspaces, createWorkspace, updateWorkspace } from '@/lib/db/workspaces';
import { generateWorkspaceAbbreviation } from '@/lib/dashboard/data';
import { isFounderEmail } from '@/lib/auth/founder';
import { getCollection } from '@/lib/mongodb';
import type { UserProfile } from '@/lib/db/types';
import { resolveActiveUserPlan } from '@/lib/plans';
import { getCurrentOrdisPeriod, resolveUserPaidAccess } from '@/lib/plans-server';

export async function GET(request: Request) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;
    const authUser = auth.user;

    const usersCol = await getCollection<UserProfile>('users');
    const workspaces = await getUserWorkspaces(authUser.uid);
    const ownerIds = Array.from(new Set(workspaces.map((w) => w.ownerId).filter(Boolean)));
    const ownerMap = new Map<string, UserProfile>();
    if (usersCol && ownerIds.length > 0) {
      const owners = await usersCol
        .find({ $or: [{ uid: { $in: ownerIds } }, { id: { $in: ownerIds } }] }, { projection: { uid: 1, id: 1, subscription: 1 } })
        .toArray();
      for (const o of owners) {
        if (o.uid) ownerMap.set(o.uid, o);
        if (o.id) ownerMap.set(o.id, o);
      }
    }

    const formatted = await Promise.all(workspaces.map(async (w) => {
      const workspaceRole = await getUserWorkspaceRole(authUser.uid, w.id);
      const ownerDoc = ownerMap.get(w.ownerId);
      const ownerActivePlan = ownerDoc?.subscription ? resolveActiveUserPlan(ownerDoc.subscription) : null;
      let resolvedTier: string = w.tier || 'free';
      if (ownerActivePlan) {
        resolvedTier = ownerActivePlan.plan;
      } else if (ownerDoc?.subscription) {
        resolvedTier = 'free';
      } else if (w.planExpiresAt) {
        const exp = Date.parse(w.planExpiresAt);
        if (!Number.isFinite(exp) || exp <= Date.now()) {
          resolvedTier = 'free';
        }
      }

      const currentPeriod = getCurrentOrdisPeriod();
      const ordisPromptsUsed = w.ordisUsage?.period === currentPeriod
        ? Math.max(0, Number(w.ordisUsage.promptsUsed) || 0)
        : 0;

      return {
        workspaceRole,
        id: w.id,
        name: w.name || 'Workspace',
        shortName: (w as any).shortName || generateWorkspaceAbbreviation(w.name || 'Workspace'),
        tier: resolvedTier,
        ordisPromptsUsed,
        ordisPromptsPeriod: currentPeriod,
        tagline: (w as any).tagline || 'Manage your team, not your templates',
        isCustomClient: Boolean((w as any).isCustomClient),
        badge: workspaceRole ? workspaceRole.charAt(0).toUpperCase() + workspaceRole.slice(1) : 'No access',
        color: (w as any).color || '#FF5500',
        ownerId: w.ownerId,
        memberCount: w.memberCount || 1,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
      };
    }));
    return apiSuccess({ workspaces: formatted });
  } catch (error: any) {
    return apiError(error.message || 'Failed to retrieve workspaces', 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;
    const authUser = auth.user;

    const usersCol = await getCollection<UserProfile>('users');
    const userDoc = usersCol
      ? await usersCol.findOne({ $or: [{ uid: authUser.uid }, { id: authUser.uid }] }, { projection: { subscription: 1 } })
      : null;
    const activePlan = resolveActiveUserPlan(userDoc?.subscription);
    const paidAccess = activePlan
      ? { hasPaidAccess: true }
      : await resolveUserPaidAccess(authUser.uid, authUser.workspaceId, userDoc?.subscription, authUser.email);
    if (!paidAccess.hasPaidAccess) {
      return apiError('An active Starter, Pro, or Business plan is required to create a workspace.', 402);
    }

    const body = await request.json().catch(() => ({}));
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return apiError('Workspace name is required', 400);
    }

    const workspaceId = await createWorkspace(authUser.uid, {
      ...body,
      tier: activePlan?.plan || body.tier || 'starter',
      name: body.name.trim(),
    });

    return apiSuccess({ workspaceId }, 201);
  } catch (error: any) {
    return apiError(error.message || 'Failed to create workspace', 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await getAuthOrError(request);
    if (auth.errorResponse) return auth.errorResponse;
    const authUser = auth.user;

    const body = await request.json().catch(() => ({}));
    const rawId = String(body.workspaceId || body.id || '').trim();
    const targetWsId =
      rawId && rawId !== 'ws_default' && rawId !== 'ws_public'
        ? rawId
        : ((authUser as any).workspaceId || `ws_${authUser.uid}`);

    const wsAuth = await authorizeWorkspaceAccess(request, targetWsId, ['owner', 'admin']);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;

    const name = body.name ? String(body.name).trim() : undefined;
    if (
      !name &&
      !body.tagline &&
      !body.settings &&
      !body.industry &&
      !body.accentColor &&
      !body.securityPolicies &&
      body.tier === undefined &&
      body.ordisMode === undefined &&
      body.teamSize === undefined
    ) {
      return apiError('At least one workspace attribute must be updated', 400);
    }

    const updates: any = {};
    if (name) {
      updates.name = name;
      updates.shortName = generateWorkspaceAbbreviation(name);
    }
    if (body.tagline !== undefined) updates.tagline = body.tagline;
    if (body.industry !== undefined) updates.industry = body.industry;
    if (body.teamSize !== undefined) updates.teamSize = body.teamSize;
    if (isFounderEmail(authUser.email) && body.tier !== undefined) updates.tier = body.tier;
    if (isFounderEmail(authUser.email) && body.ordisMode !== undefined) updates.ordisMode = body.ordisMode;
    if (body.settings) updates.settings = body.settings;
    if (body.securityPolicies) {
      updates.securityPolicies = body.securityPolicies;
      updates.settings = { ...(updates.settings || {}), securityPolicies: body.securityPolicies };
    }
    if (body.accentColor) updates.color = body.accentColor;

    const updated = await updateWorkspace(targetWsId, updates);
    if (!updated) {
      return apiError('Failed to update workspace in store', 500);
    }

    return apiSuccess({
      workspace: {
        id: updated.id,
        name: updated.name,
        shortName: (updated as any).shortName || generateWorkspaceAbbreviation(updated.name || 'Workspace'),
        tagline: (updated as any).tagline || 'Manage your team, not your templates',
        color: (updated as any).color || '#FF5500',
        updatedAt: updated.updatedAt,
      },
      message: 'Workspace updated successfully',
    });
  } catch (error: any) {
    return apiError(error.message || 'Failed to update workspace', 500);
  }
}
