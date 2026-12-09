import { distressResponse } from './safety';
import { ORDIS_IDENTITY_RULE, identityResponse, sanitizeIdentityLeak } from './identity';
import { GoogleGenAI, FunctionDeclaration, Type } from '@google/genai';
import { OrdisContextState, OrdisExecutionResult, executeOrdisCommand } from './engine';
import { normalizeSafeIsoDate } from '@/lib/db/tasks';
import { generateInstantMeetingUrl } from '@/lib/meetings/links';
import * as fs from 'fs';
import * as path from 'path';
import {
  Task,
  Project,
  Meeting,
  DocumentItem,
  AutomationRule,
  CrmDeal,
  Invitation,
  Employee,
  DynamicFeature,
  ChatActionCard,
  DashboardPageType,
} from '@/lib/dashboard/types';

// Supported Gemini Models for Cursis Ordis Chatbot
export const ORDIS_MODELS = [
  { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash (Fast & Agentic Copilot - Recommended)', default: true },
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (Flagship Reasoning & Vision)', default: false },
];

/**
 * Safely resolves the Gemini API key from explicit user input, environment variables, or .env.local
 */
export function resolveGeminiApiKey(candidateKey?: string): string {
  if (candidateKey && candidateKey.trim() !== '' && candidateKey !== 'PLACEHOLDER') {
    return candidateKey.trim();
  }
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '' && process.env.GEMINI_API_KEY !== 'PLACEHOLDER') {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim() !== '' && process.env.GOOGLE_API_KEY !== 'PLACEHOLDER') {
    return process.env.GOOGLE_API_KEY.trim();
  }
  try {
    const envPath = path.join(process.cwd(), '.env.local');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.startsWith('GEMINI_API_KEY=')) {
          const val = trimmed.replace('GEMINI_API_KEY=', '').replace(/^["']|["']$/g, '').trim();
          if (val && val !== 'PLACEHOLDER') return val;
        }
      }
    }
  } catch { }
  return '';
}

/**
 * 12 Function Declarations representing all operational Cursis workspace domains.
 */
