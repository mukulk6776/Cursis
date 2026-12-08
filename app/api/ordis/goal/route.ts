import { apiSuccess, apiError } from '@/lib/api/response';
import { authorizeWorkspaceAccess } from '@/lib/auth/rbac';
import { OrdisEngine } from '@/lib/ordis/server';
import { inMemoryStore } from '@/lib/db/store';
import { getDb } from '@/lib/mongodb';
import { consumeOrdisPromptQuota, requirePlanFeature } from '@/lib/plans-server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawWorkspaceId = searchParams.get('workspaceId') || '';

    const wsAuth = await authorizeWorkspaceAccess(request, rawWorkspaceId);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;
    const planBlock = await requirePlanFeature(wsAuth.workspaceId, 'ordis', wsAuth.user.email);
    if (planBlock) return planBlock;

    let goals: any[] = [];
    try {
      const db = await getDb();
      if (db) {
        goals = await db.collection('goal_plans').find({ workspaceId: wsAuth.workspaceId }).toArray();
      }
    } catch (e) {
      console.warn('MongoDB goal plans fetch notice:', e);
    }
    if (goals.length === 0) {
      goals = Array.from(inMemoryStore.goalPlans.values()).filter((g) => g.workspaceId === wsAuth.workspaceId);
    }

    return apiSuccess({ goals });
  } catch (error: any) {
    return apiError(error.message || 'Internal Server Error', 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawWorkspaceId = body.workspaceId || '';

    const wsAuth = await authorizeWorkspaceAccess(request, rawWorkspaceId);
    if (wsAuth.errorResponse) return wsAuth.errorResponse;
    const planBlock = await requirePlanFeature(wsAuth.workspaceId, 'ordis', wsAuth.user.email);
    if (planBlock) return planBlock;
    const quota = await consumeOrdisPromptQuota(wsAuth.workspaceId, wsAuth.user.email);
    if (!quota.allowed && quota.response) return quota.response;

    if (!body.goal) {
      return apiError('Goal description is required', 400);
    }

    const plan = await OrdisEngine.solveGoal(wsAuth.workspaceId, body.goal);
    return apiSuccess({ plan }, 201);
  } catch (error: any) {
    return apiError(error.message || 'Internal Server Error', 500);
  }
}
