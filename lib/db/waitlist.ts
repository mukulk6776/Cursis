import crypto from 'crypto';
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
  ipHash?: string;
  deviceHash?: string;
  clientDeviceHash?: string;
  createdAt: string;
}

export interface FreeWaitlistStatus {
  count: number;
  remaining: number;
  limit: number;
  full: boolean;
  alreadyReserved?: boolean;
  reservedPosition?: number;
}

export interface JoinFreeWaitlistResult extends FreeWaitlistStatus {
  joined: boolean;
  alreadyJoined: boolean;
  blockedByDeviceOrIp: boolean;
  position?: number;
}

const inMemoryWaitlist = new Map<string, FreeWaitlistEntry>();
let indexesEnsured = false;

function hashIdentifier(value?: string | null): string | undefined {
  const clean = String(value || '').trim();
  if (!clean) return undefined;
  const secret = process.env.SESSION_SECRET || 'cursis-waitlist-salt-v1';
  return crypto.createHmac('sha256', secret).update(clean).digest('hex');
}

function normalizeIpHash(ip?: string | null): string | undefined {
  const clean = String(ip || '').trim().toLowerCase();
  if (!clean || clean === 'unknown') return undefined;
  return hashIdentifier(`ip:${clean}`);
}

function normalizeDeviceHash(deviceId?: string | null): string | undefined {
  const clean = String(deviceId || '').trim();
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(clean)) return undefined;
  return hashIdentifier(`dev:${clean}`);
}

function buildStatus(rawCount: number, matched?: Pick<FreeWaitlistEntry, 'position'> | null): FreeWaitlistStatus {
  const count = Math.min(FREE_WAITLIST_CAP, Math.max(0, rawCount));
  const remaining = Math.max(0, FREE_WAITLIST_CAP - count);
  return {
    count,
    remaining,
    limit: FREE_WAITLIST_CAP,
    full: remaining === 0,
    ...(matched ? { alreadyReserved: true, reservedPosition: matched.position } : {}),
  };
}

function buildDeviceOrIpFilter(params: {
  ipHash?: string;
  deviceHash?: string;
  clientDeviceHash?: string;
}): Array<Record<string, any>> {
  const orClauses: Array<Record<string, any>> = [];
  if (params.ipHash) orClauses.push({ ipHash: params.ipHash });
  if (params.deviceHash) {
    orClauses.push({ deviceHash: params.deviceHash });
    orClauses.push({ clientDeviceHash: params.deviceHash });
  }
  if (params.clientDeviceHash) {
    orClauses.push({ clientDeviceHash: params.clientDeviceHash });
    orClauses.push({ deviceHash: params.clientDeviceHash });
  }
  return orClauses;
}

function matchesInMemoryDeviceOrIp(
  entry: FreeWaitlistEntry,
  hashes: { ipHash?: string; deviceHash?: string; clientDeviceHash?: string }
): boolean {
  if (hashes.ipHash && entry.ipHash === hashes.ipHash) return true;
  if (hashes.deviceHash && (entry.deviceHash === hashes.deviceHash || entry.clientDeviceHash === hashes.deviceHash)) {
    return true;
  }
  if (hashes.clientDeviceHash && (entry.clientDeviceHash === hashes.clientDeviceHash || entry.deviceHash === hashes.clientDeviceHash)) {
    return true;
  }
  return false;
}

export async function getFreeWaitlistStatus(identity?: {
  ip?: string | null;
  deviceId?: string | null;
  clientDeviceId?: string | null;
}): Promise<FreeWaitlistStatus> {
  const ipHash = normalizeIpHash(identity?.ip);
  const deviceHash = normalizeDeviceHash(identity?.deviceId);
  const clientDeviceHash = normalizeDeviceHash(identity?.clientDeviceId);

  try {
    const db = await getDb();
    if (db) {
      const col = db.collection<FreeWaitlistEntry>(WAITLIST_COLLECTION);
      const count = await col.countDocuments();
      const orClauses = buildDeviceOrIpFilter({ ipHash, deviceHash, clientDeviceHash });
      const existing = orClauses.length > 0 ? await col.findOne({ $or: orClauses }) : null;
      return buildStatus(count, existing);
    }
  } catch (err) {
    console.warn('[waitlist] Failed to read Mongo status:', err instanceof Error ? err.message : 'unknown');
  }

  let matchedMem: FreeWaitlistEntry | null = null;
  if (ipHash || deviceHash || clientDeviceHash) {
    for (const entry of inMemoryWaitlist.values()) {
      if (matchesInMemoryDeviceOrIp(entry, { ipHash, deviceHash, clientDeviceHash })) {
        matchedMem = entry;
        break;
      }
    }
  }
  return buildStatus(inMemoryWaitlist.size, matchedMem);
}