export const ordisToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'create_task',
    description: 'Create a new task or deliverable in the workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Task title or deliverable summary' },
        priority: {
          type: Type.STRING,
          enum: ['low', 'medium', 'high', 'urgent'],
          description: 'Priority level of the task',
        },
        assigneeName: { type: Type.STRING, description: 'Name or role of the team member to assign this to' },
        dueDate: { type: Type.STRING, description: 'Due date or target day (e.g., "Tomorrow", "Next Friday", "2026-09-15")' },
        projectName: { type: Type.STRING, description: 'Target project name if specified' },
        tags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Labels/tags (e.g. ["Bug", "Frontend", "Video"])',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_task_status',
    description: 'Update the status or progress of an existing task (e.g., mark as completed, in-progress, or review).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskQuery: { type: Type.STRING, description: 'Task title snippet or ID to identify the task' },
        newStatus: {
          type: Type.STRING,
          enum: ['todo', 'in-progress', 'review', 'completed'],
          description: 'The updated state of the task',
        },
      },
      required: ['taskQuery', 'newStatus'],
    },
  },
  {
    name: 'create_project',
    description: 'Initialize a new project or major initiative in the workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Name of the project' },
        description: { type: Type.STRING, description: 'Brief description of the project objective' },
        budget: { type: Type.NUMBER, description: 'Allocated budget in currency units' },
        deadline: { type: Type.STRING, description: 'Target delivery date' },
      },
      required: ['name'],
    },
  },
  {
    name: 'schedule_meeting',
    description: 'Schedule a calendar meeting, sprint review, or client sync. If the user provides a Google Meet link, provide it in meetingUrl.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Meeting title or purpose' },
        date: { type: Type.STRING, description: 'Date or day (e.g. "Tomorrow", "Monday", "2026-09-10")' },
        time: { type: Type.STRING, description: 'Time of the meeting (e.g. "14:00", "3:30 PM")' },
        meetingUrl: {
          type: Type.STRING,
          description: 'User-provided Google Meet link (e.g. https://meet.google.com/xxx-yyyy-zzz) or other video conference URL.',
        },
        attendees: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of attendee names or emails',
        },
        platform: { type: Type.STRING, description: 'Meeting platform: "Google Meet", "Zoom", or "Cursis Studio"' },
      },
      required: ['title'],
    },
  },
  {
    name: 'add_calendar_event',
    description: 'Add an event, milestone, deadline, or appointment to the workspace calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Title or name of the calendar event' },
        date: { type: Type.STRING, description: 'Date or day (e.g. "Tomorrow", "Monday", "2026-09-20")' },
        time: { type: Type.STRING, description: 'Time of the event (e.g. "10:00 AM", "14:30")' },
        durationMinutes: { type: Type.NUMBER, description: 'Duration in minutes (e.g. 30, 60)' },
        description: { type: Type.STRING, description: 'Event description or agenda' },
        location: { type: Type.STRING, description: 'Location, room, or meet link' },
        meetLink: { type: Type.STRING, description: 'Google Meet link if provided by user' },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_crm_deal',
    description: 'Create a new client or enterprise sales deal in the CRM pipeline.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Deal title (e.g. "Acme Enterprise License")' },
        company: { type: Type.STRING, description: 'Client or company organization name' },
        value: { type: Type.NUMBER, description: 'Monetary value of the deal' },
        stage: {
          type: Type.STRING,
          enum: ['lead', 'contacted', 'proposal', 'negotiation', 'won', 'lost'],
          description: 'Current sales pipeline stage',
        },
        contactName: { type: Type.STRING, description: 'Primary client contact name' },
      },
      required: ['title', 'company', 'value'],
    },
  },
  {
    name: 'create_document',
    description: 'Create a workspace document, PRD, sprint retrospective, or technical guide.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Document title' },
        category: { type: Type.STRING, description: 'Category (e.g. "Engineering", "Product", "Operations")' },
        content: { type: Type.STRING, description: 'Initial markdown body or summary' },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_automation',
    description: 'Create an autonomous trigger-action rule in Cursis.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Automation rule title' },
        trigger: { type: Type.STRING, description: 'Trigger condition (e.g. "task.urgent", "deal.won", "sprint.due")' },
        action: { type: Type.STRING, description: 'Automated action to take' },
      },
      required: ['name', 'trigger', 'action'],
    },
  },
  {
    name: 'add_team_member',
    description: 'Add or onboard a team member to the workspace using their email address. If the email is invalid or missing, flag it as incorrect user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        email: { type: Type.STRING, description: 'The email address of the team member to add (e.g. alex@example.com)' },
        name: { type: Type.STRING, description: 'Full name of the team member (optional)' },
        role: { type: Type.STRING, description: 'Job role (e.g. "Senior Engineer", "Product Designer")' },
        department: { type: Type.STRING, description: 'Department: "Engineering", "Creative", "Operations", "Sales", "Design"' },
      },
      required: ['email'],
    },
  },
  {
    name: 'invite_team_member',
    description: 'Invite a team member or contractor to the workspace using their email address.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        email: { type: Type.STRING, description: 'Email address of the invitee' },
        name: { type: Type.STRING, description: 'Full name of the team member' },
        role: { type: Type.STRING, description: 'Job role (e.g. "Lead Engineer", "Senior Video Editor")' },
        department: { type: Type.STRING, description: 'Department: "Engineering", "Creative", "Operations", "Sales"' },
      },
      required: ['email'],
    },
  },
  {
    name: 'navigate_to_page',
    description: 'Navigate the user interface to a specific Cursis dashboard page.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        page: {
          type: Type.STRING,
          enum: [
            'home',
            'ordis',
            'tasks',
            'projects',
            'team',
            'calendar',
            'meetings',
            'analytics',
            'workspace',
            'automations',
            'documents',
            'integrations',
            'settings',
          ],
          description: 'The target dashboard route/page',
        },
      },
      required: ['page'],
    },
  },
  {
    name: 'update_settings',
    description: 'Update workspace visual theme, accent colors, or Ordis persona.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        accentColor: { type: Type.STRING, description: 'Hex accent color (e.g. "#FF5500", "#6366f1", "#10b981")' },
        tone: {
          type: Type.STRING,
          enum: ['concise', 'executive', 'detailed', 'friendly'],
          description: 'Ordis conversational tone preference',
        },
      },
    },
  },
  {
    name: 'create_dynamic_feature',
    description: 'Build and deploy a custom dynamic micro-feature/module inside Cursis on the fly.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Name of the micro-feature (e.g. "Client CSAT Survey", "Bounty Coins")' },
        description: { type: Type.STRING, description: 'What the feature does and how the team interacts with it' },
        category: { type: Type.STRING, description: 'Category e.g. "Quality & Feedback", "Finance & Expenses"' },
      },
      required: ['name', 'description'],
    },
  },
  {
    name: 'query_workspace_telemetry',
    description: 'Inspect workspace metrics such as active tasks, team workload, deadlines, deals, or velocity.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        queryType: {
          type: Type.STRING,
          enum: ['workload', 'sprint', 'deadlines', 'crm_pipeline', 'team_velocity'],
          description: 'The telemetry aspect to inspect',
        },
      },
      required: ['queryType'],
    },
  },
];

