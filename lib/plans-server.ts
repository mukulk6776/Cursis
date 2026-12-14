import { NextResponse } from 'next/server';
import { getCollection } from '@/lib/mongodb';
import { getUserWorkspaces, getWorkspace } from '@/lib/db/workspaces';
import { getProjects } from '@/lib/db/projects';
import { getTasks } from '@/lib/db/tasks';
import { inMemoryStore } from '@/lib/db/store';
import type { PlanAssignmentSource, UserPlanSubscription, UserProfile, Workspace } from '@/lib/db/types';
import { getPlanLimits, resolveActiveUserPlan, type PlanKey, type PlanLimits } from '@/lib/plans';

/**
 * Resolves effective plan limits for a workspace from persistent storage,
 * honoring owner's active subscription (including expiry/revocation) and workspace tier.
 */
export async function getWorkspacePlanLimits(
  workspaceId: string,
  userEmail?: string | null
): Promise<PlanLimits> {
  const cleanId = (workspaceId || '').trim();
  const ws = cleanId ? await getWorkspace(cleanId).catch(() => null) : null;

  let ownerActivePlan = null;
  let ownerHasRevokedOrExpiredSub = false;
  const ownerId = ws?.ownerId || (cleanId.startsWith('ws_usr_') ? cleanId.replace(/^ws_/, '') : '');

  if (ownerId) {
    try {
      const usersCol = await getCollection<UserProfile>('users');
      const ownerDoc = usersCol
        ? await usersCol.findOne({ $or: [{ uid: ownerId }, { id: ownerId }] })
        : inMemoryStore.users.get(ownerId);
      if (ownerDoc?.subscription) {
        ownerActivePlan = resolveActiveUserPlan(ownerDoc.subscription);
        if (!ownerActivePlan) {
          ownerHasRevokedOrExpiredSub = true;
        }
      }
    } catch {}
  }

  let effectiveTier = ws?.tier;
  if (ownerActivePlan) {
    effectiveTier = ownerActivePlan.plan;
  } else if (ownerHasRevokedOrExpiredSub) {
    effectiveTier = 'free';
  } else if (ws?.planExpiresAt) {
    const exp = Date.parse(ws.planExpiresAt);
    if (!Number.isFinite(exp) || exp <= Date.now()) {
      effectiveTier = 'free';
    }
  }

  return getPlanLimits(effectiveTier, userEmail, ownerActivePlan);
}

export interface UserPaidAccessResolution {
  hasPaidAccess: boolean;
  paidWorkspaceId: string | null;
}

/**
 * Checks whether a user has an active paid subscription of their own OR belongs to at least
 * one workspace covered by an active Starter, Pro, or Business plan.
 */
export async function resolveUserPaidAccess(
  userId: string,
  preferredWorkspaceId?: string | null,
  userSubscription?: UserPlanSubscription | null,
  userEmail?: string | null
): Promise<UserPaidAccessResolution> {
  const cleanUid = (userId || '').trim();
  const preferredWsId = (preferredWorkspaceId || '').trim() || (cleanUid ? `ws_${cleanUid}` : '');

  if (resolveActiveUserPlan(userSubscription)) {
    return {
      hasPaidAccess: true,
      paidWorkspaceId: preferredWsId || null,
    };
  }

  if (preferredWsId) {
    const preferredLimits = await getWorkspacePlanLimits(preferredWsId, userEmail).catch(() => null);
    if (preferredLimits?.isPaid) {
      return {
        hasPaidAccess: true,
        paidWorkspaceId: preferredWsId,
      };
    }
  }

  if (!cleanUid) {
    return { hasPaidAccess: false, paidWorkspaceId: null };
  }

  const workspaces = await getUserWorkspaces(cleanUid).catch(() => []);
  const otherWorkspaces = workspaces.filter((ws) => Boolean(ws?.id) && ws.id !== preferredWsId);
  if (otherWorkspaces.length > 0) {
    const resolved = await Promise.all(
      otherWorkspaces.map(async (ws) => {
        const limits = await getWorkspacePlanLimits(ws.id, userEmail).catch(() => null);
        return limits?.isPaid ? ws.id : null;
      })
    );
    const paidWorkspaceId = resolved.find((id): id is string => Boolean(id));
    if (paidWorkspaceId) {
      return {
        hasPaidAccess: true,
        paidWorkspaceId,
      };
    }
  }

  return { hasPaidAccess: false, paidWorkspaceId: null };
}