export async function joinFreeWaitlist(params: {
  email: string;
  name?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  ip?: string | null;
  deviceId?: string | null;
  clientDeviceId?: string | null;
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
  const ipHash = normalizeIpHash(params.ip);
  const deviceHash = normalizeDeviceHash(params.deviceId);
  const clientDeviceHash = normalizeDeviceHash(params.clientDeviceId);
  const nowIso = new Date().toISOString();

  try {
    const db = await getDb();
    if (db) {
      const waitlistCol = db.collection<FreeWaitlistEntry>(WAITLIST_COLLECTION);
      const countersCol = db.collection<{ _id: string; seq: number }>(COUNTERS_COLLECTION);

      if (!indexesEnsured) {
        indexesEnsured = true;
        await Promise.all([
          waitlistCol.createIndex({ email: 1 }, { unique: true }),
          waitlistCol.createIndex({ ipHash: 1 }, { unique: true, partialFilterExpression: { ipHash: { $type: 'string' } } }),
          waitlistCol.createIndex({ deviceHash: 1 }, { unique: true, partialFilterExpression: { deviceHash: { $type: 'string' } } }),
          waitlistCol.createIndex({ clientDeviceHash: 1 }, { unique: true, partialFilterExpression: { clientDeviceHash: { $type: 'string' } } }),
        ]).catch(() => {
          indexesEnsured = false;
        });
      }

      const existingByEmail = await waitlistCol.findOne({ email: cleanEmail });
      if (existingByEmail) {
        const status = await getFreeWaitlistStatus({ ip: params.ip, deviceId: params.deviceId, clientDeviceId: params.clientDeviceId });
        return {
          ...status,
          alreadyReserved: true,
          reservedPosition: existingByEmail.position,
          joined: false,
          alreadyJoined: true,
          blockedByDeviceOrIp: false,
          position: existingByEmail.position,
        };
      }

      const orClauses = buildDeviceOrIpFilter({ ipHash, deviceHash, clientDeviceHash });
      if (orClauses.length > 0) {
        const existingByDeviceOrIp = await waitlistCol.findOne({ $or: orClauses });
        if (existingByDeviceOrIp) {
          const count = await waitlistCol.countDocuments();
          return {
            ...buildStatus(count, existingByDeviceOrIp),
            joined: false,
            alreadyJoined: false,
            blockedByDeviceOrIp: true,
            position: existingByDeviceOrIp.position,
          };
        }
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
          blockedByDeviceOrIp: false,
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
        ...(ipHash ? { ipHash } : {}),
        ...(deviceHash ? { deviceHash } : {}),
        ...(clientDeviceHash ? { clientDeviceHash } : {}),
        createdAt: nowIso,
      };

      try {
        await waitlistCol.insertOne(entry);
      } catch (insertErr: any) {
        await countersCol.updateOne({ _id: COUNTER_ID, seq: { $gt: 0 } }, { $inc: { seq: -1 } }).catch(() => {});
        if (insertErr?.code === 11000) {
          const dupEmail = await waitlistCol.findOne({ email: cleanEmail });
          if (dupEmail) {
            const status = await getFreeWaitlistStatus({ ip: params.ip, deviceId: params.deviceId, clientDeviceId: params.clientDeviceId });
            return {
              ...status,
              alreadyReserved: true,
              reservedPosition: dupEmail.position,
              joined: false,
              alreadyJoined: true,
              blockedByDeviceOrIp: false,
              position: dupEmail.position,
            };
          }
          const dupDeviceOrIp = orClauses.length > 0 ? await waitlistCol.findOne({ $or: orClauses }) : null;
          const count = await waitlistCol.countDocuments();
          return {
            ...buildStatus(count, dupDeviceOrIp),
            joined: false,
            alreadyJoined: false,
            blockedByDeviceOrIp: true,
            position: dupDeviceOrIp?.position,
          };
        }
        throw insertErr;
      }

      const count = await waitlistCol.countDocuments();
      return {
        ...buildStatus(count, entry),
        joined: true,
        alreadyJoined: false,
        blockedByDeviceOrIp: false,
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
      ...buildStatus(inMemoryWaitlist.size, existingMem),
      joined: false,
      alreadyJoined: true,
      blockedByDeviceOrIp: false,
      position: existingMem.position,
    };
  }

  for (const entry of inMemoryWaitlist.values()) {
    if (matchesInMemoryDeviceOrIp(entry, { ipHash, deviceHash, clientDeviceHash })) {
      return {
        ...buildStatus(inMemoryWaitlist.size, entry),
        joined: false,
        alreadyJoined: false,
        blockedByDeviceOrIp: true,
        position: entry.position,
      };
    }
  }

  if (inMemoryWaitlist.size >= FREE_WAITLIST_CAP) {
    return {
      ...buildStatus(FREE_WAITLIST_CAP),
      joined: false,
      alreadyJoined: false,
      blockedByDeviceOrIp: false,
    };
  }

  const position = inMemoryWaitlist.size + 1;
  const memEntry: FreeWaitlistEntry = {
    id: `wl_mem_${position}`,
    email: cleanEmail,
    ...(cleanName ? { name: cleanName } : {}),
    plan: 'free',
    position,
    source: cleanSource,
    ...(cleanUtmSource ? { utmSource: cleanUtmSource } : {}),
    ...(cleanUtmMedium ? { utmMedium: cleanUtmMedium } : {}),
    ...(cleanUtmCampaign ? { utmCampaign: cleanUtmCampaign } : {}),
    ...(ipHash ? { ipHash } : {}),
    ...(deviceHash ? { deviceHash } : {}),
    ...(clientDeviceHash ? { clientDeviceHash } : {}),
    createdAt: nowIso,
  };
  inMemoryWaitlist.set(cleanEmail, memEntry);

  return {
    ...buildStatus(inMemoryWaitlist.size, memEntry),
    joined: true,
    alreadyJoined: false,
    blockedByDeviceOrIp: false,
    position,
  };
}