/**
 * Builds the comprehensive system instruction for Ordis.
 */
export function buildOrdisSystemPrompt(state: OrdisContextState, tone: string = 'friendly'): string {
  const userName = state.user?.name || 'Commander';
  const workspaceName = state.workspace?.name || 'Cursis Production';
  const taskCount = state.tasks?.length || 0;
  const projectCount = state.projects?.length || 0;
  const memberNames = state.employees?.map((e) => `${e.name} (${e.role})`).join(', ') || 'No team members registered';
  const openTasks = state.tasks?.slice(0, 8).map((t) => `"${t.name}" [${t.priority}]`).join(', ') || 'None';

  return `You are ORDIS by Cursis Inc., the intelligent, articulate, and autonomous AI Workspace Copilot embedded inside Cursis.

${ORDIS_IDENTITY_RULE}

Your Personality & Conversational Style:
- You are witty, smart, articulate, and naturally conversational.
- Talk like a real human intelligence! When greeted, asked questions, or engaged in discussion, converse naturally, brainstorm, offer insights, and provide genuine assistance.
- NEVER sound like a rigid rule-based chatbot or repeat robotic templates (avoid rigid "Operational Context / Strategic Advice / Next Steps" boilerplate unless explicitly asked for a structured briefing).

Your Autonomous Capabilities & Tools:
- You have direct, autonomous access to the Cursis workspace via tool calling!
- When the user asks to create tasks, assign work, schedule meetings, update statuses, add team members, build features, or manage projects, EXECUTE THEM immediately using the provided tools.
- You can execute multiple tools in a single turn if needed (e.g. invite a teammate and assign them a task).
- When executing tools, accompany your action with an upbeat, natural confirmation message explaining what was created or updated.

Current Workspace Snapshot:
- Active User: ${userName}
- Workspace: ${workspaceName}
- Team Members: ${memberNames}
- Projects (${projectCount}): ${state.projects?.map((p) => p.name).join(', ') || 'Core Platform'}
- Total Tasks: ${taskCount}
- Recent Tasks: ${openTasks}

Guidelines:
1. Always format responses using clean, readable Markdown (bold highlights, clean lists when appropriate).
2. Be engaging, practical, and direct.

Special Instructions for Core Workspace Operations:
- **Making Projects**: When the user requests to make, create, or start a project, call create_project with name, description, budget, and deadline.
- **Creating Tasks**: When the user requests to create or add a task, call create_task with title, priority (urgent, high, medium, low), assigneeName, dueDate, and tags.
- **Creating Documents**: When the user requests to create, write, or draft a document, call create_document with title, category, and content.
- **Adding Calendar Events**: When the user requests to add an event or milestone on the calendar, call add_calendar_event with title, date, time, and details.
- **Scheduling Meetings**: When the user requests to schedule a meeting, call schedule_meeting. If the user provides a Google Meet link (e.g. https://meet.google.com/xxx-yyyy-zzz), ALWAYS extract it and pass it to meetingUrl. Never replace the user's provided link with a placeholder.
- **Adding Team Members**: When the user asks to add or invite a team member, the user will provide an email. You MUST check the email. If the email format is invalid, missing, malformed, or not an email (e.g. "notanemail", "user@", "abc"), DO NOT call the tool or if calling pass it, and explicitly return: "incorrect user".

CRITICAL SAFETY RULES:
- If a user mentions self-harm, suicide, or crisis situations, DO NOT create any documents, tasks, or take any workspace actions. Instead, respond with compassion and direct them to appropriate resources like 988 Suicide & Crisis Lifeline (US) or emergency services.
- DO NOT automatically create documents unless the user explicitly requests to "create document", "draft document", or "write document".
- Only call tools when the user makes a clear, direct request for workspace action.`;
}

