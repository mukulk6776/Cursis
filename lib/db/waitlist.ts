import { getDb } from '@/lib/mongodb';
import { EMAIL_REGEX } from './team';

export const FREE_WAITLIST_CAP = 300;
const WAITLIST_COLLECTION = 'free_waitlist';
const COUNTERS_COLLECTION = 'counters';
const COUNTER_ID = 'free_plan_waitlist';

export interface FreeWaitlistEntry {
  id: string;
  email: string;
  name?: string;
  plan: 'free';
  position: number;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  createdAt: string;
}

export interface FreeWaitlistStatus {
  count: number;
  remaining: number;
  limit: number;
  full: boolean;
}

export interface JoinFreeWaitlistResult extends FreeWaitlistStatus {
  joined: boolean;
  alreadyJoined: boolean;
  position?: number;
}

const inMemoryWaitlist = new Map<string, FreeWaitlistEntry>();
let indexesEnsured = false;

function buildStatus(rawCount: number): FreeWaitlistStatus {
  const count = Math.min(FREE_WAITLIST_CAP, Math.max(0, rawCount));
  const remaining = Math.max(0, FREE_WAITLIST_CAP - count);
  return {
    count,
    remaining,
    limit: FREE_WAITLIST_CAP,
    full: remaining === 0,
  };
}

export async function getFreeWaitlistStatus(): Promise<FreeWaitlistStatus> {
  try {
    const db = await getDb();
    if (db) {
      const count = await db.collection<FreeWaitlistEntry>(WAITLIST_COLLECTION).countDocuments();
      return buildStatus(count);
    }
  } catch (err) {
    console.warn('[waitlist] Failed to read Mongo count:', err instanceof Error ? err.message : 'unknown');
  }

  return buildStatus(inMemoryWaitlist.size);
}

export async function joinFreeWaitlist(params: {
  email: string;
  name?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}): Promise<JoinFreeWaitlistResult> {
  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const cleanName = params.name ? String(params.name).trim().slice(0, 80) : undefined;
  const cleanSource = params.source ? String(params.source).trim().slice(0, 40) : 'waitlist_page';
  const cleanUtmSource = params.utmSource ? String(params.utmSource).trim().slice(0, 80) : undefined;
  const cleanUtmMedium = params.utmMedium ? String(params.utmMedium).trim().slice(0, 80) : undefined;
  const cleanUtmCampaign = params.utmCampaign ? String(params.utmCampaign).trim().slice(0, 80) : undefined;
  const nowIso = new Date().toISOString();

  try {
    const db = await getDb();
    if (db) {
      const waitlistCol = db.collection<FreeWaitlistEntry>(WAITLIST_COLLECTION);
      const countersCol = db.collection<{ _id: string; seq: number }>(COUNTERS_COLLECTION);

      if (!indexesEnsured) {
        indexesEnsured = true;
        await waitlistCol.createIndex({ email: 1 }, { unique: true }).catch(() => {
          indexesEnsured = false;
        });
      }

      const existing = await waitlistCol.findOne({ email: cleanEmail });
      if (existing) {
        const status = await getFreeWaitlistStatus();
        return {
          ...status,
          joined: false,
          alreadyJoined: true,
          position: existing.position,
        };
      }

      const currentCount = await waitlistCol.countDocuments();
      try {
        await countersCol.updateOne(
          { _id: COUNTER_ID },
          { $setOnInsert: { seq: currentCount } },
          { upsert: true }
        );
      } catch (upsertErr: any) {
        if (upsertErr?.code !== 11000) throw upsertErr;
      }

      const counterDoc = await countersCol.findOneAndUpdate(
        { _id: COUNTER_ID, seq: { $lt: FREE_WAITLIST_CAP } },
        { $inc: { seq: 1 } },
        { returnDocument: 'after' }
      );

      if (!counterDoc) {
        return {
          ...buildStatus(FREE_WAITLIST_CAP),
          joined: false,
          alreadyJoined: false,
        };
      }

      const position = counterDoc.seq;
      const entry: FreeWaitlistEntry = {
        id: `wl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        email: cleanEmail,
        ...(cleanName ? { name: cleanName } : {}),
        plan: 'free',
        position,
        source: cleanSource,
        ...(cleanUtmSource ? { utmSource: cleanUtmSource } : {}),
        ...(cleanUtmMedium ? { utmMedium: cleanUtmMedium } : {}),
        ...(cleanUtmCampaign ? { utmCampaign: cleanUtmCampaign } : {}),
        createdAt: nowIso,
      };

      try {
        await waitlistCol.insertOne(entry);
      } catch (insertErr: any) {
        // Roll back counter reservation and return existing row if concurrent duplicate email arrived.
        await countersCol.updateOne({ _id: COUNTER_ID, seq: { $gt: 0 } }, { $inc: { seq: -1 } }).catch(() => {});
        if (insertErr?.code === 11000) {
          const dup = await waitlistCol.findOne({ email: cleanEmail });
          const status = await getFreeWaitlistStatus();
          return {
            ...status,
            joined: false,
            alreadyJoined: true,
            position: dup?.position,
          };
        }
        throw insertErr;
      }

      const status = await getFreeWaitlistStatus();
      return {
        ...status,
        joined: true,
        alreadyJoined: false,
        position,
      };
    }
  } catch (err: any) {
    if (/valid email/i.test(err?.message || '')) {
      throw err;
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Waitlist storage is temporarily unavailable. Please try again shortly.');
    }
  }

  // Local non-production fallback when MongoDB is offline
  const existingMem = inMemoryWaitlist.get(cleanEmail);
  if (existingMem) {
    return {
      ...buildStatus(inMemoryWaitlist.size),
      joined: false,
      alreadyJoined: true,
      position: existingMem.position,
    };
  }

  if (inMemoryWaitlist.size >= FREE_WAITLIST_CAP) {
    return {
      ...buildStatus(FREE_WAITLIST_CAP),
      joined: false,
      alreadyJoined: false,
    };
  }

  const position = inMemoryWaitlist.size + 1;
  inMemoryWaitlist.set(cleanEmail, {
    id: `wl_mem_${position}`,
    email: cleanEmail,
    ...(cleanName ? { name: cleanName } : {}),
    plan: 'free',
    position,
    source: cleanSource,
    ...(cleanUtmSource ? { utmSource: cleanUtmSource } : {}),
    ...(cleanUtmMedium ? { utmMedium: cleanUtmMedium } : {}),
    ...(cleanUtmCampaign ? { utmCampaign: cleanUtmCampaign } : {}),
    createdAt: nowIso,
  });

  return {
    ...buildStatus(inMemoryWaitlist.size),
    joined: true,
    alreadyJoined: false,
    position,
  };
}
