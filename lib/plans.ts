import {
  type UserPlanSubscription,
  type WorkspaceTier,
} from '@/lib/db/types';
import type { ActivePlanSummary } from '@/lib/dashboard/types';

export type PlanKey = 'free' | 'starter' | 'pro' | 'business';
export type PaidPlanKey = 'starter' | 'pro' | 'business';

export interface PlanLimits {
  id: PlanKey;
  name: string;
  subtitle: string;
  isPaid: boolean;
  priceUsd: number | null; // null = Contact Us / custom quote
  originalPriceUsd?: number;
  priceInr?: number | null;
  originalPriceInr?: number;
  recommended?: boolean;
  maxMembers: number;
  maxProjects: number | null; // null = unlimited
  maxTasksPerProject: number | null; // null = unlimited
  hasOrdisAi: boolean;
  ordisPromptLimit: number | null; // null = unlimited, number = monthly workspace limit
  hasMyDay: boolean;
  features: string[];
  excludedFeatures?: string[];
}

export const PLAN_CATALOG: Record<PlanKey, PlanLimits> = {
  // Internal sentinel when an account/workspace has no active paid subscription.
  // Never exposed publicly or granted workspace access.
  free: {
    id: 'free',
    name: 'No Active Plan',
    subtitle: 'Choose Starter, Pro, or Business to activate a Cursis workspace',
    isPaid: false,
    priceUsd: null,
    priceInr: null,
    maxMembers: 0,
    maxProjects: 0,
    maxTasksPerProject: 0,
    hasOrdisAi: false,
    ordisPromptLimit: 0,
    hasMyDay: false,
    features: [],
    excludedFeatures: ['Active paid plan required to access workspaces'],
  },
  starter: {
    id: 'starter',
    name: 'Starter Plan',
    subtitle: 'For individuals and small teams',
    isPaid: true,
    priceUsd: 9,
    originalPriceUsd: 19,
    priceInr: 749,
    originalPriceInr: 1599,
    maxMembers: 6,
    maxProjects: 10,
    maxTasksPerProject: 5,
    hasOrdisAi: true,
    ordisPromptLimit: 5,
    hasMyDay: false,
    features: [
      '6 team members',
      '5 tasks per project',
      '10 projects',
      'Ordis AI (up to 5 prompts / month)',
      'Full access to Tasks, Calendar, Meetings, Inbox, Documents, CRM & Analytics',
      'Integrations & Workspace Settings',
    ],
    excludedFeatures: ['Limited to 5 Ordis AI prompts / month', 'No access to My Day feature'],
  },
  pro: {
    id: 'pro',
    name: 'Pro Plan',
    subtitle: 'For growing teams and startups',
    isPaid: true,
    priceUsd: 20,
    originalPriceUsd: 39,
    priceInr: 1699,
    originalPriceInr: 3299,
    recommended: true,
    maxMembers: 10,
    maxProjects: null,
    maxTasksPerProject: null,
    hasOrdisAi: true,
    ordisPromptLimit: null,
    hasMyDay: true,
    features: [
      '10 team members',
      'Unlimited tasks',
      'Unlimited projects',
      'Unlimited Ordis AI usage',
      'Access to My Day feature & all workspace tools',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    subtitle: 'For established companies and organizations',
    isPaid: true,
    priceUsd: null,
    priceInr: null,
    maxMembers: 100,
    maxProjects: null,
    maxTasksPerProject: null,
    hasOrdisAi: true,
    ordisPromptLimit: null,
    hasMyDay: true,
    features: [
      'Custom team management solutions',
      'Custom AI agents and workflows',
      'Dedicated Ordis AI configuration',
      'Custom dashboards',
      'Advanced business analytics',
      'Dedicated onboarding',
      'Custom workspace configuration',
      'Dedicated account assistance',
      'Tailored automation solutions',
      'Custom development based on business requirements',
    ],
  },
};

export const PUBLIC_PLANS = [PLAN_CATALOG.starter, PLAN_CATALOG.pro, PLAN_CATALOG.business] as const;

export function isPaidPlanKey(tier?: WorkspaceTier | string | null): boolean {
  const normalized = String(tier || '').trim().toLowerCase();
  return normalized === 'starter' || normalized === 'pro' || normalized === 'business' || normalized === 'paid';
}

export function hasPaidPlanAccess(
  tier?: WorkspaceTier | string | null,
  _userEmail?: string | null,
  activePlan?: ActivePlanSummary | null
): boolean {
  if (activePlan && activePlan.status === 'active') {
    return isPaidPlanKey(activePlan.plan);
  }
  return isPaidPlanKey(tier);
}

/**
 * Resolves a user's active purchased or admin-assigned plan for display.
 * Returns null if the user has no plan, or if the plan is revoked or expired.
 */
export function resolveActiveUserPlan(
  subscription?: UserPlanSubscription | null
): ActivePlanSummary | null {
  if (!subscription || subscription.status !== 'active') {
    return null;
  }
  if (subscription.source !== 'purchased' && subscription.source !== 'admin') {
    return null;
  }
  const normalizedPlan = String(subscription.plan || '').trim().toLowerCase();
  if (normalizedPlan !== 'starter' && normalizedPlan !== 'pro' && normalizedPlan !== 'business') {
    return null;
  }
  if (subscription.expiresAt) {
    const expiryMs = Date.parse(subscription.expiresAt);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
      return null;
    }
  }
  return {
    plan: normalizedPlan,
    planName: PLAN_CATALOG[normalizedPlan].name,
    status: 'active',
    source: subscription.source,
    startedAt: subscription.startedAt,
    expiresAt: subscription.expiresAt || null,
  };
}

export function resolvePlanKey(
  tier?: WorkspaceTier | string | null,
  _userEmail?: string | null,
  activePlan?: ActivePlanSummary | null
): PlanKey {
  if (activePlan && activePlan.status === 'active') {
    return activePlan.plan;
  }
  const normalized = String(tier || 'free').trim().toLowerCase();
  if (normalized === 'business') return 'business';
  if (normalized === 'pro' || normalized === 'paid') return 'pro';
  if (normalized === 'starter') return 'starter';
  return 'free';
}

export function getPlanLimits(
  tier?: WorkspaceTier | string | null,
  userEmail?: string | null,
  activePlan?: ActivePlanSummary | null
): PlanLimits {
  return PLAN_CATALOG[resolvePlanKey(tier, userEmail, activePlan)];
}