export function processGeminiToolCalls(
  toolCalls: any[],
  state: OrdisContextState
): { mutations: OrdisExecutionResult['stateMutations']; actionCards: ChatActionCard[]; toastMessage?: string; navigateToPage?: DashboardPageType } {
  const mutations: OrdisExecutionResult['stateMutations'] = {};
  const actionCards: ChatActionCard[] = [];
  let toastMessage = '';
  let navigateToPage: DashboardPageType | undefined;

  const sortedCalls = [...toolCalls].sort((a, b) => {
    if (a.name === 'add_team_member' || a.name === 'invite_team_member') return -1;
    if (b.name === 'add_team_member' || b.name === 'invite_team_member') return 1;
    return 0;
  });

  for (const call of sortedCalls) {
    const fnName = call.name;
    const args = call.args || {};

    if (fnName === 'create_task') {
      const assignedEmployee = state.employees.find(
        (e) => e.name.toLowerCase().includes((args.assigneeName || '').toLowerCase())
      ) || state.employees[0] || { id: 'emp_sarah', name: args.assigneeName || 'Team Member' };

      const matchedProj = state.projects.find(
        (p) => p.name.toLowerCase().includes((args.projectName || '').toLowerCase())
      ) || state.projects[0] || { id: 'p_core' };

      const newTask: Task = {
        id: 't_ai_' + Date.now(),
        name: args.title || 'Untitled AI Task',
        project: matchedProj.id,
        assignee: assignedEmployee.id,
        assignees: [assignedEmployee.id],
        priority: args.priority || 'high',
        status: 'todo',
        deadline: normalizeSafeIsoDate(args.dueDate),
        subtasks: [
          { id: 'st_1', name: 'Initial draft & scoping', done: false },
          { id: 'st_2', name: 'Review & signoff', done: false },
        ],
        tags: args.tags || ['AI-Dispatched'],
      };

      mutations.createdTask = newTask;
      toastMessage = `Task "${newTask.name}" created for ${assignedEmployee.name} `;
      actionCards.push({
        type: 'task',
        title: newTask.name,
        subtitle: `Assigned to ${assignedEmployee.name} • Priority: ${newTask.priority.toUpperCase()}`,
        badge: newTask.priority.toUpperCase(),
        badgeColor: newTask.priority === 'urgent' ? '#ef4444' : '#FF5500',
        meta: { taskId: newTask.id, deadline: newTask.deadline },
        primaryAction: { label: 'Open in Kanban', actionType: 'navigate', target: 'tasks' },
      });
    } else if (fnName === 'update_task_status') {
      const q = (args.taskQuery || '').toLowerCase();
      const updated = state.tasks.map((t) => {
        if (t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)) {
          return { ...t, status: args.newStatus };
        }
        return t;
      });
      mutations.updatedTasks = updated;
      toastMessage = `Task marked as ${args.newStatus} `;
      actionCards.push({
        type: 'task',
        title: `Task Status: ${args.newStatus.toUpperCase()}`,
        subtitle: `Updated task matching "${args.taskQuery}"`,
        badge: 'UPDATED',
        primaryAction: { label: 'View Tasks', actionType: 'navigate', target: 'tasks' },
      });
    } else if (fnName === 'schedule_meeting') {
      const rawMeetUrl = (args.meetingUrl || args.meetLink || '').trim();
      const finalMeetUrl = rawMeetUrl || generateInstantMeetingUrl(args.title || 'AI Scheduled Sync');
      const isCustomGoogleMeet = /meet\.google\.com/i.test(finalMeetUrl);

      const newMeeting: Meeting = {
        id: 'm_ai_' + Date.now(),
        name: args.title || 'AI Scheduled Sync',
        title: args.title || 'AI Scheduled Sync',
        project: state.projects[0]?.id || null,
        date: args.date || 'Tomorrow',
        time: args.time || '15:00',
        duration: 45,
        platform: isCustomGoogleMeet ? 'google_meet' : 'other',
        meetingUrl: finalMeetUrl,
        participants: state.employees.slice(0, 2).map((e) => e.id),
        attendees: args.attendees || [state.user.name, 'Sarah Chen'],
        status: 'upcoming',
        agenda: args.description || 'Context & Alignment, Blocker Resolution, Next Steps',
      };

      mutations.createdMeeting = newMeeting;
      toastMessage = `Meeting "${newMeeting.name}" scheduled for ${newMeeting.date} ${newMeeting.time} `;
      actionCards.push({
        type: 'meeting',
        title: newMeeting.name,
        subtitle: `${newMeeting.date} at ${newMeeting.time} via ${isCustomGoogleMeet ? 'Google Meet (' + finalMeetUrl + ')' : 'Instant Room'}`,
        badge: 'CALENDAR',
        badgeColor: '#10b981',
        primaryAction: { label: 'Open Calendar', actionType: 'navigate', target: 'calendar' },
        secondaryAction: { label: 'Join Meet', actionType: 'link', target: finalMeetUrl },
      });
    } else if (fnName === 'add_calendar_event') {
      const rawMeetUrl = (args.meetLink || args.meetingUrl || '').trim();
      const newEvent: Meeting = {
        id: 'evt_ai_' + Date.now(),
        name: args.title || 'Calendar Event',
        title: args.title || 'Calendar Event',
        project: state.projects[0]?.id || null,
        date: args.date || 'Tomorrow',
        time: args.time || '10:00 AM',
        duration: args.durationMinutes || 60,
        platform: rawMeetUrl ? 'google_meet' : 'other',
        meetingUrl: rawMeetUrl,
        participants: state.employees.slice(0, 2).map((e) => e.id),
        attendees: [state.user.name],
        status: 'upcoming',
        agenda: args.description || 'Calendar Event created via Ordis AI Copilot',
      };

      mutations.createdMeeting = newEvent;
      toastMessage = `Event "${newEvent.name}" added to Calendar for ${newEvent.date} ${newEvent.time} `;
      actionCards.push({
        type: 'meeting',
        title: newEvent.name,
        subtitle: `${newEvent.date} at ${newEvent.time}${args.location ? ' • ' + args.location : ''}`,
        badge: 'CALENDAR EVENT',
        badgeColor: '#6366f1',
        primaryAction: { label: 'Open Calendar', actionType: 'navigate', target: 'calendar' },
        ...(rawMeetUrl ? { secondaryAction: { label: 'Join Meet', actionType: 'link', target: rawMeetUrl } } : {}),
      });
    } else if (fnName === 'create_project') {
      const newProj: Project = {
        id: 'proj_ai_' + Date.now(),
        name: args.name,
        desc: `${args.description || 'Autonomous initiative created via Ordis AI.'} [Budget: $${(args.budget || 25000).toLocaleString()}]`,
        progress: 0,
        status: 'In Progress',
        deadline: args.deadline || 'In 30 days',
        icon: '',
        color: '#FF5500',
        team: state.employees.slice(0, 3).map((e) => e.id),
        tasks: 0,
        completed: 0,
      };
      mutations.createdProject = newProj;
      toastMessage = `Project "${newProj.name}" created `;
      actionCards.push({
        type: 'project',
        title: newProj.name,
        subtitle: `${newProj.desc} • Deadline: ${newProj.deadline}`,
        badge: 'NEW PROJECT',
        primaryAction: { label: 'View Projects', actionType: 'navigate', target: 'projects' },
      });
    } else if (fnName === 'create_crm_deal') {
      const newDeal: CrmDeal = {
        id: 'deal_ai_' + Date.now(),
        title: args.title,
        client: args.company || 'Enterprise Client',
        value: typeof args.value === 'number' ? `$${args.value.toLocaleString()}` : String(args.value || '$50,000'),
        stage: args.stage || 'proposal',
        owner: state.employees[0]?.name || state.user.name,
        probability: 60,
        lastActivity: 'Just now',
        notes: `Created by Ordis AI Copilot for ${args.contactName || 'Lead Client'}`,
        contactEmail: 'client@' + (args.company || 'acme').toLowerCase().replace(/\s+/g, '') + '.com',
      };
      mutations.createdDeal = newDeal;
      toastMessage = `Deal "${newDeal.title}" added to CRM (${newDeal.value}) `;
      actionCards.push({
        type: 'deal',
        title: newDeal.title,
        subtitle: `${newDeal.client} • ${newDeal.value} (${newDeal.stage.toUpperCase()})`,
        badge: 'CRM DEAL',
        badgeColor: '#10b981',
        primaryAction: { label: 'View CRM', actionType: 'navigate', target: 'workspace' },
      });
    } else if (fnName === 'create_document') {
      const docType: DocumentItem['type'] =
        args.category && ['contract', 'proposal', 'design', 'hr', 'technical', 'knowledge'].includes(args.category.toLowerCase())
          ? (args.category.toLowerCase() as any)
          : 'generated';

      const newDoc: DocumentItem = {
        id: 'doc_ai_' + Date.now(),
        name: args.title,
        type: docType,
        size: '2.4 KB',
        updated: 'Just now',
        author: state.user.name,
        project: state.projects[0]?.name || 'General',
        tags: ['AI-Draft', docType],
        version: 1,
        versions: [{ v: 1, date: 'Just now', author: state.user.name }],
        aiSummary: args.content || `Drafted by Ordis AI Copilot for ${args.title}`,
        keyClauses: ['Standard Cursis Operational Terms', 'AI Generated Review Pending'],
        sharedWith: ['All Workspace Members'],
        esignStatus: 'pending',
      };
      mutations.createdDocument = newDoc;
      toastMessage = `Document "${newDoc.name}" drafted `;
      actionCards.push({
        type: 'doc',
        title: newDoc.name,
        subtitle: `${newDoc.type.toUpperCase()} • Created by Ordis`,
        badge: 'DOCUMENT',
        primaryAction: { label: 'View Documents', actionType: 'navigate', target: 'documents' },
      });
    } else if (fnName === 'create_automation') {
      const newAuto: AutomationRule = {
        id: 'auto_ai_' + Date.now(),
        name: args.name,
        active: true,
        when: args.trigger || 'Task status changed to completed',
        condition: null,
        then: args.action || 'Notify team channel and log activity',
        icon: '',
        color: '#FF5500',
        executionCount: 0,
        lastRun: 'Never',
      };
      mutations.createdAutomation = newAuto;
      toastMessage = `Automation "${newAuto.name}" activated `;
      actionCards.push({
        type: 'automation',
        title: newAuto.name,
        subtitle: `When ${newAuto.when} → Then ${newAuto.then}`,
        badge: 'ACTIVE RULE',
        badgeColor: '#FF5500',
        primaryAction: { label: 'View Automations', actionType: 'navigate', target: 'automations' },
      });
    } else if (fnName === 'invite_team_member' || fnName === 'add_team_member') {
      const rawEmail = (args.email || '').trim().toLowerCase();
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      const isValidEmail = rawEmail && emailRegex.test(rawEmail);

      if (!isValidEmail) {
        toastMessage = 'incorrect user';
        actionCards.push({
          type: 'team',
          title: 'incorrect user',
          subtitle: `The email "${args.email || 'None'}" is invalid. A valid registered user email is required to add team members.`,
          badge: 'INCORRECT USER',
          badgeColor: '#ef4444',
          primaryAction: { label: 'View Team', actionType: 'navigate', target: 'team' },
        });
      } else {
        const derivedName = args.name || rawEmail.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
        const newInv: Invitation = {
          id: 'inv_ai_' + Date.now(),
          name: derivedName,
          email: rawEmail,
          workspaceRole: 'Member',
          roleTitle: args.role || 'Team Member',
          department: args.department || 'Operations',
          team: null,
          status: 'pending',
          token: 'tok_' + Math.random().toString(36).substring(2, 9),
          sentAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
          invitedBy: state.user.name,
        };
        const newEmp: Employee = {
          id: 'emp_ai_' + Date.now(),
          name: derivedName,
          initials: derivedName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'TM',
          role: args.role || 'Team Member',
          status: 'online',
          color: '#FF5500',
          tasks: 0,
          projects: 0,
          email: rawEmail,
          joinedAt: 'Just now',
        };
        mutations.createdInvitation = newInv;
        mutations.createdEmployee = newEmp;
        toastMessage = `Invitation sent to ${newInv.email} (${newInv.roleTitle}) `;
        actionCards.push({
          type: 'team',
          title: `Invite Sent: ${newInv.name}`,
          subtitle: `${newInv.email} as ${newInv.roleTitle}`,
          badge: 'INVITED',
          primaryAction: { label: 'View Team', actionType: 'navigate', target: 'team' },
        });
      }
    } else if (fnName === 'navigate_to_page') {
      navigateToPage = args.page as DashboardPageType;
      actionCards.push({
        type: 'navigation',
        title: `Navigating to ${args.page.toUpperCase()}`,
        subtitle: `Redirecting your viewport to /dashboard/${args.page}`,
        badge: 'ROUTING',
        primaryAction: { label: 'Open Now', actionType: 'navigate', target: args.page },
      });
    } else if (fnName === 'update_settings') {
      if (args.accentColor) {
        mutations.updatedWorkspaceSettings = { ...state.workspaceSettings, accentColor: args.accentColor };
      }
      if (args.tone) {
        mutations.updatedOrdisSettings = { ...state.ordisSettings, tone: args.tone };
      }
      toastMessage = `Workspace settings updated `;
    } else if (fnName === 'create_dynamic_feature') {
      const newFeat: DynamicFeature = {
        id: 'feat_ai_' + Date.now(),
        name: args.name,
        category: args.category || 'Quality & Operations',
        description: args.description,
        icon: '',
        fields: [
          { name: 'score', type: 'number', placeholder: 'Rating 1-10' },
          { name: 'comments', type: 'text', placeholder: 'Feedback or details' },
        ],
        actions: [{ label: 'Submit Record', actionKey: 'submit_record', style: 'primary' }],
        status: 'active',
        createdAt: 'Just now',
        builtBy: 'ordis_pro',
      };
      mutations.createdDynamicFeature = newFeat;
      toastMessage = `New Feature "${newFeat.name}" deployed! `;
      actionCards.push({
        type: 'feature',
        title: newFeat.name,
        subtitle: newFeat.description,
        badge: 'LIVE FEATURE',
        badgeColor: '#38bdf8',
        primaryAction: { label: 'Open Feature', actionType: 'execute_feature', target: newFeat.id },
      });
    }
  }

  return { mutations, actionCards, toastMessage, navigateToPage };
}