/**
 * Upgrades or sets a workspace tier upon successful payment or admin assignment.
 */
export async function upgradeWorkspacePlan(
  workspaceId: string,
  planKey: PlanKey,
  options?: {
    source?: PlanAssignmentSource;
    startedAt?: string;
    expiresAt?: string | null;
  }
): Promise<Workspace | null> {
  const cleanId = (workspaceId || '').trim();
  if (!cleanId) return null;

  const limits = getPlanLimits(planKey);
  const nextOrdisMode = limits.hasOrdisAi ? 'full_power' : 'chill';
  const now = new Date().toISOString();

  const existing = inMemoryStore.workspaces.get(cleanId);
  if (existing) {
    existing.tier = planKey;
    existing.ordisMode = nextOrdisMode;
    existing.updatedAt = now;
    if (options?.source) existing.planSource = options.source;
    if (options?.startedAt !== undefined) existing.planStartedAt = options.startedAt;
    if (options?.expiresAt !== undefined) existing.planExpiresAt = options.expiresAt;
    inMemoryStore.workspaces.set(cleanId, existing);
  }

  try {
    const col = await getCollection<Workspace>('workspaces');
    if (col) {
      const setPayload: Record<string, any> = {
        tier: planKey,
        ordisMode: nextOrdisMode,
        updatedAt: now,
      };
      if (options?.source) setPayload.planSource = options.source;
      if (options?.startedAt !== undefined) setPayload.planStartedAt = options.startedAt;
      if (options?.expiresAt !== undefined) setPayload.planExpiresAt = options.expiresAt;

      const updated = await col.findOneAndUpdate(
        { id: cleanId },
        { $set: setPayload },
        { returnDocument: 'after' }
      );
      if (updated) {
        inMemoryStore.workspaces.set(cleanId, updated);
        return updated;
      }
    }
  } catch (error) {
    console.warn('[Plans] Failed to persist workspace upgrade:', error);
  }

  return existing || null;
}

/**
 * Synchronizes plan tier across all workspaces owned by a user.
 */
export async function syncUserOwnedWorkspacesPlan(
  ownerUserId: string,
  planKey: PlanKey,
  options?: {
    source?: PlanAssignmentSource;
    startedAt?: string;
    expiresAt?: string | null;
  }
): Promise<string[]> {
  const cleanUid = (ownerUserId || '').trim();
  if (!cleanUid) return [];

  const limits = getPlanLimits(planKey);
  const nextOrdisMode = limits.hasOrdisAi ? 'full_power' : 'chill';
  const now = new Date().toISOString();
  const touchedIds = new Set<string>([`ws_${cleanUid}`]);

  for (const ws of inMemoryStore.workspaces.values()) {
    if (ws.ownerId === cleanUid || ws.id === `ws_${cleanUid}`) {
      ws.tier = planKey;
      ws.ordisMode = nextOrdisMode;
      ws.updatedAt = now;
      if (options?.source) ws.planSource = options.source;
      if (options?.startedAt !== undefined) ws.planStartedAt = options.startedAt;
      if (options?.expiresAt !== undefined) ws.planExpiresAt = options.expiresAt;
      inMemoryStore.workspaces.set(ws.id, ws);
      touchedIds.add(ws.id);
    }
  }

  try {
    const col = await getCollection<Workspace>('workspaces');
    if (col) {
      const filter = { $or: [{ ownerId: cleanUid }, { id: `ws_${cleanUid}` }] };
      const existingDocs = await col.find(filter, { projection: { id: 1 } }).toArray();
      for (const doc of existingDocs) {
        if (doc.id) touchedIds.add(doc.id);
      }

      const setPayload: Record<string, any> = {
        tier: planKey,
        ordisMode: nextOrdisMode,
        updatedAt: now,
      };
      if (options?.source) setPayload.planSource = options.source;
      if (options?.startedAt !== undefined) setPayload.planStartedAt = options.startedAt;
      if (options?.expiresAt !== undefined) setPayload.planExpiresAt = options.expiresAt;

      await col.updateMany(filter, { $set: setPayload });
    }
  } catch (error) {
    console.warn('[Plans] Failed to sync owned workspaces:', error);
  }

  return Array.from(touchedIds);
}

