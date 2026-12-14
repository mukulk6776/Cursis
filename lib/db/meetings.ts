import { inMemoryStore } from './store';
import { Meeting, Task } from './types';
import { createTask } from './tasks';
import { getWorkspaceTeam } from './team';
import { getCollection } from '@/lib/mongodb';
import {
  detectMeetingPlatform,
  generateInstantMeetingUrl,
  normalizeMeetingUrl,
} from '@/lib/meetings/links';
import { createGoogleMeetEvent } from '@/lib/integrations/google-calendar';

export async function getMeetings(workspaceId: string): Promise<Meeting[]> {
  try {
    const col = await getCollection<Meeting>('meetings');
    if (col) {
      const docs = await col.find({ workspaceId }).sort({ scheduledAt: -1 }).toArray();
      const serverIds = new Set(docs.map((d) => d.id));
      for (const [key, val] of inMemoryStore.meetings.entries()) {
        if (val.workspaceId === workspaceId && !serverIds.has(key)) {
          inMemoryStore.meetings.delete(key);
        }
      }
      docs.forEach((m) => inMemoryStore.meetings.set(m.id, m));
      return docs;
    }
  } catch (e) {
    console.warn('MongoDB getMeetings notice:', e);
  }

  return Array.from(inMemoryStore.meetings.values())
    .filter((m) => m.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
}

export async function getMeetingById(id: string, workspaceId?: string): Promise<Meeting | null> {
  const cleanId = (id || '').trim();
  if (!cleanId) return null;

  const mem = inMemoryStore.meetings.get(cleanId);
  if (mem) {
    if (workspaceId && mem.workspaceId !== workspaceId) return null;
    return mem;
  }

  try {
    const col = await getCollection<Meeting>('meetings');
    if (col) {
      const query: any = { id: cleanId };
      if (workspaceId) query.workspaceId = workspaceId;
      const found = await col.findOne(query);
      if (found) {
        inMemoryStore.meetings.set(cleanId, found);
        return found;
      }
    }
  } catch (e) {
    console.warn('MongoDB getMeetingById notice:', e);
  }

  return null;
}

export async function createMeeting(
  workspaceId: string,
  data: Partial<Meeting> & { generateLink?: boolean }
): Promise<Meeting> {
  if (data.id) {
    const existing = inMemoryStore.meetings.get(data.id);
    if (existing) {
      const err: any = new Error(`Meeting with ID ${data.id} already exists`);
      err.statusCode = 409;
      throw err;
    }
  }

  const id = data.id || `mtg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const title = data.title || data.name || 'Untitled Meeting';
  const scheduledAt = data.scheduledAt || new Date().toISOString();

  const rawUrl = typeof data.meetingUrl === 'string' ? data.meetingUrl.trim() : '';
  let resolvedUrl = '';
  let resolvedPlatform = data.platform;
  if (rawUrl) {
    resolvedUrl = normalizeMeetingUrl(rawUrl);
    if (!resolvedUrl) {
      const err: any = new Error('Please provide a valid http(s) meeting link.');
      err.statusCode = 400;
      throw err;
    }
  } else if (data.generateLink) {
    if (data.platform !== 'other' && data.hostId) {
      try {
        const created = await createGoogleMeetEvent({
          userId: data.hostId,
          workspaceId,
          title,
          date: data.date || (scheduledAt ? scheduledAt.split('T')[0] : undefined),
          time: data.time || (scheduledAt.includes('T') ? scheduledAt.split('T')[1].substring(0, 5) : undefined),
          durationMinutes: data.durationMinutes || data.duration || 30,
          agenda: data.agenda,
        });
        resolvedUrl = created.meetingUrl;
        resolvedPlatform = 'google_meet';
      } catch {
        // Fall back to instant video room only when Google Calendar isn't connected.
      }
    }
    if (!resolvedUrl) {
      resolvedUrl = generateInstantMeetingUrl(title);
      resolvedPlatform = 'other';
    }
  }

  const detected = resolvedUrl ? detectMeetingPlatform(resolvedUrl) : null;
  const platform = resolvedPlatform || detected || 'google_meet';

  const meeting: Meeting = {
    id,
    workspaceId,
    projectId: data.projectId,
    title,
    name: title,
    platform,
    meetingUrl: resolvedUrl,
    scheduledAt,
    date: data.date || scheduledAt.split('T')[0],
    time: data.time || (scheduledAt.includes('T') ? scheduledAt.split('T')[1].substring(0, 5) : '10:00'),
    durationMinutes: data.durationMinutes || data.duration || 30,
    duration: data.duration || data.durationMinutes || 30,
    hostId: data.hostId || 'usr_owner_default',
    hostName: data.hostName || 'Host',
    attendees: data.attendees || data.participants || [],
    participants: data.participants || data.attendees || [],
    status: data.status || 'scheduled',
    agenda: data.agenda || '',
    transcript: data.transcript,
    notes: data.notes || '',
    summary: data.summary,
    actionItems: data.actionItems || [],
    followUpEmailDraft: data.followUpEmailDraft,
    processedByOrdis: Boolean(data.processedByOrdis),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  inMemoryStore.meetings.set(id, meeting);

  try {
    const col = await getCollection<Meeting>('meetings');
    if (col) {
      await col.insertOne(meeting);
    }
  } catch (e) {
    console.warn('MongoDB insert meeting notice:', e);
  }

  return meeting;
}

export async function deleteMeeting(id: string, workspaceId?: string): Promise<boolean> {
  const cleanId = (id || '').trim();
  if (!cleanId) return false;

  if (workspaceId) {
    const existing = await getMeetingById(cleanId, workspaceId);
    if (!existing) return false;
  }

  let deletedMongo = false;
  let mongoConfigured = false;
  const col = await getCollection<Meeting>('meetings');
  if (col) {
    mongoConfigured = true;
    const query: any = { id: cleanId };
    if (workspaceId) query.workspaceId = workspaceId;
    const res = await col.deleteMany(query);
    deletedMongo = res.deletedCount > 0;
  }

  const deletedMem = inMemoryStore.meetings.delete(cleanId);
  return mongoConfigured ? deletedMongo || deletedMem : deletedMem;
}

export async function updateMeeting(
  id: string,
  updates: Partial<Meeting>,
  workspaceId?: string
): Promise<Meeting | null> {
  const cleanId = (id || '').trim();
  if (!cleanId) return null;

  let existing = inMemoryStore.meetings.get(cleanId);
  if (!existing) {
    existing = (await getMeetingById(cleanId, workspaceId)) || undefined;
  }
  if (!existing) return null;
  if (workspaceId && existing.workspaceId !== workspaceId) return null;

  if (Object.keys(updates).some((key) => key.includes('.') || key.startsWith('$'))) {
    throw new Error('Invalid meeting update field');
  }

  // Protect immutable identifiers: id, workspaceId, hostId, createdAt
  const { id: _id, _id: _rawId, workspaceId: _wsId, hostId: _hostId, createdAt: _createdAt, ...allowedUpdates } = updates as any;

  if (allowedUpdates.meetingUrl !== undefined) {
    const rawUpdateUrl = String(allowedUpdates.meetingUrl || '').trim();
    if (!rawUpdateUrl) {
      allowedUpdates.meetingUrl = '';
    } else {
      const normalized = normalizeMeetingUrl(rawUpdateUrl);
      if (!normalized) {
        const err: any = new Error('Please provide a valid http(s) meeting link.');
        err.statusCode = 400;
        throw err;
      }
      allowedUpdates.meetingUrl = normalized;
    }
  }

  const title = allowedUpdates.title || allowedUpdates.name || existing.title;
  const scheduledAt = allowedUpdates.scheduledAt || existing.scheduledAt;

  const updated: Meeting = {
    ...existing,
    ...allowedUpdates,
    id: existing.id,
    workspaceId: existing.workspaceId,
    hostId: existing.hostId,
    createdAt: existing.createdAt,
    title,
    name: title,
    date: allowedUpdates.date || (scheduledAt ? scheduledAt.split('T')[0] : existing.date),
    time: allowedUpdates.time || (scheduledAt && scheduledAt.includes('T') ? scheduledAt.split('T')[1].substring(0, 5) : existing.time),
    updatedAt: new Date().toISOString(),
  };

  inMemoryStore.meetings.set(cleanId, updated);

  const col = await getCollection<Meeting>('meetings');
  if (col) {
    await col.updateOne(
      { id: cleanId, workspaceId: existing.workspaceId },
      { $set: { ...allowedUpdates, updatedAt: updated.updatedAt } }
    );
  }

  return updated;
}


// Ordis Engine: Turn meeting into summary, auto-tasks, and follow-up draft
export async function processMeetingWithOrdis(
  meetingId: string,
  workspaceId: string
): Promise<{ meeting: Meeting; createdTasks: Task[] }> {
  const meeting = await getMeetingById(meetingId, workspaceId);
  if (!meeting || meeting.workspaceId !== workspaceId) throw new Error('Meeting not found in active workspace');

  // 1. Summary from genuine notes or transcript
  if (!meeting.summary) {
    if (meeting.notes?.trim()) {
      meeting.summary = meeting.notes.trim();
    } else if (meeting.transcript?.trim()) {
      meeting.summary = meeting.transcript.trim().slice(0, 500);
    } else {
      meeting.summary = 'No meeting notes or transcript recorded.';
    }
  }

  // 2. Only create tasks for explicit action items provided that do not have tasks yet
  const createdTasks: Task[] = [];
  const existingActionItems = meeting.actionItems || [];
  const updatedActionItems = [];

  for (const item of existingActionItems) {
    if (item.createdTaskId) {
      updatedActionItems.push(item);
      continue;
    }
    const task = await createTask(workspaceId, {
      projectId: meeting.projectId,
      title: item.text,
      description: `Action item from meeting: "${meeting.title}"`,
      assigneeId: item.assigneeId,
      assigneeName: item.assigneeName,
      dueDate: item.dueDate || new Date(Date.now() + 2 * 86400000).toISOString(),
      priority: 'high',
      tags: ['Meeting-Action-Item'],
    });

    createdTasks.push(task);
    updatedActionItems.push({
      ...item,
      createdTaskId: task.id,
    });
  }
  meeting.actionItems = updatedActionItems;

  // 3. Generate Follow-Up Email Draft if attendees exist
  if (!meeting.followUpEmailDraft && meeting.attendees?.length > 0) {
    const validRecipients = meeting.attendees.filter((a) => a.includes('@'));
    if (validRecipients.length > 0) {
      meeting.followUpEmailDraft = {
        to: validRecipients,
        subject: `Follow-up: ${meeting.title}`,
        body: `Hi Team,\n\nNotes from our meeting "${meeting.title}":\n\n${meeting.summary}\n\n${
          createdTasks.length > 0
            ? 'Action Items:\n' + createdTasks.map((t) => `- ${t.title} (${t.assigneeName || 'Unassigned'})`).join('\n')
            : ''
        }\n\nBest regards,\n${meeting.hostName || 'Meeting Host'}`,
        status: 'draft',
      };
    }
  }

  meeting.processedByOrdis = true;
  meeting.updatedAt = new Date().toISOString();
  inMemoryStore.meetings.set(meetingId, meeting);

  try {
    const col = await getCollection<Meeting>('meetings');
    if (col) {
      await col.updateOne({ id: meetingId, workspaceId }, { $set: meeting });
    }
  } catch (e) {
    console.warn('MongoDB processMeetingWithOrdis notice:', e);
  }

  return { meeting, createdTasks };
}