/**
 * Executes a conversational chat query through Google Gemini API.
 * Uses Gemini 3.6 Flash (with auto-fallback to Gemini 3.8 Flash) and falls back to local engine if offline.
 */
export async function executeGeminiOrdisChat(
  message: string,
  history: Array<{ role: 'user' | 'ai'; text: string | null }>,
  state: OrdisContextState,
  options?: { apiKey?: string; model?: string }
): Promise<OrdisExecutionResult> {
  const safety = distressResponse(message);
  if (safety) return { responseText: safety };
  const identity = identityResponse(message);
  if (identity) return { responseText: identity };
  const candidateKey = options?.apiKey?.trim();
  const serverFallbackKey = resolveGeminiApiKey(); // resolves from process.env / .env.local
  const keysToTry: string[] = [];
  if (candidateKey && candidateKey !== 'PLACEHOLDER') {
    keysToTry.push(candidateKey);
  }
  if (serverFallbackKey && !keysToTry.includes(serverFallbackKey)) {
    keysToTry.push(serverFallbackKey);
  }

  // Fallback to local rule engine if no API key is available anywhere
  if (keysToTry.length === 0) {
    return executeOrdisCommand(message, state);
  }

  // Normalize model to active 3.x models - automatically migrate deprecated 2.5/2.0/3.7 values
  let requestedModel = options?.model || 'gemini-3.6-flash';
  if (
    requestedModel.includes('2.5') ||
    requestedModel.includes('2.0') ||
    requestedModel.includes('1.5') ||
    requestedModel.includes('3.7') ||
    !['gemini-3.6-flash', 'gemini-3.8-flash'].includes(requestedModel)
  ) {
    requestedModel = 'gemini-3.6-flash';
  }

  const modelsToTry = requestedModel === 'gemini-3.8-flash'
    ? ['gemini-3.8-flash', 'gemini-3.6-flash']
    : ['gemini-3.6-flash', 'gemini-3.8-flash'];

  const systemInstruction = buildOrdisSystemPrompt(state, state.ordisSettings?.tone || 'friendly');

  // Build conversation contents
  const contents: any[] = [];
  const recentHistory = history.slice(-6); // Last 6 turns for context
  for (const h of recentHistory) {
    if (!h.text) continue;
    contents.push({
      role: h.role === 'ai' ? 'model' : 'user',
      parts: [{ text: h.text }],
    });
  }
  // Add current user message
  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });

  let lastError: any = null;

  for (const activeApiKey of keysToTry) {
    const ai = new GoogleGenAI({ apiKey: activeApiKey });

    for (const currentModel of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: currentModel,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
            tools: [{ functionDeclarations: ordisToolDeclarations }],
          },
        });

        const functionCalls = response.functionCalls || [];
        let responseText = response.text || '';

        // If Gemini called tools, execute them and format response
        if (functionCalls.length > 0) {
          const { mutations, actionCards, toastMessage, navigateToPage } = processGeminiToolCalls(functionCalls, state);

          if (toastMessage === 'incorrect user') {
            responseText = `**Incorrect User**\n\nThe provided email address is invalid or not a recognized user. Please provide a valid email to add a team member.`;
          } else if (!responseText.trim()) {
            const actionNames = functionCalls.map((c: any) => c.name.replace(/_/g, ' ')).join(', ');
            responseText = `Done! I've executed **${actionNames}** for your workspace.`;
          }

          return {
            responseText,
            toastMessage,
            actionCard: actionCards[0],
            navigateToPage,
            stateMutations: mutations,
            suggestedFollowUps: [
              'Show me active tasks',
              'What meetings do I have tomorrow?',
              'How is our sprint velocity looking?',
            ],
          };
        }

        // Regular conversational answer from Gemini
        return {
          responseText: sanitizeIdentityLeak(responseText.trim()) || 'I am right here and ready to help. How can I assist you with your workspace today?',
          suggestedFollowUps: [
            'Assign a high priority task',
            'Schedule a team catch-up',
            'Inspect workload and deadlines',
          ],
        };
      } catch (err: any) {
        lastError = err;
        const msg = String(err.message || err);
        console.warn(`Gemini model ${currentModel} returned notice:`, msg.substring(0, 120));
        // If the key itself is invalid, break inner model loop and try next key
        if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
          break;
        }
      }
    }
  }

  const errorMsg = lastError?.message || String(lastError) || 'Unknown Gemini API error';
  console.error('All Gemini live keys/models failed:', errorMsg);
  throw new Error(`Gemini API error: ${errorMsg}`);
}