/**
 * Blocks access to Pro-only features (Ordis AI or My Day) for lower tiers.
 */
export async function requirePlanFeature(
  workspaceId: string,
  feature: 'ordis' | 'myday',
  userEmail?: string | null
): Promise<NextResponse | null> {
  const limits = await getWorkspacePlanLimits(workspaceId, userEmail);
  const allowed = feature === 'ordis' ? limits.hasOrdisAi : limits.hasMyDay;
  if (allowed) return null;

  const featureName = feature === 'ordis' ? 'Ordis AI' : 'My Day';
  return NextResponse.json(
    {
      success: false,
      error: `${featureName} is included on the Pro Plan ($20/mo). Upgrade your workspace to unlock ${featureName}.`,
      code: 'PLAN_UPGRADE_REQUIRED',
      requiredPlan: 'pro',
    },
    { status: 403 }
  );
}

export function getCurrentOrdisPeriod(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export interface OrdisQuotaResult {
  allowed: boolean;
  used: number;
  limit: number | null;
  remaining: number | null;
  period: string;
  response?: NextResponse;
}

/**
 * Atomically checks and consumes 1 Ordis AI prompt from the workspace's plan quota.
 * Starter Plan allows 5 prompts/month; Pro and Business plans have unlimited usage.
 */
export async function consumeOrdisPromptQuota(
  workspaceId: string,
  userEmail?: string | null
): Promise<OrdisQuotaResult> {
  const cleanId = (workspaceId || '').trim();
  const period = getCurrentOrdisPeriod();
  const limits = await getWorkspacePlanLimits(cleanId, userEmail);

  if (!limits.hasOrdisAi) {
    return {
      allowed: false,
      used: 0,
      limit: 0,
      remaining: 0,
      period,
      response: NextResponse.json(
        {
          success: false,
          error: 'Ordis AI requires an active Starter or Pro plan. Upgrade to unlock Ordis AI.',
          code: 'PLAN_UPGRADE_REQUIRED',
          requiredPlan: 'pro',
        },
        { status: 403 }
      ),
    };
  }

  if (limits.ordisPromptLimit === null) {
    return {
      allowed: true,
      used: 0,
      limit: null,
      remaining: null,
      period,
    };
  }

  const limit = limits.ordisPromptLimit;
  const nowIso = new Date().toISOString();

  try {
    const col = await getCollection<Workspace>('workspaces');
    if (col && cleanId) {
      const incDoc = await col.findOneAndUpdate(
        {
          id: cleanId,
          'ordisUsage.period': period,
          'ordisUsage.promptsUsed': { $lt: limit },
        },
        {
          $inc: { 'ordisUsage.promptsUsed': 1 },
          $set: { 'ordisUsage.updatedAt': nowIso },
        },
        { returnDocument: 'after' }
      );

      if (incDoc) {
        inMemoryStore.workspaces.set(cleanId, incDoc);
        const used = Math.max(1, Number(incDoc.ordisUsage?.promptsUsed) || 1);
        return {
          allowed: true,
          used,
          limit,
          remaining: Math.max(0, limit - used),
          period,
        };
      }

      const initDoc = await col.findOneAndUpdate(
        {
          id: cleanId,
          'ordisUsage.period': { $ne: period },
        },
        {
          $set: {
            ordisUsage: { period, promptsUsed: 1, updatedAt: nowIso },
          },
        },
        { returnDocument: 'after' }
      );

      if (initDoc) {
        inMemoryStore.workspaces.set(cleanId, initDoc);
        return {
          allowed: true,
          used: 1,
          limit,
          remaining: Math.max(0, limit - 1),
          period,
        };
      }

      const existing = await col.findOne({ id: cleanId });
      const used = existing?.ordisUsage?.period === period
        ? Math.max(limit, Number(existing.ordisUsage.promptsUsed) || limit)
        : limit;
      return {
        allowed: false,
        used,
        limit,
        remaining: 0,
        period,
        response: NextResponse.json(
          {
            success: false,
            error: `You have reached your ${limit}-prompt Ordis AI limit on Starter. Buy the Pro Plan ($20/mo) for unlimited usage.`,
            code: 'ORDIS_PROMPT_LIMIT_REACHED',
            requiredPlan: 'pro',
            limit,
            used,
            remaining: 0,
            period,
          },
          { status: 403 }
        ),
      };
    }
  } catch (err) {
    console.warn('[Plans] Ordis quota DB update notice:', err);
  }

  // In-memory store fallback when DB is absent
  const memWs = cleanId ? inMemoryStore.workspaces.get(cleanId) : undefined;
  const prevUsed = memWs?.ordisUsage?.period === period ? (Number(memWs.ordisUsage.promptsUsed) || 0) : 0;
  if (prevUsed >= limit) {
    return {
      allowed: false,
      used: prevUsed,
      limit,
      remaining: 0,
      period,
      response: NextResponse.json(
        {
          success: false,
          error: `You have reached your ${limit}-prompt Ordis AI limit on Starter. Buy the Pro Plan ($20/mo) for unlimited usage.`,
          code: 'ORDIS_PROMPT_LIMIT_REACHED',
          requiredPlan: 'pro',
          limit,
          used: prevUsed,
          remaining: 0,
          period,
        },
        { status: 403 }
      ),
    };
  }

  const nextUsed = prevUsed + 1;
  if (memWs) {
    memWs.ordisUsage = { period, promptsUsed: nextUsed, updatedAt: nowIso };
    inMemoryStore.workspaces.set(cleanId, memWs);
  }
  return {
    allowed: true,
    used: nextUsed,
    limit,
    remaining: Math.max(0, limit - nextUsed),
    period,
  };
}

/**
 * Checks whether creating another project exceeds the workspace plan cap.
 */
export async function checkProjectCreationLimit(
  workspaceId: string,
  userEmail?: string | null
): Promise<NextResponse | null> {
  const limits = await getWorkspacePlanLimits(workspaceId, userEmail);
  if (limits.maxProjects === null) return null;

  const projects = await getProjects(workspaceId).catch(() => []);
  if (projects.length >= limits.maxProjects) {
    return NextResponse.json(
      {
        success: false,
        error: `Project limit reached (${limits.maxProjects} projects max on ${limits.name}). Upgrade to Pro ($20/mo) for unlimited projects.`,
        code: 'PLAN_LIMIT_REACHED',
        requiredPlan: 'pro',
      },
      { status: 403 }
    );
  }
  return null;
}

/**
 * Checks whether adding a task under a specific project exceeds the plan's per-project cap.
 * Standalone tasks (no projectId) are unrestricted per Starter/Pro rules.
 */
export async function checkTaskPerProjectLimit(
  workspaceId: string,
  projectId?: string | null,
  userEmail?: string | null
): Promise<NextResponse | null> {
  const cleanProjId = (projectId || '').trim();
  if (!cleanProjId) return null;

  const limits = await getWorkspacePlanLimits(workspaceId, userEmail);
  if (limits.maxTasksPerProject === null) return null;

  const projectTasks = await getTasks(workspaceId, { projectId: cleanProjId }).catch(() => []);
  if (projectTasks.length >= limits.maxTasksPerProject) {
    return NextResponse.json(
      {
        success: false,
        error: `Task limit reached (${limits.maxTasksPerProject} tasks per project max on ${limits.name}). Upgrade to Pro ($20/mo) for unlimited tasks.`,
        code: 'PLAN_LIMIT_REACHED',
        requiredPlan: 'pro',
      },
      { status: 403 }
    );
  }
  return null;
}
