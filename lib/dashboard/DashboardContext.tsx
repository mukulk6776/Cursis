'use client';

import { setDashboardTheme, isDashboardPath } from './theme';
import { userForWorkspace } from './workspace-role';
import { PRIVACY_VERSION } from '@/lib/privacy/config';
import { detectMeetingPlatform, normalizeMeetingUrl } from '@/lib/meetings/links';

import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useRef, useMemo, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { signOutUser } from '@/lib/auth/firebase';
import {
  clearClientAuthCache,
  fetchSessionShared,
  readDashboardBootstrap,
  readSessionHint,
  saveDashboardBootstrap,
  saveSessionHint,
} from '@/lib/auth/client-cache';
import {
  DashboardPageType,
  User,
  Workspace,
  WorkspaceSummary,
  Team,
  Invitation,
  Employee,
  Project,
  Task,
  TaskStatus,
  Meeting,
  NotificationItem,
  ActivityItem,
  AutomationRule,
  ChatMessage,
  DocumentItem,
  PaperworkWorkflow,
  OrgSettings,
  RolePermission,
  AuditLogItem,
  OrdisAgent,
  CustomCrm,
  CrmDeal,
  CrmContact,
  IntegrationItem,
  WebhookItem,
  ApiKeyItem,
  WorkspaceSettings,
  TeamSettings,
  NotificationSettings,
  MeetingCalendarSettings,
  OrdisSettings,
  DynamicFeature,
} from './types';
import {
  INITIAL_USER,
  INITIAL_WORKSPACES,
  INITIAL_WORKSPACE_SUMMARY,
  INITIAL_TEAMS,
  INITIAL_INVITATIONS,
  INITIAL_EMPLOYEES,
  INITIAL_PROJECTS,
  INITIAL_TASKS,
  INITIAL_MEETINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ACTIVITY,
  INITIAL_AUTOMATIONS,
  INITIAL_DOCUMENTS,
  INITIAL_WORKFLOWS,
  INITIAL_CRM,
  INITIAL_INTEGRATIONS,
  INITIAL_WEBHOOKS,
  INITIAL_API_KEYS,
  INITIAL_ORG_SETTINGS,
  INITIAL_ROLES,
  INITIAL_AUDIT_LOGS,
  INITIAL_AGENTS,
  INITIAL_WORKSPACE_SETTINGS,
  INITIAL_TEAM_SETTINGS,
  INITIAL_NOTIFICATION_SETTINGS,
  INITIAL_MEETING_CALENDAR_SETTINGS,
  INITIAL_ORDIS_SETTINGS,
  getUserWorkspaceName,
  getUserWorkspaceShortName,
  generateWorkspaceAbbreviation,
} from './data';
import type { OrdisContextState } from '@/lib/ordis/engine';
import { isFounderEmail } from '@/lib/auth/founder';
import { useOrdisConversations, type ChatHistoryStatus } from '@/lib/ordis/use-ordis-conversations';
import type { OrdisConversation } from '@/lib/ordis/conversation-types';
import { MAX_TEAM_MEMBERS } from '@/lib/db/types';
import { getPlanLimits, isPaidPlanKey, type PlanLimits } from '@/lib/plans';
import { useRealtime } from '@/lib/realtime/use-realtime';

interface ToastItem {
  id: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  action?: { label: string; onClick: () => void };
  duration?: number; // ms, defaults to 4000
}

interface GenericModalState {
  title: string;
  body: ReactNode;
}

interface DashboardContextType {
  // Navigation & Shell
  currentPage: DashboardPageType;
  setCurrentPage: (page: DashboardPageType) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Multi-Workspace
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeWorkspace: Workspace;
  switchWorkspace: (workspaceId: string) => void;
  fetchWorkspaces: () => Promise<void>;
  syncTeamAndNotifications: (wsId?: string) => Promise<void>;
  workspace: WorkspaceSummary;

  // Panels & Overlays
  activeModal: string | null;
  openModal: (modalId: string) => void;
  closeModal: () => void;
  pricingModalOpen: boolean;
  openPricingModal: () => void;
  closePricingModal: () => void;
  hasPaidAccess: boolean;
  commandPaletteOpen: boolean;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  notificationsOpen: boolean;
  toggleNotifications: () => void;
  closeNotifications: () => void;
  ordisFloatingOpen: boolean;
  setOrdisFloatingOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleOrdisFloating: () => void;
  voiceMode: boolean;
  toggleVoiceMode: () => void;
  profilePanelEmployeeId: string | null;
  openProfilePanel: (employeeId: string) => void;
  closeProfilePanel: () => void;
  selectedMeetingNotes: Meeting | null;
  openMeetingNotes: (meeting: Meeting) => void;
  genericModal: GenericModalState | null;
  openGenericModal: (title: string, body: ReactNode) => void;
  closeGenericModal: () => void;

  // Toasts
  toasts: ToastItem[];
  showToast: (message: string) => void;
  removeToast: (id: string) => void;

  // Entities & Data
  user: User;
  memberLimit: number;
  planLimits: PlanLimits;
  employees: Employee[];
  teams: Team[];
  invitations: Invitation[];
  projects: Project[];
  tasks: Task[];
  meetings: Meeting[];
  notifications: NotificationItem[];
  activity: ActivityItem[];
  chatHistory: ChatMessage[];
  chatConversations: OrdisConversation[];
  activeChatId: string | null;
  chatHistoryReady: boolean;
  chatHistoryStatus: ChatHistoryStatus;
  newOrdisChat: () => void;
  selectOrdisChat: (id: string) => void;
  renameOrdisChat: (id: string, title: string) => void;
  deleteOrdisChat: (id: string) => void;
  clearChatHistory: () => void;

  // Connected Settings State
  workspaceSettings: WorkspaceSettings;
  updateWorkspaceSettings: (updates: Partial<WorkspaceSettings> & Record<string, any>) => Promise<boolean | void> | boolean | void;
  saveWorkspaceName: (name: string, workspaceId?: string) => Promise<boolean>;
  updateWorkspaceName: (name: string, workspaceId?: string) => Promise<boolean>;
  teamSettings: TeamSettings;
  updateTeamSettings: (updates: Partial<TeamSettings>) => void;
  notificationSettings: NotificationSettings;
  updateNotificationSettings: (updates: Partial<NotificationSettings>) => void;
  meetingCalendarSettings: MeetingCalendarSettings;
  updateMeetingCalendarSettings: (updates: Partial<MeetingCalendarSettings>) => void;
  ordisSettings: OrdisSettings;
  updateOrdisSettings: (updates: Partial<OrdisSettings>) => void;
  resetSettingsToDefault: (category?: 'workspace' | 'team' | 'notifications' | 'meetings' | 'ordis' | 'security' | 'all') => void;
  sendTestNotification: (title?: string, message?: string) => void;

  // Integrations & Developer Hub
  integrations: IntegrationItem[];
  toggleIntegration: (id: string) => void;
  webhooks: WebhookItem[];
  addWebhook: (wh: Omit<WebhookItem, 'id' | 'lastTriggered'>) => void;
  apiKeys: ApiKeyItem[];
  addApiKey: (name: string, scopes: string[]) => void;
  revokeApiKey: (id: string) => void;

  // Documents & Paperwork
  documents: DocumentItem[];
  addDocument: (doc: Partial<DocumentItem> & { name: string; type: DocumentItem['type'] }) => void;
  updateDocument: (id: string, updates: Partial<DocumentItem>) => void;
  deleteDocument: (id: string) => void;
  workflows: PaperworkWorkflow[];

  // Automations
  automations: AutomationRule[];
  toggleAutomation: (id: string) => void;
  addAutomation: (auto: Partial<AutomationRule> & { name: string; when: string; then: string }) => void;
  updateAutomation: (id: string, updates: Partial<AutomationRule>) => void;
  deleteAutomation: (id: string) => void;

  // CRM
  crm: CustomCrm;
  customCrm: CustomCrm;
  addDeal: (deal: Omit<CrmDeal, 'id' | 'lastActivity'>) => void;
  updateDealStage: (dealId: string, stage: string) => void;
  addContact: (contact: Omit<CrmContact, 'id' | 'lastContact'>) => void;
  submitAgencyRequest: (req: { company: string; email: string; solutionType: string; requirements: string; privacyConsent: boolean }) => void;

  // Security & Org
  orgSettings: OrgSettings;
  roles: RolePermission[];
  auditLogs: AuditLogItem[];
  auditLog: AuditLogItem[];
  agents: OrdisAgent[];
  ordisAgents: OrdisAgent[];
  addAuditEntry: (actorOrAction: string, actionOrTarget: string, targetOrDetails?: string, maybeDetails?: string) => void;
  fetchAuditLogs: () => Promise<void>;

  // Mutations
  addTask: (task: Partial<Task> & { name: string }) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  assignTask: (taskId: string, assigneeIds: string[]) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
  toggleTaskComplete: (taskId: string) => void;
  addProject: (proj: Partial<Project> & { name: string }) => void;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addMeeting: (meeting: Partial<Meeting> & { name: string; meetingUrl: string }) => void;
  updateMeeting: (id: string, updates: Partial<Meeting>) => Promise<boolean> | void;
  deleteMeeting: (id: string) => Promise<boolean> | void;
  addEmployee: (emp: Partial<Employee> & { name: string; role: string; department?: string }) => void;
  updateEmployee: (id: string, updates: Partial<Employee>) => void;
  removeEmployee: (id: string) => Promise<void> | void;
  sendInvitation: (inv: { email: string; name?: string; roleTitle?: string; workspaceRole: string; department?: string; team?: string | null; planTier?: 'standard' }) => void;
  revokeInvitation: (id: string) => void;
  acceptInvitation: (invitationIdOrToken: string) => void;
  declineInvitation: (invitationId: string) => void;
  sendOrdisMessage: (text: string) => void;
  ordisQuota: {
    used: number;
    limit: number | null;
    remaining: number | null;
    limitReached: boolean;
  };
  markNotificationsRead: () => void;

  // Dynamic Features
  dynamicFeatures: DynamicFeature[];
  setDynamicFeatures: React.Dispatch<React.SetStateAction<DynamicFeature[]>>;

  // Ordis AI Engine State & Settings (Groq Cloud)
  groqApiKey: string;
  setGroqApiKey: (key: string) => void;
  ordisModel: string;
  setOrdisModel: (model: string) => void;
  aiEngineStatus: 'groq' | 'local_fallback';

  // Enterprise Directory & Vouchers
  seedEnterpriseDirectory: (targetCount?: number) => void;
  resetEnterpriseDirectory: () => void;
  redeemedCodes: string[];
  redeemCode: (code: string) => Promise<{ success: boolean; message: string; perks?: string[] }>;

  // Helper getters
  getEmployee: (id: string) => Employee | undefined;
  getProject: (id: string) => Project | undefined;
  getTasksForProject: (projectId: string) => Task[];
  getTasksForEmployee: (employeeId: string) => Task[];
  getTasksByStatus: (status: TaskStatus) => Task[];
  getUpcomingMeetings: () => Meeting[];
  getCompletedMeetings: () => Meeting[];
  updateOrgSettings: (updates: Partial<OrgSettings>) => void;
  toggleAgent: (id: string) => void;
  updateUserPhoto: (photoURL: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const getPageFromPathname = (path: string | null): DashboardPageType => {
    if (!path || path === '/dashboard' || path === '/dashboard/') return 'home';
    const segment = path.replace(/^\/dashboard\/?/, '').split('/')[0];
    const validPages: DashboardPageType[] = [
      'home', 'ordis', 'tasks', 'projects', 'team', 'documents', 'calendar',
      'meetings', 'analytics', 'workspace', 'automations', 'integrations', 'settings'
    ];
    if (validPages.includes(segment as DashboardPageType)) {
      return segment as DashboardPageType;
    }
    return 'home';
  };

  const currentPage = getPageFromPathname(pathname);

  const hasPaidAccessRef = useRef<boolean>(false);
  const [pricingModalOpen, setPricingModalOpen] = useState<boolean>(false);
  const openPricingModal = () => setPricingModalOpen(true);
  const closePricingModal = () => setPricingModalOpen(false);
  const requirePaidAccess = (): boolean => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return false;
    }
    return true;
  };

  const setCurrentPage = (page: DashboardPageType) => {
    const target = page === 'home' ? '/dashboard' : `/dashboard/${page}`;
    router.push(target);
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);

  // Ordis Floating & Voice State
  const [ordisFloatingOpen, setOrdisFloatingOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);

  // Dynamic Features State
  const [dynamicFeatures, setDynamicFeatures] = useState<DynamicFeature[]>([
    {
      id: 'feat_csat_enterprise',
      name: 'Client CSAT & Feedback Collector',
      category: 'Client Experience & CRM',
      description: 'Collects NPS and 5-star feedback ratings from clients upon project milestone completion.',
      icon: '',
      fields: [
        { name: 'Client Email', type: 'email', placeholder: 'client@company.com' },
        { name: 'CSAT Rating (1-5)', type: 'number', placeholder: '5' },
        { name: 'Feedback Notes', type: 'textarea', placeholder: 'Client remarks...' },
      ],
      actions: [
        { label: 'Submit CSAT Review', actionKey: 'submit', style: 'primary' },
        { label: 'Export Report', actionKey: 'export', style: 'secondary' },
      ],
      status: 'active',
      createdAt: new Date().toISOString(),
      builtBy: 'ordis_pro',
    },
  ]);



  // Ordis AI Engine State & Persistent Settings (Groq Cloud)
  const [groqApiKey, setGroqApiKeyState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cursis_groq_api_key') || '';
    }
    return '';
  });

  const setGroqApiKey = (key: string) => {
    setGroqApiKeyState(key);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cursis_groq_api_key', key);
    }
  };

  const [ordisModel, setOrdisModelState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cursis_ordis_model');
      if (
        saved &&
        (saved === 'openai/gpt-oss-20b' ||
          saved === 'llama-3.3-70b-versatile' ||
          saved === 'openai/gpt-oss-120b')
      ) {
        return saved;
      }
      return 'openai/gpt-oss-20b';
    }
    return 'openai/gpt-oss-20b';
  });

  const setOrdisModel = (m: string) => {
    setOrdisModelState(m);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cursis_ordis_model', m);
    }
  };

  const [aiEngineStatus, setAiEngineStatus] = useState<'groq' | 'local_fallback'>('local_fallback');

  const [selectedMeetingNotes, setSelectedMeetingNotes] = useState<Meeting | null>(null);
  const [genericModal, setGenericModal] = useState<GenericModalState | null>(null);
  const [profilePanelEmployeeId, setProfilePanelEmployeeId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toggleOrdisFloating = () => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return;
    }
    setOrdisFloatingOpen((prev) => !prev);
  };
  const toggleVoiceMode = () => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return;
    }
    setVoiceMode((prev) => !prev);
  };

  // Global Ctrl+J / Cmd+J shortcut for Ordis floating assistant
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (!hasPaidAccessRef.current) {
          setPricingModalOpen(true);
          return;
        }
        setOrdisFloatingOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, []);

  // Multi-Workspace State
  const [workspaces, setWorkspaces] = useState<Workspace[]>(INITIAL_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    // Initialize from localStorage to persist workspace selection across page refreshes
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cursis_active_workspace_id');
      if (saved) return saved;
    }
    return 'ws_default';
  });
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  const fetchWorkspaces = async (): Promise<void> => {
    try {
      const authToken = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
      const res = await fetch('/api/workspaces', {
        credentials: 'include',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        const serverWs = data.data?.workspaces || data.workspaces;
        if (Array.isArray(serverWs) && serverWs.length > 0) {
          let nameMap: Record<string, string> = {};
          let globalCustomName: string | null = null;
          if (typeof window !== 'undefined') {
            try {
              globalCustomName = localStorage.getItem('cursis_custom_workspace_name');
              const rawMap = localStorage.getItem('cursis_workspace_names');
              if (rawMap) nameMap = JSON.parse(rawMap);
            } catch { }
          }

          const mergedWs = serverWs.map((w: Workspace, idx: number) => {
            const customForThis =
              nameMap[w.id] ||
              (typeof window !== 'undefined' ? localStorage.getItem(`cursis_ws_name_${w.id}`) : null) ||
              (idx === 0 && globalCustomName ? globalCustomName : null);

            if (customForThis) {
              return {
                ...w,
                name: customForThis,
                shortName: generateWorkspaceAbbreviation(customForThis),
              };
            }
            return w;
          });

          setWorkspaces(mergedWs);
          setOrdisUsageByWs((prev) => {
            const next = { ...prev };
            const currentPeriod = new Date().toISOString().slice(0, 7);
            for (const w of mergedWs as Workspace[]) {
              if (w?.id && typeof w.ordisPromptsUsed === 'number') {
                next[w.id] = {
                  period: w.ordisPromptsPeriod || currentPeriod,
                  used: w.ordisPromptsUsed,
                };
              }
            }
            return next;
          });
          setActiveWorkspaceId((prev) => {
            if (!prev || prev === 'ws_public' || prev === 'ws_default' || !mergedWs.some((w: Workspace) => w.id === prev)) {
              return mergedWs[0].id;
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.warn('Failed to fetch workspaces:', err);
    }
  };

  const switchWorkspace = async (workspaceId: string) => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return;
    }
    if (workspaces.some((w) => w.id === workspaceId)) {
      setActiveWorkspaceId(workspaceId);
      // Persist active workspace to localStorage for page refresh persistence
      if (typeof window !== 'undefined') {
        localStorage.setItem('cursis_active_workspace_id', workspaceId);
      }
      // Feature 8: Reset ALL tenant-scoped state immediately to prevent ghost data or stale entities leaking
      setEmployees([]);
      setInvitations([]);
      setCrm({ ...INITIAL_CRM, deals: [], contacts: [], followUps: [] });
      setAutomations([]);
      setApiKeys([]);
      setWebhooks([]);
      setAuditLogs([]);
      setTasks([]);
      setProjects([]);
      setDocuments([]);
      setMeetings([]);

      const ws = workspaces.find((w) => w.id === workspaceId);
      showToast(`Switched to ${ws?.name || 'workspace'}`);

      // Feature 9: Synchronize active workspace to server session and MongoDB user profile
      try {
        await fetch('/api/workspaces/switch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workspaceId }),
        });
      } catch (err) {
        console.warn('Failed to synchronize workspace switch to server:', err);
      }

      syncTeamAndNotifications(workspaceId);
    }
  };

  // Base State Entities
  const [userProfile, setUser] = useState<User>(INITIAL_USER);
  // Derive permissions on every render so a workspace switch cannot retain the previous role.
  const user = userForWorkspace(userProfile, workspaces, activeWorkspaceId);
  const hasPaidAccess = Boolean(
    userProfile.hasPaidAccess ||
      (userProfile.activePlan && userProfile.activePlan.status === 'active') ||
      (activeWorkspace?.id !== 'ws_default' &&
        activeWorkspace?.id !== 'ws_public' &&
        isPaidPlanKey(activeWorkspace?.tier))
  );
  hasPaidAccessRef.current = hasPaidAccess;
  const planLimits = useMemo(
    () => getPlanLimits(activeWorkspace?.tier, user?.email, user?.activePlan),
    [activeWorkspace?.tier, user?.email, user?.activePlan]
  );
  const [ordisUsageByWs, setOrdisUsageByWs] = useState<Record<string, { period: string; used: number }>>({});
  const ordisQuota = useMemo(() => {
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const limit = planLimits.ordisPromptLimit;
    const wsKey = activeWorkspace?.id || activeWorkspaceId;
    const localEntry = wsKey ? ordisUsageByWs[wsKey] : undefined;
    const serverUsed = activeWorkspace?.ordisPromptsPeriod === currentPeriod
      ? (activeWorkspace.ordisPromptsUsed ?? 0)
      : 0;
    const used = limit === null
      ? 0
      : (localEntry?.period === currentPeriod ? localEntry.used : serverUsed);
    const remaining = limit === null ? null : Math.max(0, limit - used);
    return {
      used,
      limit,
      remaining,
      limitReached: limit !== null && used >= limit,
    };
  }, [
    planLimits.ordisPromptLimit,
    ordisUsageByWs,
    activeWorkspace?.id,
    activeWorkspace?.ordisPromptsPeriod,
    activeWorkspace?.ordisPromptsUsed,
    activeWorkspaceId,
  ]);
  const [employees, setEmployees] = useState<Employee[]>(INITIAL_EMPLOYEES);
  const [memberLimit, setMemberLimit] = useState<number>(MAX_TEAM_MEMBERS);
  useEffect(() => {
    setMemberLimit(planLimits.maxMembers);
  }, [planLimits.maxMembers]);
  const removedMemberIdsRef = useRef<Set<string>>(new Set());
  const [teams] = useState<Team[]>(INITIAL_TEAMS);
  const [invitations, setInvitations] = useState<Invitation[]>(INITIAL_INVITATIONS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);
  const [meetings, setMeetings] = useState<Meeting[]>(INITIAL_MEETINGS);
  const meetingsRef = useRef<Meeting[]>(meetings);
  meetingsRef.current = meetings;
  const deletedMeetingIdsRef = useRef<Map<string, number>>(new Map());
  const pendingMeetingUpdatesRef = useRef<Map<string, { updates: Partial<Meeting>; ts: number }>>(new Map());
  const pendingMeetingPostsRef = useRef<Map<string, Promise<void>>>(new Map());
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [activity, setActivity] = useState<ActivityItem[]>(INITIAL_ACTIVITY);
  const [automations, setAutomations] = useState<AutomationRule[]>(INITIAL_AUTOMATIONS);
  const [documents, setDocuments] = useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [workflows] = useState<PaperworkWorkflow[]>(INITIAL_WORKFLOWS);
  const [crm, setCrm] = useState<CustomCrm>(INITIAL_CRM);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>(INITIAL_INTEGRATIONS);
  const [webhooks, setWebhooks] = useState<WebhookItem[]>(INITIAL_WEBHOOKS);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(INITIAL_API_KEYS);
  const [orgSettings, setOrgSettings] = useState<OrgSettings>(INITIAL_ORG_SETTINGS);
  const [roles] = useState<RolePermission[]>(INITIAL_ROLES);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(INITIAL_AUDIT_LOGS);
  const [agents, setAgents] = useState<OrdisAgent[]>(INITIAL_AGENTS);

  // Connected Settings State
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings>(INITIAL_WORKSPACE_SETTINGS);
  const [teamSettings, setTeamSettings] = useState<TeamSettings>(INITIAL_TEAM_SETTINGS);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(INITIAL_NOTIFICATION_SETTINGS);
  const [meetingCalendarSettings, setMeetingCalendarSettings] = useState<MeetingCalendarSettings>(INITIAL_MEETING_CALENDAR_SETTINGS);
  const [ordisSettings, setOrdisSettings] = useState<OrdisSettings>(INITIAL_ORDIS_SETTINGS);



  const [redeemedCodes, setRedeemedCodes] = useState<string[]>([]);
  const hasBootstrappedRef = useRef(false);
  const initialSyncedWsRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;
    const hint = readSessionHint();
    const boot = readDashboardBootstrap(hint?.uid);
    const storedWsId =
      typeof window !== 'undefined' ? localStorage.getItem('cursis_active_workspace_id') : null;
    let resolvedWsId: string | undefined = storedWsId || undefined;

    if (boot?.workspaces && boot.workspaces.length > 0) {
      setWorkspaces(boot.workspaces);
      const nextWsId =
        (storedWsId && boot.workspaces.some((w) => w.id === storedWsId) ? storedWsId : null) ||
        (boot.activeWorkspaceId && boot.workspaces.some((w) => w.id === boot.activeWorkspaceId)
          ? boot.activeWorkspaceId
          : boot.workspaces[0].id);
      resolvedWsId = nextWsId;
      setActiveWorkspaceId(nextWsId);
    } else if (hint?.workspaceId) {
      resolvedWsId =
        storedWsId && storedWsId !== 'ws_default' && storedWsId !== 'ws_public'
          ? storedWsId
          : hint.workspaceId;
      setActiveWorkspaceId((prev) =>
        prev && prev !== 'ws_default' && prev !== 'ws_public' ? prev : hint.workspaceId!
      );
    }

    if (boot?.user) {
      setUser(boot.user);
    } else if (hint?.email) {
      const displayName = hint.displayName || hint.email.split('@')[0];
      const initials =
        displayName
          .split(' ')
          .filter(Boolean)
          .map((n: string) => n[0])
          .join('')
          .toUpperCase()
          .substring(0, 2) || 'CU';
      const isFounder = isFounderEmail(hint.email);
      setUser((prev) => ({
        ...prev,
        id: hint.uid || prev.id,
        name: displayName,
        email: hint.email,
        initials,
        role: isFounder ? 'Founder & CEO' : (hint.title || prev.role),
        avatar: hint.photoURL || null,
        photoURL: hint.photoURL || null,
        color: isFounder ? '#FF5500' : prev.color,
        planTier: hint.planTier || 'standard',
        platformRole: hint.platformRole === 'admin' ? 'admin' : 'user',
        activePlan: hint.activePlan ?? null,
        hasPaidAccess: Boolean(hint.hasPaidAccess || (hint.activePlan && hint.activePlan.status === 'active')),
        workspaceRole: hint.workspaceRole || 'member',
      }));
    }

    const matchesActiveWs =
      !boot?.activeWorkspaceId || !resolvedWsId || boot.activeWorkspaceId === resolvedWsId;
    if (matchesActiveWs) {
      if (boot?.tasks) setTasks(boot.tasks);
      if (boot?.projects) setProjects(boot.projects);
      if (boot?.meetings) setMeetings(boot.meetings);
      if (boot?.employees && boot.employees.length > 0) setEmployees(boot.employees);
      if (boot?.notifications) setNotifications(boot.notifications);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!userProfile?.id || userProfile.id === 'u1' || !userProfile.email || userProfile.email === 'member@cursis.io') return;
    saveSessionHint({
      uid: userProfile.id,
      email: userProfile.email,
      displayName: userProfile.name,
      photoURL: userProfile.photoURL,
      workspaceId: activeWorkspaceId,
      workspaceRole: userProfile.workspaceRole,
      platformRole: userProfile.platformRole,
      activePlan: userProfile.activePlan ?? null,
      hasPaidAccess: userProfile.hasPaidAccess,
      planTier: userProfile.planTier,
    });
    saveDashboardBootstrap({
      uid: userProfile.id,
      user: userProfile,
      workspaces,
      activeWorkspaceId,
      tasks,
      projects,
      meetings,
      employees,
      notifications,
    });
  }, [userProfile, workspaces, activeWorkspaceId, tasks, projects, meetings, employees, notifications]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('cursis_redeemed_codes');
      if (saved) setRedeemedCodes(JSON.parse(saved));
    } catch { }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !hasPaidAccess) return;
    fetch('/api/redeem')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.redeemedCodes)) {
          setRedeemedCodes((prev) => Array.from(new Set([...prev, ...data.redeemedCodes])));
        }
      })
      .catch(() => { });
  }, [hasPaidAccess]);

  const {
    chatHistory, chatConversations, activeChatId, chatHistoryReady, chatHistoryStatus,
    newOrdisChat, selectOrdisChat, renameOrdisChat, deleteOrdisChat, beginOrdisChat,
  } = useOrdisConversations(user.id, activeWorkspaceId, hasPaidAccess);

  // Dynamically keep default workspace name in sync with user's name
  useEffect(() => {
    if (!user?.name || user.name === 'Workspace Member') return;

    // Check if user set a custom workspace name in setup wizard or settings
    const customWsName = typeof window !== 'undefined' ? localStorage.getItem('cursis_custom_workspace_name') : null;
    if (customWsName) {
      setWorkspaces((prev) =>
        prev.map((w, idx) => {
          if (w.id === activeWorkspaceId || w.id === 'ws_default' || w.id === 'ws_public' || idx === 0) {
            return {
              ...w,
              name: customWsName,
              shortName: generateWorkspaceAbbreviation(customWsName),
            };
          }
          return w;
        })
      );
      setWorkspaceSettings((prev) => ({ ...prev, name: customWsName }));
      setOrgSettings((prev) => ({ ...prev, name: customWsName }));
      return;
    }

    const userWsName = getUserWorkspaceName(user.name);
    const userWsShortName = getUserWorkspaceShortName(user.name);

    setWorkspaces((prev) =>
      prev.map((w) => {
        if (w.id === 'ws_default' || w.id === 'ws_public') {
          if (
            w.name === 'Cursis Workspace' ||
            w.name === 'Cursis HQ' ||
            w.name === 'My Workspace' ||
            w.name.endsWith("'s Workspace") ||
            w.name.endsWith("' Workspace")
          ) {
            return {
              ...w,
              name: userWsName,
              shortName: userWsShortName,
            };
          }
        }
        return w;
      })
    );

    setWorkspaceSettings((prev) => {
      if (
        !prev.name ||
        prev.name === 'Cursis HQ' ||
        prev.name === 'Cursis Workspace' ||
        prev.name === 'My Workspace' ||
        prev.name.endsWith("'s Workspace") ||
        prev.name.endsWith("' Workspace")
      ) {
        return { ...prev, name: userWsName };
      }
      return prev;
    });

    setOrgSettings((prev) => {
      if (
        !prev.name ||
        prev.name === 'Cursis HQ' ||
        prev.name === 'Cursis Workspace' ||
        prev.name === 'My Workspace' ||
        prev.name.endsWith("'s Workspace") ||
        prev.name.endsWith("' Workspace")
      ) {
        return { ...prev, name: userWsName };
      }
      return prev;
    });
  }, [user.name]);

  // Persistent Team & Notifications Synchronization with MongoDB
  const syncTeamAndNotifications = async (wsId?: string) => {
    const currentGen = ((syncTeamAndNotifications as any)._gen = ((syncTeamAndNotifications as any)._gen || 0) + 1);
    const syncStartedAt = Date.now();
    const targetWsId = wsId || (activeWorkspaceId && activeWorkspaceId !== 'ws_public' && activeWorkspaceId !== 'ws_default' ? activeWorkspaceId : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id || ''));
    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem(`cursis_removed_members_${targetWsId}`) || '[]');
        if (Array.isArray(stored)) {
          stored.forEach((item: string) => removedMemberIdsRef.current.add(item));
        }
      } catch { }
    }
    try {
      const url = targetWsId ? `/api/team?workspaceId=${encodeURIComponent(targetWsId)}` : '/api/team';
      const authToken = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;

      // Parallelize live MongoDB queries concurrently for fast dashboard response
      const [teamRes, notifRes, taskRes, mtgRes, projRes, docRes, autoRes] = await Promise.all([
        fetch(url, { credentials: 'include' }).catch(() => null),
        fetch(`/api/notifications?workspaceId=${encodeURIComponent(targetWsId)}`, { credentials: 'include' }).catch(() => null),
        fetch(`/api/tasks?workspaceId=${encodeURIComponent(targetWsId)}`, {
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        }).catch(() => null),
        fetch(`/api/meetings?workspaceId=${encodeURIComponent(targetWsId)}`, {
          credentials: 'include',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        }).catch(() => null),
        fetch(`/api/projects?workspaceId=${encodeURIComponent(targetWsId)}`, {
          credentials: 'include',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        }).catch(() => null),
        fetch(`/api/documents?workspaceId=${encodeURIComponent(targetWsId)}`, {
          credentials: 'include',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        }).catch(() => null),
        fetch(`/api/automations?workspaceId=${encodeURIComponent(targetWsId)}`, { credentials: 'include' }).catch(() => null),
      ]);

      if (currentGen !== (syncTeamAndNotifications as any)._gen) {
        return; // Superseded by a newer sync invocation
      }

      // 1. Live team members and invitations
      if (teamRes && teamRes.ok) {
        const teamData = await teamRes.json().catch(() => null);
        if (teamData) {
          const serverTeam = teamData.data?.team || teamData.team;
          const serverInvs = teamData.data?.invitations || teamData.invitations;
          const srvLimit = teamData.data?.memberLimit ?? teamData.memberLimit;
          if (typeof srvLimit === 'number') {
            setMemberLimit(srvLimit);
          }

          if (Array.isArray(serverTeam) && serverTeam.length > 0) {
            setEmployees((prev) => {
              const mappedServer = serverTeam
                .filter((u: any) => {
                  const uId = u.id || u.uid;
                  const cleanEmail = (u.email || '').trim().toLowerCase();
                  if (uId && removedMemberIdsRef.current.has(uId)) return false;
                  if (cleanEmail && removedMemberIdsRef.current.has(cleanEmail)) return false;
                  return true;
                })
                .map((u: any): Employee => {
                  const cleanEmail = (u.email || '').trim().toLowerCase();
                  const isMemFounder = isFounderEmail(cleanEmail);
                  const displayName = u.displayName || u.name || (cleanEmail ? cleanEmail.split('@')[0] : 'Team Member');
                  const initials = displayName
                    .split(' ')
                    .filter(Boolean)
                    .map((n: string) => n[0])
                    .join('')
                    .toUpperCase()
                    .substring(0, 2) || 'CU';

                  const roleTitle = isMemFounder ? 'Founder & CEO' : (u.title || u.role || 'Team Member');
                  const deptName = isMemFounder ? 'Leadership' : (u.department || 'Engineering');
                  const deptId = isMemFounder ? 'dept_leadership' : ('dept_' + deptName.toLowerCase().replace(/\s+/g, '_'));
                  const wsRole = u.role || 'member';
                  const tier = (u.planTier as 'standard') || 'standard';

                  return {
                    id: u.id || u.uid || 'u_' + Math.random().toString(36).substring(2, 8),
                    name: displayName,
                    initials,
                    role: roleTitle,
                    teamIds: u.teamIds || ['team_core'],
                    workspaceRole: wsRole,
                    // Real-time calculated presence
                    status: (() => {
                      const isSelf = (u.id === user.id || u.uid === user.id || (user.email && cleanEmail === user.email.toLowerCase()));
                      if (isSelf) {
                        return (typeof navigator !== 'undefined' && !navigator.onLine) ? 'offline' : 'online';
                      }
                      if (u.presence === 'offline') return 'offline';
                      if (u.lastActiveAt) {
                        const diffMs = Date.now() - new Date(u.lastActiveAt).getTime();
                        return diffMs < 120000 ? (u.presence || 'online') : 'offline';
                      }
                      return (u.presence === 'online' || u.presence === 'away' || u.presence === 'busy') ? u.presence : 'offline';
                    })(),
                    color: u.color || (isMemFounder ? '#FF5500' : '#f59e0b'),
                    tasks: typeof u.tasks === 'number' ? u.tasks : 0,
                    projects: typeof u.projects === 'number' ? u.projects : 0,
                    email: cleanEmail,
                    skills: u.skills && u.skills.length > 0 ? u.skills : (isMemFounder ? ['Strategy', 'Leadership', 'Architecture'] : ['General']),
                    joinedAt: u.createdAt ? u.createdAt.split('T')[0] : (u.joinedAt || new Date().toISOString().split('T')[0]),
                    invitedBy: u.invitedBy || null,
                    planTier: tier,
                    photoURL: u.photoURL || u.avatar || null,
                    avatar: u.photoURL || u.avatar || null,
                  };
                });

              return mappedServer;
            });
          } else if (Array.isArray(serverTeam)) {
            setEmployees([]);
          }

          if (Array.isArray(serverInvs)) {
            setInvitations(serverInvs);
          }
        }
      }

      // 2. User's persistent notifications
      if (notifRes && notifRes.ok) {
        const notifData = await notifRes.json().catch(() => null);
        if (notifData) {
          const serverNotifs = notifData.data?.notifications || notifData.notifications;
          if (Array.isArray(serverNotifs)) {
            setNotifications(
              serverNotifs.map((n: any): NotificationItem => {
                let timeStr = 'Just now';
                if (n.createdAt) {
                  const diffMs = Date.now() - new Date(n.createdAt).getTime();
                  const diffMin = Math.floor(diffMs / 60000);
                  if (diffMin < 1) timeStr = 'Just now';
                  else if (diffMin < 60) timeStr = `${diffMin}m ago`;
                  else {
                    const diffHr = Math.floor(diffMin / 60);
                    if (diffHr < 24) timeStr = `${diffHr}h ago`;
                    else timeStr = `${Math.floor(diffHr / 24)}d ago`;
                  }
                }
                return {
                  id: n.id || 'notif_' + Math.random().toString(36).substring(2, 8),
                  type: n.type || 'team',
                  text: n.text || n.message || 'Notification',
                  time: timeStr,
                  read: Boolean(n.read),
                  icon: n.icon || 'bell',
                  referenceId: n.referenceId,
                  invitationData: n.invitationData,
                };
              })
            );
          }
        }
      }

      // 3. Workspace tasks
      if (taskRes && taskRes.ok) {
        const taskData = await taskRes.json().catch(() => null);
        if (taskData) {
          const serverTasks = taskData.data?.tasks || taskData.tasks;
          if (Array.isArray(serverTasks)) {
            const reverseStatusMap: Record<string, TaskStatus> = {
              todo: 'todo',
              in_progress: 'in-progress',
              in_review: 'review',
              done: 'completed',
              blocked: 'todo',
            };
            const mappedServerTasks: Task[] = serverTasks.map((st: any) => ({
              id: st.id,
              workspaceId: st.workspaceId || targetWsId,
              departmentId: st.departmentId || st.department || undefined,
              name: st.title || st.name || 'Untitled Task',
              project: st.projectId || st.project || 'proj_core',
              assignee: st.assigneeId || st.assignee || '',
              assignees: st.assignees || (st.assigneeId ? [st.assigneeId] : []),
              priority: (st.priority as any) || 'medium',
              status: reverseStatusMap[st.status] || (st.status as TaskStatus) || 'todo',
              deadline: st.dueDate ? st.dueDate.split('T')[0] : (st.deadline || new Date().toISOString().split('T')[0]),
              tags: Array.isArray(st.tags) ? st.tags : [],
              description: st.description || '',
              estimatedHours: st.estimatedHours || 4,
              subtasks: Array.isArray(st.subtasks)
                ? st.subtasks.map((s: any) => ({
                  id: s.id || 'sub_' + Math.random().toString(36).substring(2, 6),
                  name: s.title || s.name || 'Subtask',
                  done: Boolean(s.completed || s.done),
                }))
                : [],
            }));

            setTasks(mappedServerTasks);
          }
        }
      }

      // 4. Workspace meetings
      if (mtgRes && mtgRes.ok) {
        const mtgData = await mtgRes.json().catch(() => null);
        if (mtgData) {
          const serverMtgs = mtgData.data?.meetings || mtgData.meetings;
          if (Array.isArray(serverMtgs)) {
            const mappedMtgs: Meeting[] = serverMtgs.map((m: any) => ({
              id: m.id,
              name: m.title || m.name || 'Meeting',
              title: m.title || m.name || 'Meeting',
              platform: m.platform || 'google_meet',
              meetingUrl: normalizeMeetingUrl(m.meetingUrl),
              date: m.date || (m.scheduledAt ? m.scheduledAt.split('T')[0] : '2026-09-09'),
              time: m.time || (m.scheduledAt && m.scheduledAt.includes('T') ? m.scheduledAt.split('T')[1].substring(0, 5) : '14:00'),
              duration: m.duration || m.durationMinutes || 30,
              participants: m.participants || m.attendees || [],
              hostId: m.hostId || '',
              hostName: m.hostName || 'Host',
              project: m.projectId || m.project || null,
              status: m.status || 'scheduled',
              agenda: m.agenda || '',
              notes: m.notes || '',
              summary: m.summary || '',
              aiSummary: m.aiSummary || (m.summary ? { summary: m.summary, decisions: [], actionItems: (m.actionItems || []).map((a: any) => ({ task: a.text || a.title || a.task, assignee: a.assigneeId || a.assignee || '', deadline: a.dueDate || a.deadline || '' })), followUps: [] } : null),
            }));

            setMeetings((prev) => {
              const nowTs = Date.now();
              const filteredServer = mappedMtgs
                .filter((m) => {
                  const deletedAt = deletedMeetingIdsRef.current.get(m.id);
                  if (deletedAt === undefined) return true;
                  // Keep deleted item suppressed if the delete happened shortly before or after this sync started
                  if (deletedAt >= syncStartedAt - 15000 || nowTs - deletedAt < 15000) {
                    return false;
                  }
                  return true;
                })
                .map((m) => {
                  const pendingEdit = pendingMeetingUpdatesRef.current.get(m.id);
                  if (pendingEdit && pendingEdit.ts >= syncStartedAt - 15000) {
                    return { ...m, ...pendingEdit.updates };
                  }
                  return m;
                });

              // Prune settled tombstones once the server no longer returns them after sufficient settling time
              const returnedServerIds = new Set(mappedMtgs.map((m) => m.id));
              for (const [deletedId, deletedAt] of deletedMeetingIdsRef.current.entries()) {
                if (!returnedServerIds.has(deletedId) && nowTs - deletedAt > 30000) {
                  deletedMeetingIdsRef.current.delete(deletedId);
                }
              }

              const serverIds = new Set(filteredServer.map((m) => m.id));
              const inFlight = prev.filter(
                (m) =>
                  !serverIds.has(m.id) &&
                  !deletedMeetingIdsRef.current.has(m.id) &&
                  m.id.startsWith('m_') &&
                  nowTs - parseInt(m.id.split('_')[1] || '0', 10) < 15000
              );
              return [...filteredServer, ...inFlight];
            });
          }
        }
      }

      // 5. Workspace projects
      if (projRes && projRes.ok) {
        const projData = await projRes.json().catch(() => null);
        if (currentGen !== (syncTeamAndNotifications as any)._gen) return;
        const serverProjects = projData?.projects || projData?.data?.projects;
        if (Array.isArray(serverProjects)) {
          setProjects(serverProjects.map((p: any) => ({
            id: p.id,
            name: p.name,
            icon: p.icon || 'folder',
            color: p.color || '#FF5500',
            desc: p.description || p.desc || '',
            progress: p.progressPercent ?? p.progress ?? 0,
            status: p.health || p.status || 'Planning',
            deadline: p.deadline || '',
            team: p.teamMemberIds || p.team || [],
            tasks: p.taskCount ?? p.tasks ?? 0,
            completed: p.completedTaskCount ?? p.completed ?? 0,
            milestones: Array.isArray(p.milestones)
              ? p.milestones.map((m: any) => ({
                id: m.id || 'm_' + Math.random().toString(36).substring(2, 6),
                name: m.name || m.title || 'Milestone',
                date: (m.dueDate || m.date || '').split('T')[0],
                completed: Boolean(m.completed),
              }))
              : [],
          })));
        }
      }

      // 6. Workspace documents
      if (docRes && docRes.ok) {
        const docData = await docRes.json().catch(() => null);
        const serverDocs = docData?.documents || docData?.data?.documents;
        if (Array.isArray(serverDocs)) {
          setDocuments(serverDocs.map((d: any) => ({
            id: d.id,
            name: d.title || d.name || 'Untitled Document',
            type: (d.category as any) || (d.type as any) || 'knowledge',
            size: d.fileSize || d.size || '',
            updated: d.updatedAt ? d.updatedAt.split('T')[0] : (d.createdAt ? d.createdAt.split('T')[0] : (d.updated || 'Recently')),
            author: d.authorName || d.author || 'Team Member',
            project: d.projectId || d.project || '',
            tags: Array.isArray(d.tags) ? d.tags : [],
            version: d.version || 1,
            versions: Array.isArray(d.versions) ? d.versions : [],
            aiSummary: d.summary || d.aiSummary || '',
            keyClauses: Array.isArray(d.keyClauses) ? d.keyClauses : [],
            sharedWith: Array.isArray(d.sharedWith) ? d.sharedWith : [],
            esignStatus: d.esignStatus || null,
            fileUrl: d.fileUrl,
            fileType: d.fileType,
            fileSize: d.fileSize,
            category: d.category,
            content: d.content || '',
          })));
        }
      }

      // 7. Workspace automations
      if (autoRes && autoRes.ok) {
        const autoData = await autoRes.json().catch(() => null);
        const serverAutos = autoData?.automations || autoData?.data?.automations;
        if (Array.isArray(serverAutos)) {
          setAutomations(serverAutos.map((a: any) => ({
            id: a.id || a._id,
            name: a.name,
            active: a.active !== undefined ? a.active : (a.isActive !== undefined ? a.isActive : true),
            when: a.when || a.trigger?.event || a.trigger?.type || 'Trigger',
            condition: a.condition || null,
            then: a.then || (Array.isArray(a.actions) ? a.actions.map((act: any) => act.type).join(', ') : 'Action'),
            icon: a.icon || '',
            color: a.color || '#FF5500',
            type: a.type || 'standard',
            executionCount: a.executionCount || a.runCount || 0,
            lastRun: a.lastRun || a.lastRunAt || 'Never',
          })));
        }
      }
    } catch (e) {
      console.warn('Notice: Background sync error:', e);
    }
  };

  const refreshSessionProfile = async (options?: { initial?: boolean }): Promise<void> => {
    try {
      const res = await fetchSessionShared({ forceFresh: !options?.initial, maxAgeMs: 5000 });
      if (res.status === 403) {
        clearClientAuthCache();
        if (typeof window !== 'undefined') {
          window.location.href = res.suspended ? '/login?suspended=true' : '/login';
        }
        return;
      }
        if (res.ok && res.user) {
          const sessUser = res.user;
          if (sessUser) {
            const hasPaid = Boolean(
              sessUser.hasPaidAccess || (sessUser.activePlan && sessUser.activePlan.status === 'active')
            );
            const displayName = sessUser.displayName || sessUser.email.split('@')[0];
          const initials = displayName
            .split(' ')
            .filter(Boolean)
            .map((n: string) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2) || 'CU';

          const isFounder = isFounderEmail(sessUser.email);
          const isOwner = sessUser.workspaceRole === 'owner';
          const userRoleTitle = isFounder ? 'Founder & CEO' : (sessUser.title || (isOwner ? 'Workspace Owner' : 'Team Member'));
          const userWorkspaceRole = sessUser.workspaceRole || 'member';
          const userDept = isFounder ? 'Leadership' : (sessUser.department || 'Engineering');
          const userSkills = isFounder ? ['Strategy', 'Leadership', 'Architecture'] : (sessUser.skills || ['General']);

          const userPlanTier = sessUser.planTier || 'standard';

          const localCachedPhoto = typeof window !== 'undefined' ? localStorage.getItem(`cursis_user_photo_${sessUser.email}`) : null;
          const resolvedPhotoURL = sessUser.photoURL || localCachedPhoto || null;
          if (typeof window !== 'undefined' && resolvedPhotoURL && sessUser.email) {
            try {
              localStorage.setItem(`cursis_user_photo_${sessUser.email}`, resolvedPhotoURL);
            } catch { }
          }

          const activeUser: User = {
            id: sessUser.uid || 'u1',
            name: displayName,
            email: sessUser.email,
            initials,
            role: userRoleTitle,
            avatar: resolvedPhotoURL,
            color: isFounder ? '#FF5500' : '#f59e0b',
            photoURL: resolvedPhotoURL,
            planTier: userPlanTier,
            platformRole: sessUser.platformRole === 'admin' ? 'admin' : 'user',
            activePlan: sessUser.activePlan ?? null,
            hasPaidAccess: Boolean(
              sessUser.hasPaidAccess || (sessUser.activePlan && sessUser.activePlan.status === 'active')
            ),
            workspaceRole: userWorkspaceRole,
          };

          setUser(activeUser);

          if (options?.initial) {
            // Dynamically name default workspace based on authenticated user or custom setup name
            const customWsName = typeof window !== 'undefined' ? localStorage.getItem('cursis_custom_workspace_name') : null;
            const userWsName = customWsName || getUserWorkspaceName(activeUser.name);
            const userWsShortName = customWsName ? generateWorkspaceAbbreviation(customWsName) : getUserWorkspaceShortName(activeUser.name);

            setWorkspaces((prev) =>
              prev.map((w, idx) => {
                if (w.id === activeWorkspaceId || w.id === 'ws_default' || w.id === 'ws_public' || idx === 0) {
                  return {
                    ...w,
                    name: userWsName,
                    shortName: userWsShortName,
                  };
                }
                return w;
              })
            );

            setWorkspaceSettings((prev) => {
              if (!prev.name || prev.name === 'Cursis HQ' || prev.name === 'Cursis Workspace' || prev.name === 'My Workspace') {
                return { ...prev, name: userWsName };
              }
              return prev;
            });

            setOrgSettings((prev) => {
              if (!prev.name || prev.name === 'Cursis HQ' || prev.name === 'Cursis Workspace' || prev.name === 'My Workspace') {
                return { ...prev, name: userWsName };
              }
              return prev;
            });

            // Ensure current user is in employees list and purge any fake simulated members
            setEmployees((prev) => {
              const cleanPrev = prev.filter((e) => !e.id.startsWith('u_std_') && !e.id.startsWith('u_pro_') && !e.id.startsWith('emp_'));
              const existingIdx = cleanPrev.findIndex((e) => e.id === activeUser.id || (e.email && activeUser.email && e.email.toLowerCase() === activeUser.email.toLowerCase()) || e.id === 'u1');
              if (existingIdx !== -1) {
                const updated = [...cleanPrev];
                const prevEmp = updated[existingIdx];
                const targetIsFounder = isFounderEmail(activeUser.email);
                updated[existingIdx] = {
                  ...prevEmp,
                  id: activeUser.id,
                  name: activeUser.name,
                  email: activeUser.email,
                  initials: activeUser.initials,
                  role: targetIsFounder ? 'Founder & CEO' : (!/founder|ceo/i.test(prevEmp.role) ? prevEmp.role : (activeUser.role || 'User')),
                  workspaceRole: userWorkspaceRole,
                  planTier: prevEmp.planTier || userPlanTier,
                  photoURL: activeUser.photoURL || null,
                  avatar: activeUser.photoURL || null,
                };
                return updated;
              } else {
                return [
                  {
                    id: activeUser.id,
                    name: activeUser.name,
                    initials: activeUser.initials,
                    role: userRoleTitle,
                    teamIds: ['team_core'],
                    workspaceRole: userWorkspaceRole,
                    status: 'online',
                    color: isFounder ? '#FF5500' : '#f59e0b',
                    tasks: 0,
                    projects: 0,
                    email: activeUser.email,
                    skills: userSkills,
                    joinedAt: new Date().toISOString().split('T')[0],
                    planTier: userPlanTier,
                    photoURL: activeUser.photoURL || null,
                    avatar: activeUser.photoURL || null,
                  },
                  ...cleanPrev,
                ];
              }
            });

            // Resolve primary workspace without stalling behind another serial fetch
            const primaryWsId = sessUser.workspaceId || 'ws_' + sessUser.uid;
            setActiveWorkspaceId((prev) => (prev && prev !== 'ws_default' && prev !== 'ws_public' ? prev : primaryWsId));
            if (hasPaid && initialSyncedWsRef.current !== primaryWsId) {
              initialSyncedWsRef.current = primaryWsId;
              void syncTeamAndNotifications(primaryWsId);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Session sync notice:', err);
    }
  };

  // Hydrate and sync authenticated user, workspaces, and entities concurrently on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const gcalState = params.get('gcal');
        const gcalError = params.get('gcal_error');
        if (gcalState === 'connected') {
          showToast('Google Calendar connected. You can now generate Google Meet links.');
          params.delete('gcal');
        } else if (gcalError) {
          showToast(gcalError);
          params.delete('gcal_error');
        }
        if (gcalState || gcalError) {
          const nextSearch = params.toString();
          const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`;
          window.history.replaceState(null, '', nextUrl);
        }
      } catch { }
    }

    const hint = readSessionHint();
    const savedWs =
      (typeof window !== 'undefined' ? localStorage.getItem('cursis_active_workspace_id') : null) ||
      hint?.workspaceId;
    const validSavedWs = savedWs && savedWs !== 'ws_default' && savedWs !== 'ws_public' ? savedWs : null;

    void refreshSessionProfile({ initial: true });
  }, []);

  useEffect(() => {
    if (!hasPaidAccess) return;
    const hint = readSessionHint();
    const savedWs =
      (typeof window !== 'undefined' ? localStorage.getItem('cursis_active_workspace_id') : null) ||
      hint?.workspaceId;
    const validSavedWs = savedWs && savedWs !== 'ws_default' && savedWs !== 'ws_public' ? savedWs : null;

    void fetchWorkspaces();
    if (validSavedWs && initialSyncedWsRef.current !== validSavedWs) {
      initialSyncedWsRef.current = validSavedWs;
      void syncTeamAndNotifications(validSavedWs);
    }
  }, [hasPaidAccess]);

  // Real-time SSE listener for live plan & workspace changes
  useRealtime({
    workspaceId: activeWorkspaceId,
    enabled: Boolean(hasPaidAccess && activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'),
    onEvent: {
      'workspace.updated': () => {
        void refreshSessionProfile();
        void fetchWorkspaces();
      },
    },
  });

  // Real-time polling & window focus synchronization for multi-user dashboard updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (!hasPaidAccessRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncTeamAndNotifications(activeWorkspaceId);
      void refreshSessionProfile();
      void fetchWorkspaces();
    }, 15000);

    let focusTimer: NodeJS.Timeout | null = null;
    const handleFocus = () => {
      if (focusTimer) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        void refreshSessionProfile();
        if (!hasPaidAccessRef.current) return;
        syncTeamAndNotifications(activeWorkspaceId);
        void fetchWorkspaces();
      }, 1000);
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      clearInterval(interval);
      if (focusTimer) clearTimeout(focusTimer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeWorkspaceId, hasPaidAccess]);

  const updateUserPhoto = async (photoURL: string): Promise<boolean> => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ photoURL }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update profile photo');
      }

      const updatedUrl = data.photoURL || photoURL;

      if (typeof window !== 'undefined') {
        try {
          if (data.token) {
            localStorage.setItem('cursis_token', data.token);
          }
          if (user.email) {
            localStorage.setItem(`cursis_user_photo_${user.email}`, updatedUrl);
          }
        } catch { }
      }

      setUser((prev) => ({
        ...prev,
        avatar: updatedUrl,
        photoURL: updatedUrl,
      }));

      setEmployees((prev) =>
        prev.map((e) =>
          e.id === user.id || (e.email && user.email && e.email.toLowerCase() === user.email.toLowerCase())
            ? { ...e, avatar: updatedUrl, photoURL: updatedUrl }
            : e
        )
      );

      return true;
    } catch (err: any) {
      console.error('Update photo error:', err);
      throw err;
    }
  };

  const handleSignOut = async () => {
    showToast('Signing out of workspace...');
    if (typeof window !== 'undefined') {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('cursis_')) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
      } catch { }
    }
    await signOutUser('/login?logout=true');
  };

  const showToast = (message: string) => {
    const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const openModal = (modalId: string) => {
    setActiveModal(modalId);
  };
  const closeModal = () => setActiveModal(null);
  const openCommandPalette = () => {
    setCommandPaletteOpen(true);
  };
  const closeCommandPalette = () => setCommandPaletteOpen(false);
  const toggleNotifications = () => {
    setNotificationsOpen((prev) => !prev);
  };
  const closeNotifications = () => setNotificationsOpen(false);
  const openProfilePanel = (employeeId: string) => {
    setProfilePanelEmployeeId(employeeId);
  };
  const closeProfilePanel = () => setProfilePanelEmployeeId(null);
  const openMeetingNotes = (m: Meeting) => {
    setSelectedMeetingNotes(m);
    setActiveModal('meeting-notes-modal');
  };
  const openGenericModal = (title: string, body: ReactNode) => {
    setGenericModal({ title, body });
  };
  const closeGenericModal = () => setGenericModal(null);
  const clearChatHistory = newOrdisChat;

  // Helper to play notification chime
  const playNotificationChime = () => {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Ignore audio autoplay restrictions
    }
  };

  // Hydrate settings from localStorage on client mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedWs = localStorage.getItem('cursis_workspace_settings');
      if (savedWs) {
        const parsed = JSON.parse(savedWs);
        if (parsed.name === 'Cursis HQ' || parsed.name === 'Cursis Workspace' || parsed.name === 'My Workspace') {
          delete parsed.name;
        }
        setWorkspaceSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedTeam = localStorage.getItem('cursis_team_settings');
      if (savedTeam) {
        const parsed = JSON.parse(savedTeam);
        setTeamSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedNotif = localStorage.getItem('cursis_notification_settings');
      if (savedNotif) {
        const parsed = JSON.parse(savedNotif);
        setNotificationSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedMeet = localStorage.getItem('cursis_meeting_calendar_settings');
      if (savedMeet) {
        const parsed = JSON.parse(savedMeet);
        setMeetingCalendarSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedOrdis = localStorage.getItem('cursis_ordis_settings');
      if (savedOrdis) {
        const parsed = JSON.parse(savedOrdis);
        setOrdisSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedOrg = localStorage.getItem('cursis_org_settings');
      if (savedOrg) {
        const parsed = JSON.parse(savedOrg);
        setOrgSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch (e) {
      console.warn('Notice: Could not load cached settings:', e);
    }
  }, []);

  // Workspace accents and density only apply while the dashboard is active.
  useEffect(() => {
    if (typeof document === 'undefined' || !isDashboardPath(window.location.pathname)) return;
    const root = document.documentElement;
    const normalizedAccent = (workspaceSettings.accentColor || '').trim().toLowerCase();
    if (
      normalizedAccent &&
      normalizedAccent !== '#000' &&
      normalizedAccent !== '#000000' &&
      normalizedAccent !== '#18181b'
    ) {
      root.style.setProperty('--c-brand', workspaceSettings.accentColor);
      root.style.setProperty('--c-brand-hover', workspaceSettings.accentColor);
    } else {
      root.style.removeProperty('--c-brand');
      root.style.removeProperty('--c-brand-hover');
    }
    if (workspaceSettings.density) {
      root.setAttribute('data-density', workspaceSettings.density);
    }

  }, [workspaceSettings.accentColor, workspaceSettings.density]);

  // Real-time online/offline presence tracking and 45s heartbeat
  useEffect(() => {
    if (typeof window === 'undefined' || !hasPaidAccess) return;

    const sendHeartbeat = (statusPresence: 'online' | 'offline' | 'away' = 'online') => {
      const token = localStorage.getItem('cursis_token');
      const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
        ? activeWorkspaceId
        : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

      fetch('/api/team', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          workspaceId: wsId,
          updates: {
            presence: navigator.onLine ? statusPresence : 'offline',
            lastActiveAt: new Date().toISOString(),
          },
        }),
      }).catch(() => { });
    };

    const handleOnline = () => {
      showToast('You are back online');
      sendHeartbeat('online');
      setEmployees((prev) =>
        prev.map((e) =>
          e.id === user.id || (user.email && e.email && e.email.toLowerCase() === user.email.toLowerCase())
            ? { ...e, status: 'online' }
            : e
        )
      );
    };

    const handleOffline = () => {
      showToast('You are currently offline');
      setEmployees((prev) =>
        prev.map((e) =>
          e.id === user.id || (user.email && e.email && e.email.toLowerCase() === user.email.toLowerCase())
            ? { ...e, status: 'offline' }
            : e
        )
      );
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        sendHeartbeat('away');
      } else {
        sendHeartbeat('online');
      }
    };

    const handleUnload = () => {
      const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
        ? activeWorkspaceId
        : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);
      const payload = JSON.stringify({
        userId: user.id,
        workspaceId: wsId,
        updates: {
          presence: 'offline',
          lastActiveAt: new Date().toISOString(),
        },
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/team', new Blob([payload], { type: 'application/json' }));
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleUnload);

    // Initial online ping
    sendHeartbeat('online');

    const interval = setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') {
        sendHeartbeat('online');
      }
    }, 45000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleUnload);
      clearInterval(interval);
    };
  }, [hasPaidAccess, user.id, user.email, activeWorkspaceId, workspaces]);

  // Fetch audit logs from backend on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('cursis_token');
    fetch('/api/security/audit-logs', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data?.auditLogs && Array.isArray(data.auditLogs)) {
          const mapped: AuditLogItem[] = data.auditLogs.map((log: any) => ({
            id: log.id,
            actor: log.actorName || log.actor || 'System',
            action: log.action || '',
            target: log.targetType || log.target || '',
            details: typeof log.details === 'object' ? (log.details?.summary || JSON.stringify(log.details)) : String(log.details || ''),
            timestamp: log.createdAt || log.timestamp || new Date().toISOString(),
          }));
          if (mapped.length > 0) setAuditLogs(mapped);
        }
      })
      .catch(() => { });
  }, []);  // ---- Workspace Name Mutation Handlers with Full Persistence ----
  const saveWorkspaceName = async (name: string, targetId?: string): Promise<boolean> => {
    if (!requirePaidAccess()) return false;
    const cleanName = (name || '').trim();
    if (!cleanName) {
      showToast('Workspace name cannot be empty');
      return false;
    }

    const wsIdToUpdate = targetId || activeWorkspaceId || 'ws_default';
    const shortName = generateWorkspaceAbbreviation(cleanName);
    const prevWorkspaces = workspaces;
    const prevWorkspaceSettings = workspaceSettings;
    const prevOrgSettings = orgSettings;

    const prevCustomWsName = typeof window !== 'undefined' ? localStorage.getItem('cursis_custom_workspace_name') : null;
    const prevWsNameKey = typeof window !== 'undefined' ? localStorage.getItem(`cursis_ws_name_${wsIdToUpdate}`) : null;
    const prevNameMapRaw = typeof window !== 'undefined' ? localStorage.getItem('cursis_workspace_names') : null;
    const prevSavedWsRaw = typeof window !== 'undefined' ? localStorage.getItem('cursis_workspace_settings') : null;
    const prevSavedOrgRaw = typeof window !== 'undefined' ? localStorage.getItem('cursis_org_settings') : null;

    const restoreLocalStorage = () => {
      if (typeof window === 'undefined') return;
      try {
        if (prevCustomWsName !== null) localStorage.setItem('cursis_custom_workspace_name', prevCustomWsName);
        else localStorage.removeItem('cursis_custom_workspace_name');

        if (prevWsNameKey !== null) localStorage.setItem(`cursis_ws_name_${wsIdToUpdate}`, prevWsNameKey);
        else localStorage.removeItem(`cursis_ws_name_${wsIdToUpdate}`);

        if (prevNameMapRaw !== null) localStorage.setItem('cursis_workspace_names', prevNameMapRaw);
        else localStorage.removeItem('cursis_workspace_names');

        if (prevSavedWsRaw !== null) localStorage.setItem('cursis_workspace_settings', prevSavedWsRaw);
        else localStorage.removeItem('cursis_workspace_settings');

        if (prevSavedOrgRaw !== null) localStorage.setItem('cursis_org_settings', prevSavedOrgRaw);
        else localStorage.removeItem('cursis_org_settings');
      } catch { }
    };

    // 1. Immediately update local state in workspaces array
    setWorkspaces((prev) =>
      prev.map((w, idx) => {
        const isTarget =
          w.id === wsIdToUpdate ||
          (wsIdToUpdate === 'ws_default' && (w.id === 'ws_default' || w.id === 'ws_public' || idx === 0)) ||
          (!targetId && w.id === activeWorkspaceId);
        if (isTarget) {
          return {
            ...w,
            name: cleanName,
            shortName,
          };
        }
        return w;
      })
    );

    // 2. Synchronize workspaceSettings & orgSettings
    setWorkspaceSettings((prev) => ({ ...prev, name: cleanName }));
    setOrgSettings((prev) => ({ ...prev, name: cleanName }));

    // 3. Immediately persist to localStorage for instant recovery across reloads
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cursis_custom_workspace_name', cleanName);
        localStorage.setItem(`cursis_ws_name_${wsIdToUpdate}`, cleanName);
        const existingMapRaw = localStorage.getItem('cursis_workspace_names');
        const nameMap = existingMapRaw ? JSON.parse(existingMapRaw) : {};
        nameMap[wsIdToUpdate] = cleanName;
        localStorage.setItem('cursis_workspace_names', JSON.stringify(nameMap));

        const savedWs = localStorage.getItem('cursis_workspace_settings');
        if (savedWs) {
          const parsed = JSON.parse(savedWs);
          parsed.name = cleanName;
          localStorage.setItem('cursis_workspace_settings', JSON.stringify(parsed));
        }

        const savedOrg = localStorage.getItem('cursis_org_settings');
        if (savedOrg) {
          const parsedOrg = JSON.parse(savedOrg);
          parsedOrg.name = cleanName;
          localStorage.setItem('cursis_org_settings', JSON.stringify(parsedOrg));
        }
      } catch (e) {
        console.warn('LocalStorage save workspace name warning:', e);
      }
    }

    // 4. Persist to MongoDB backend
    try {
      const serverTargetId =
        wsIdToUpdate !== 'ws_default' && wsIdToUpdate !== 'ws_public'
          ? wsIdToUpdate
          : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id || 'ws_default');

      // Call primary PATCH /api/workspaces
      const res = await fetch('/api/workspaces', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: serverTargetId,
          name: cleanName,
        }),
      });

      if (!res.ok) {
        setWorkspaces(prevWorkspaces);
        setWorkspaceSettings(prevWorkspaceSettings);
        setOrgSettings(prevOrgSettings);
        restoreLocalStorage();
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || errData.message || 'Failed to update workspace name');
        return false;
      }

      // Call companion /api/workspaces/[id]/settings
      fetch(`/api/workspaces/${encodeURIComponent(serverTargetId)}/settings`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName }),
      }).catch(() => { });

      const data = await res.json().catch(() => null);
      if (data?.data?.workspace?.name) {
        const confirmed = data.data.workspace.name;
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === serverTargetId || w.id === wsIdToUpdate
              ? { ...w, name: confirmed, shortName: generateWorkspaceAbbreviation(confirmed) }
              : w
          )
        );
      }

      addAuditEntry(user.name, 'workspace.renamed', 'Workspace Settings', `Renamed workspace to "${cleanName}"`);
      showToast(`Workspace name saved: ${cleanName}`);
      return true;
    } catch (err) {
      console.warn('Backend save workspace name warning:', err);
      setWorkspaces(prevWorkspaces);
      setWorkspaceSettings(prevWorkspaceSettings);
      setOrgSettings(prevOrgSettings);
      restoreLocalStorage();
      showToast('Failed to update workspace name: Network error');
      return false;
    }
  };

  const updateWorkspaceName = saveWorkspaceName;

  // ---- Settings Mutation Handlers with Persistence ----
  const updateWorkspaceSettings = async (updates: Partial<WorkspaceSettings> & Record<string, any>) => {
    if (updates.theme) setDashboardTheme(updates.theme);
    // Appearance is a personal browser preference, available to every workspace role.
    if (updates.theme && Object.keys(updates).every(key => key === 'theme')) {
      setWorkspaceSettings(prev => ({ ...prev, theme: updates.theme }));
      return true;
    }
    if (!requirePaidAccess()) return false;
    if (updates.name && updates.name.trim()) {
      const renameOk = await saveWorkspaceName(updates.name.trim());
      if (!renameOk) return false;
    }

    setWorkspaceSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cursis_workspace_settings', JSON.stringify(next));
      } catch { }

      // Sync active workspace attributes (name, tagline, accentColor)
      setWorkspaces((wsList) =>
        wsList.map((w) => {
          if (w.id === activeWorkspaceId) {
            return {
              ...w,
              ...(updates.name ? { name: updates.name, shortName: generateWorkspaceAbbreviation(updates.name) } : {}),
              ...(updates.tagline ? { tagline: updates.tagline } : {}),
              ...(updates.accentColor ? { color: updates.accentColor } : {}),
            };
          }
          return w;
        })
      );

      if (updates.name) {
        try {
          localStorage.setItem('cursis_custom_workspace_name', updates.name);
        } catch { }
      }

      if (updates.name || updates.industry || updates.timezone || updates.language || updates.dateFormat) {
        setOrgSettings((org) => {
          const nextOrg: OrgSettings = {
            ...org,
            ...(updates.name ? { name: updates.name } : {}),
            ...(updates.industry ? { industry: updates.industry } : {}),
            ...(updates.timezone ? { timezone: updates.timezone } : {}),
            ...(updates.language ? { language: updates.language } : {}),
            ...(updates.dateFormat ? { dateFormat: updates.dateFormat } : {}),
          };
          try {
            localStorage.setItem('cursis_org_settings', JSON.stringify(nextOrg));
          } catch { }
          return nextOrg;
        });
      }

      return next;
    });
    addAuditEntry(user.name, 'workspace.settings.updated', 'Workspace Settings', 'Updated workspace customization, identity, and theme');
    showToast('Workspace settings saved');

    // Persist to MongoDB through /api/workspaces/[id]/settings
    try {
      const targetWsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
        ? activeWorkspaceId
        : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id || 'ws_default');

      const res = await fetch(`/api/workspaces/${encodeURIComponent(targetWsId)}/settings`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: updates.name,
          tagline: updates.tagline,
          industry: updates.industry,
          teamSize: updates.teamSize,
          settings: {
            theme: updates.accentColor,
            timezone: updates.timezone,
            language: updates.language,
            dateFormat: updates.dateFormat,
            companyTone: updates.companyTone,
            ambientMonitoring: updates.ambientMonitoring,
            approvalRequiredForActions: updates.approvalRequiredForActions,
            simulationMode: updates.simulationMode,
            riskTolerance: updates.riskTolerance,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.data?.workspace?.name) {
          const savedName = data.data.workspace.name;
          setWorkspaces((prev) =>
            prev.map((w) => (w.id === targetWsId ? { ...w, name: savedName, shortName: generateWorkspaceAbbreviation(savedName) } : w))
          );
        }
      }
    } catch (err) {
      console.warn('Workspace settings DB persist warning:', err);
    }
  };

  const updateTeamSettings = (updates: Partial<TeamSettings>) => {
    if (!requirePaidAccess()) return;
    setTeamSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cursis_team_settings', JSON.stringify(next));
      } catch { }
      return next;
    });
    addAuditEntry(user.name, 'team.settings.updated', 'Team Settings', 'Updated team governance, member permissions, and invite policies');
    showToast('Team settings updated ');
  };

  const updateNotificationSettings = (updates: Partial<NotificationSettings>) => {
    if (!requirePaidAccess()) return;
    setNotificationSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cursis_notification_settings', JSON.stringify(next));
      } catch { }
      return next;
    });
    addAuditEntry(user.name, 'notifications.settings.updated', 'Notifications', 'Updated notification alerts and sound channels');
    showToast('Notification preferences saved ');
  };

  const updateMeetingCalendarSettings = (updates: Partial<MeetingCalendarSettings>) => {
    if (!requirePaidAccess()) return;
    setMeetingCalendarSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cursis_meeting_calendar_settings', JSON.stringify(next));
      } catch { }
      return next;
    });
    addAuditEntry(user.name, 'calendar.settings.updated', 'Meeting & Calendar', 'Updated scheduling lead times, platform, and defaults');
    showToast('Calendar preferences saved ');
  };

  const updateOrdisSettings = (updates: Partial<OrdisSettings>) => {
    if (!requirePaidAccess()) return;
    setOrdisSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('cursis_ordis_settings', JSON.stringify(next));
      } catch { }
      return next;
    });
    addAuditEntry(user.name, 'ordis.settings.updated', 'Ordis AI', 'Updated autonomous action permissions, mode, and briefing');
    showToast('Ordis AI settings updated ');
  };

  const resetSettingsToDefault = (category?: 'workspace' | 'team' | 'notifications' | 'meetings' | 'ordis' | 'security' | 'all') => {
    if (!requirePaidAccess()) return;
    if (!category || category === 'all' || category === 'workspace') {
      setWorkspaceSettings(INITIAL_WORKSPACE_SETTINGS);
      try { localStorage.removeItem('cursis_workspace_settings'); } catch { }
    }
    if (!category || category === 'all' || category === 'team') {
      setTeamSettings(INITIAL_TEAM_SETTINGS);
      try { localStorage.removeItem('cursis_team_settings'); } catch { }
    }
    if (!category || category === 'all' || category === 'notifications') {
      setNotificationSettings(INITIAL_NOTIFICATION_SETTINGS);
      try { localStorage.removeItem('cursis_notification_settings'); } catch { }
    }
    if (!category || category === 'all' || category === 'meetings') {
      setMeetingCalendarSettings(INITIAL_MEETING_CALENDAR_SETTINGS);
      try { localStorage.removeItem('cursis_meeting_calendar_settings'); } catch { }
    }
    if (!category || category === 'all' || category === 'ordis') {
      setOrdisSettings(INITIAL_ORDIS_SETTINGS);
      try { localStorage.removeItem('cursis_ordis_settings'); } catch { }
    }
    if (!category || category === 'all' || category === 'security') {
      setOrgSettings(INITIAL_ORG_SETTINGS);
      try { localStorage.removeItem('cursis_org_settings'); } catch { }
    }
    addAuditEntry(user.name, 'settings.reset', 'Settings', `Reset ${category || 'all'} preferences to system defaults`);
    showToast(`Reset ${category || 'all'} preferences to defaults `);
  };

  const sendTestNotification = (title?: string, message?: string) => {
    if (!requirePaidAccess()) return;
    const text = title ? `${title}: ${message || ''}` : 'Test alert: Workspace notifications are working seamlessly!';
    setNotifications((prev) => [
      { id: 'notif_' + Date.now(), type: 'system', text, time: 'Just now', read: false, icon: '' },
      ...prev,
    ]);
    if (notificationSettings.soundEnabled) {
      playNotificationChime();
    }
    showToast(' Test notification sent to drawer!');
  };

  // ---- Audit Log Mutation ----
  const fetchAuditLogs = async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
      const res = await fetch('/api/security/audit-logs', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.auditLogs && Array.isArray(data.auditLogs)) {
          const mapped: AuditLogItem[] = data.auditLogs.map((log: any) => ({
            id: log.id,
            actor: log.actorName || log.actor || 'System',
            action: log.action || '',
            target: log.targetType || log.target || '',
            details: typeof log.details === 'object' ? (log.details?.summary || JSON.stringify(log.details)) : String(log.details || ''),
            timestamp: log.createdAt || log.timestamp || new Date().toISOString(),
          }));
          setAuditLogs(mapped);
        }
      }
    } catch (e) {
      console.warn('fetchAuditLogs notice:', e);
    }
  };

  const addAuditEntry = (actorOrAction: string, actionOrTarget: string, targetOrDetails?: string, maybeDetails?: string) => {
    let actor = user?.name || user?.email || 'System';
    let action = actorOrAction;
    let target = actionOrTarget;
    let details = targetOrDetails || '';

    if (maybeDetails !== undefined) {
      actor = actorOrAction;
      action = actionOrTarget;
      target = targetOrDetails || '';
      details = maybeDetails;
    }

    const entry: AuditLogItem = {
      id: 'al_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      actor,
      action,
      target,
      details,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => [entry, ...prev]);

    // Persist to backend
    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch('/api/security/audit-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ action, target, details }),
    }).catch(() => { });
  };

  // ---- Task Mutations ----
  const addTask = (taskData: Partial<Task> & { name: string }) => {
    if (!requirePaidAccess()) return;
    if (!['owner', 'admin'].includes(user.workspaceRole || 'member')) {
      showToast('Only workspace owners and admins can create or assign tasks.');
      return;
    }
    const explicitProject = taskData.project || '';
    if (explicitProject && planLimits.maxTasksPerProject !== null) {
      const projTaskCount = tasks.filter((t) => t.project === explicitProject).length;
      if (projTaskCount >= planLimits.maxTasksPerProject) {
        showToast(`Project task limit reached (${planLimits.maxTasksPerProject} tasks per project max on ${planLimits.name}). Upgrade to Pro for unlimited tasks.`);
        return;
      }
    }

    const newTask: Task = {
      id: 't_' + Date.now(),
      name: taskData.name,
      estimatedHours: taskData.estimatedHours || 2,
      project: explicitProject,
      assignee: taskData.assignee || user.id,
      assignees: taskData.assignees || [taskData.assignee || user.id],
      priority: taskData.priority || 'medium',
      status: taskData.status || 'todo',
      deadline: taskData.deadline || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      tags: taskData.tags || ['General'],
      description: taskData.description || '',
      subtasks: taskData.subtasks || [],
    };

    setTasks((prev) => [newTask, ...prev]);

    // Update employee tasks count
    setEmployees((prev) =>
      prev.map((e) => (e.id === newTask.assignee ? { ...e, tasks: e.tasks + 1 } : e))
    );

    // Update project tasks count
    if (newTask.project) {
      setProjects((prev) =>
        prev.map((p) => (p.id === newTask.project ? { ...p, tasks: p.tasks + 1 } : p))
      );
    }

    // Add activity
    const emp = employees.find((e) => e.id === newTask.assignee);
    const actText = `Task "${newTask.name}" created for ${emp ? emp.name : 'team'}`;
    setActivity((prev) => [{ id: 'act_' + Date.now(), text: actText, time: 'Just now', dot: '#FF5500' }, ...prev]);

    if (notificationSettings.tasksEnabled) {
      setNotifications((prev) => [
        { id: 'notif_' + Date.now(), type: 'task', text: actText, time: 'Just now', read: false, icon: '' },
        ...prev,
      ]);
    }

    showToast(`Task "${newTask.name}" created `);

    // Persist task to MongoDB via API and trigger assignee notification
    const statusMap: Record<string, string> = {
      'in-progress': 'in_progress',
      'completed': 'done',
      'review': 'in_review',
      'todo': 'todo',
    };

    const assigneeName = emp?.name || '';
    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;

    // Safe date parse helper
    let safeDueDate = new Date(Date.now() + 7 * 86400000).toISOString();
    if (newTask.deadline) {
      const parsedD = new Date(newTask.deadline);
      if (!isNaN(parsedD.getTime())) {
        safeDueDate = parsedD.toISOString();
      }
    }

    fetch('/api/tasks', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        id: newTask.id,
        title: newTask.name,
        estimatedHours: newTask.estimatedHours,
        description: newTask.description || '',
        assigneeId: newTask.assignee,
        assigneeName: assigneeName,
        assignees: newTask.assignees || [newTask.assignee],
        projectId: newTask.project || undefined,
        priority: newTask.priority,
        status: statusMap[newTask.status] || newTask.status,
        dueDate: safeDueDate,
        tags: newTask.tags || [],
        workspaceId: wsId,
        subtasks: newTask.subtasks || [],
      }),
    })
      .then(async (res) => {
        if (res.ok) {
          // Refresh notifications and sync state
          setTimeout(() => syncTeamAndNotifications(wsId), 600);
        } else {
          const errData = await res.json().catch(() => ({}));
          if (res.status === 403 && errData?.error) {
            setTasks((prev) => prev.filter((t) => t.id !== newTask.id));
            showToast(errData.error);
          }
        }
      })
      .catch((err) => {
        console.warn('Task API persist notice:', err);
      });
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    if (!requirePaidAccess()) return;
    if (
      (updates.assignee !== undefined || updates.assignees !== undefined) &&
      !['owner', 'admin'].includes(user.workspaceRole || 'member')
    ) {
      showToast('Only workspace owners and admins can assign or reassign tasks.');
      return;
    }
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
    showToast('Task updated ');

    const statusMap: Record<string, string> = {
      'in-progress': 'in_progress',
      'completed': 'done',
      'review': 'in_review',
      'todo': 'todo',
    };

    const payload: Record<string, any> = { id };
    if (updates.name !== undefined) payload.title = updates.name;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.assignee !== undefined) {
      payload.assigneeId = updates.assignee;
      const emp = employees.find((e) => e.id === updates.assignee);
      if (emp) payload.assigneeName = emp.name;
    }
    if (updates.assignees !== undefined) payload.assignees = updates.assignees;
    if (updates.project !== undefined) payload.projectId = updates.project;
    if (updates.subtasks !== undefined) payload.subtasks = updates.subtasks;
    if (updates.priority !== undefined) payload.priority = updates.priority;
    if (updates.status !== undefined) payload.status = statusMap[updates.status] || updates.status;
    if (updates.deadline !== undefined) {
      const d = new Date(updates.deadline);
      payload.dueDate = !isNaN(d.getTime()) ? d.toISOString() : new Date().toISOString();
    }
    if (updates.tags !== undefined) payload.tags = updates.tags;

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    }).catch((err) => console.warn('Task update persist notice:', err));
  };

  const deleteTask = (id: string) => {
    if (!requirePaidAccess()) return;
    const existing = tasks.find((t) => t.id === id);
    if (existing) {
      // Decrement employee task count
      if (existing.assignee) {
        setEmployees((prev) =>
          prev.map((e) => (e.id === existing.assignee ? { ...e, tasks: Math.max(0, e.tasks - 1) } : e))
        );
      }
      // Decrement project task count
      if (existing.project) {
        setProjects((prev) =>
          prev.map((p) => (p.id === existing.project ? { ...p, tasks: Math.max(0, p.tasks - 1) } : p))
        );
      }
      // Add audit entry
      addAuditEntry(user.name, 'task.deleted', existing.name, `Deleted task "${existing.name}"`);
    }

    setTasks((prev) => prev.filter((t) => t.id !== id));

    // Async persist to API with auth token
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
      fetch(`/api/tasks/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }).catch(() => { });
    } catch { }

    showToast('Task deleted successfully');
  };
  const assignTask = (taskId: string, assigneeIds: string[]) => {
    if (!requirePaidAccess()) return;
    if (!['owner', 'admin'].includes(user.workspaceRole || 'member')) {
      showToast('Only workspace owners and admins can assign tasks.');
      return;
    }
    const primary = assigneeIds[0] || user.id;
    const emp = employees.find((e) => e.id === primary);
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, assignee: primary, assignees: assigneeIds } : t))
    );
    showToast('Task assigned ');

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        assigneeId: primary,
        assigneeName: emp?.name || '',
      }),
    }).catch((err) => console.warn('Task assign persist notice:', err));
  };

  const updateTaskStatus = (taskId: string, status: TaskStatus) => {
    if (!requirePaidAccess()) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    showToast(`Task status moved to ${status} `);

    const statusMap: Record<string, string> = {
      'in-progress': 'in_progress',
      'completed': 'done',
      'review': 'in_review',
      'todo': 'todo',
    };

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        status: statusMap[status] || status,
      }),
    }).catch((err) => console.warn('Task status persist notice:', err));
  };

  const toggleTaskComplete = (taskId: string) => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return;
    }
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextStatus: TaskStatus = target.status === 'completed' ? 'in-progress' : 'completed';

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const act = `Task "${t.name}" marked as ${nextStatus === 'completed' ? 'done' : 'in progress'}`;
          setActivity((a) => [{ id: 'act_' + Date.now(), text: act, time: 'Just now', dot: '#00b341' }, ...a]);
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );

    const statusMap: Record<string, string> = {
      'in-progress': 'in_progress',
      'completed': 'done',
      'review': 'in_review',
      'todo': 'todo',
    };

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        status: statusMap[nextStatus],
      }),
    }).catch((err) => console.warn('Task toggle complete persist notice:', err));
  };

  // ---- Project Mutations ----
  const addProject = (projData: Partial<Project> & { name: string }) => {
    if (!requirePaidAccess()) return;
    if (planLimits.maxProjects !== null && projects.length >= planLimits.maxProjects) {
      showToast(`Project limit reached (${planLimits.maxProjects} projects max on ${planLimits.name}). Upgrade to Pro for unlimited projects.`);
      return;
    }
    const newProj: Project = {
      id: projData.id || ('p_' + Date.now()),
      name: projData.name,
      icon: projData.icon || '',
      color: projData.color || '#FF5500',
      desc: projData.desc || 'New workspace initiative',
      progress: projData.progress ?? 0,
      status: projData.status || 'Planning',
      deadline: projData.deadline || '2026-10-01',
      team: projData.team || [user.id],
      tasks: projData.tasks ?? 0,
      completed: projData.completed ?? 0,
      milestones: projData.milestones || [],
    };
    setProjects((prev) => [newProj, ...prev]);
    showToast(`Project "${newProj.name}" created`);

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);
    fetch('/api/projects', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        workspaceId: wsId,
        name: newProj.name,
        description: newProj.desc,
        deadline: newProj.deadline,
        budget: (projData as any).budget,
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setProjects((prev) => prev.filter((p) => p.id !== newProj.id));
          if (data?.error) showToast(data.error);
          return;
        }
        if (data.project?.id) {
          setProjects((prev) => prev.map((p) => (p.id === newProj.id ? { ...p, id: data.project.id } : p)));
        }
      })
      .catch((err) => console.warn('Project persist notice:', err));
  };

  const updateProject = (id: string, updates: Partial<Project>) => {
    if (!requirePaidAccess()) return;
    const prevProjects = projects;
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));

    const serverPayload: Record<string, any> = {};
    if (updates.name !== undefined) serverPayload.name = updates.name;
    if (updates.desc !== undefined) serverPayload.description = updates.desc;
    if ((updates as any).description !== undefined) serverPayload.description = (updates as any).description;
    if (updates.progress !== undefined) serverPayload.progressPercent = updates.progress;
    if ((updates as any).progressPercent !== undefined) serverPayload.progressPercent = (updates as any).progressPercent;
    if (updates.team !== undefined) serverPayload.teamMemberIds = updates.team;
    if ((updates as any).teamMemberIds !== undefined) serverPayload.teamMemberIds = (updates as any).teamMemberIds;
    if (updates.status !== undefined) serverPayload.health = updates.status;
    if ((updates as any).health !== undefined) serverPayload.health = (updates as any).health;
    if (updates.deadline !== undefined) serverPayload.deadline = updates.deadline;
    if (updates.color !== undefined) serverPayload.color = updates.color;
    if (updates.icon !== undefined) serverPayload.icon = updates.icon;
    if (updates.milestones !== undefined) {
      serverPayload.milestones = updates.milestones.map((m: any) => ({
        id: m.id,
        title: m.title || m.name || 'Milestone',
        dueDate: m.dueDate || m.date || '',
        completed: Boolean(m.completed),
      }));
    }

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/projects/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(serverPayload),
    })
      .then((res) => {
        if (!res.ok) {
          setProjects(prevProjects);
          showToast('Failed to update project on server');
        } else {
          showToast('Project updated');
        }
      })
      .catch((err) => {
        console.warn('Project update persist notice:', err);
        setProjects(prevProjects);
        showToast('Network error updating project');
      });
  };

  const deleteProject = (id: string) => {
    if (!requirePaidAccess()) return;
    const prevProjects = projects;
    setProjects((prev) => prev.filter((p) => p.id !== id));

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch(`/api/projects/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => {
        if (!res.ok) {
          setProjects(prevProjects);
          showToast('Failed to delete project on server');
        } else {
          showToast('Project deleted');
        }
      })
      .catch((err) => {
        console.warn('Project delete persist notice:', err);
        setProjects(prevProjects);
        showToast('Network error deleting project');
      });
  };

  // ---- Meeting Mutations ----
  const addMeeting = (m: Partial<Meeting> & { name: string; meetingUrl: string }) => {
    if (!requirePaidAccess()) return;
    const todayIso = new Date().toISOString().split('T')[0];
    const safeMeetingUrl = normalizeMeetingUrl(m.meetingUrl);
    const detectedPlatform = safeMeetingUrl ? detectMeetingPlatform(safeMeetingUrl) : null;
    const newM: Meeting = {
      id: 'm_' + Date.now(),
      name: m.name,
      title: m.name,
      platform: m.platform || detectedPlatform || meetingCalendarSettings.defaultPlatform,
      meetingUrl: safeMeetingUrl,
      date: m.date || todayIso,
      time: m.time || '14:00',
      duration: m.duration || meetingCalendarSettings.defaultDuration,
      participants: m.participants || [user.id],
      hostId: m.hostId || user.id,
      hostName: m.hostName || user.name,
      project: m.project || null,
      status: 'scheduled',
      agenda: m.agenda || '1. Overview of recent sprint tasks\n2. Open blockers discussion\n3. Action items assignment',
      notes: m.notes || '',
    };
    setMeetings((prev) => [newM, ...prev]);
    const act = `Scheduled meeting "${newM.name}" for ${newM.date} at ${newM.time}`;
    setActivity((prev) => [{ id: 'act_' + Date.now(), text: act, time: 'Just now', dot: '#ccff00' }, ...prev]);

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

    const postPromise = fetch('/api/meetings', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        id: newM.id,
        title: newM.name,
        name: newM.name,
        platform: newM.platform,
        meetingUrl: newM.meetingUrl,
        date: newM.date,
        time: newM.time,
        duration: newM.duration,
        participants: newM.participants,
        hostId: newM.hostId,
        hostName: newM.hostName,
        project: newM.project,
        workspaceId: wsId,
        agenda: newM.agenda,
        notes: newM.notes,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          setMeetings((prev) => prev.filter((item) => item.id !== newM.id));
          const errData = await res.json().catch(() => ({}));
          if (!deletedMeetingIdsRef.current.has(newM.id)) {
            showToast(errData?.error || 'Failed to schedule meeting on server');
          }
          return;
        }
        const data = await res.json().catch(() => null);
        const serverMtg = data?.data?.meeting || data?.meeting;
        const resolvedId = serverMtg?.id || newM.id;

        if (deletedMeetingIdsRef.current.has(newM.id)) {
          deletedMeetingIdsRef.current.set(resolvedId, Date.now());
          await fetch(`/api/meetings?id=${encodeURIComponent(resolvedId)}`, {
            method: 'DELETE',
            credentials: 'include',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }).catch(() => {});
          setMeetings((prev) => prev.filter((item) => item.id !== newM.id && item.id !== resolvedId));
          return;
        }

        if (serverMtg) {
          setMeetings((prev) =>
            prev.map((item) =>
              item.id === newM.id
                ? {
                  ...item,
                  id: resolvedId,
                  meetingUrl: normalizeMeetingUrl(serverMtg.meetingUrl) || item.meetingUrl,
                  platform: serverMtg.platform || item.platform,
                }
                : item
            )
          );
        }
        showToast(`Meeting "${newM.name}" scheduled`);
      })
      .catch((err) => {
        console.warn('Meeting API persist notice:', err);
        setMeetings((prev) => prev.filter((item) => item.id !== newM.id));
        if (!deletedMeetingIdsRef.current.has(newM.id)) {
          showToast('Network error scheduling meeting');
        }
      })
      .finally(() => {
        pendingMeetingPostsRef.current.delete(newM.id);
      });

    pendingMeetingPostsRef.current.set(newM.id, postPromise);
  };

  const updateMeeting = async (id: string, updates: Partial<Meeting>): Promise<boolean> => {
    if (!requirePaidAccess()) return false;
    const safeUpdates = { ...updates };
    if (safeUpdates.meetingUrl !== undefined) {
      safeUpdates.meetingUrl = normalizeMeetingUrl(safeUpdates.meetingUrl);
    }

    const prevSnapshot = meetingsRef.current.find((m) => m.id === id);
    pendingMeetingUpdatesRef.current.set(id, { updates: safeUpdates, ts: Date.now() });
    setMeetings((prev) => prev.map((m) => (m.id === id ? { ...m, ...safeUpdates } : m)));

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    try {
      const pendingPost = pendingMeetingPostsRef.current.get(id);
      if (pendingPost) await pendingPost;

      const res = await fetch('/api/meetings', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id, ...safeUpdates }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        pendingMeetingUpdatesRef.current.delete(id);
        if (prevSnapshot) {
          setMeetings((prev) => prev.map((m) => (m.id === id ? prevSnapshot : m)));
        }
        showToast(data?.error || 'Could not update meeting. Changes reverted.');
        return false;
      }

      const serverMtg = data?.data?.meeting || data?.meeting;
      if (serverMtg) {
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === id
              ? {
                ...m,
                ...safeUpdates,
                meetingUrl: normalizeMeetingUrl(serverMtg.meetingUrl) || m.meetingUrl,
                platform: serverMtg.platform || m.platform,
                status: serverMtg.status || m.status,
              }
              : m
          )
        );
      }
      pendingMeetingUpdatesRef.current.delete(id);
      showToast(safeUpdates.status === 'completed' ? 'Meeting marked as completed' : 'Meeting updated');
      return true;
    } catch {
      pendingMeetingUpdatesRef.current.delete(id);
      if (prevSnapshot) {
        setMeetings((prev) => prev.map((m) => (m.id === id ? prevSnapshot : m)));
      }
      showToast('Network error updating meeting. Changes reverted.');
      return false;
    }
  };

  const deleteMeeting = async (id: string): Promise<boolean> => {
    if (!requirePaidAccess()) return false;
    const prevList = meetingsRef.current;
    const prevIdx = prevList.findIndex((m) => m.id === id);
    const prevMeeting = prevIdx >= 0 ? prevList[prevIdx] : undefined;

    deletedMeetingIdsRef.current.set(id, Date.now());
    setMeetings((prev) => prev.filter((m) => m.id !== id));

    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    try {
      const pendingPost = pendingMeetingPostsRef.current.get(id);
      if (pendingPost) {
        await pendingPost;
        showToast('Meeting removed');
        return true;
      }

      const res = await fetch(`/api/meetings?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => null);

      if (res.status !== 404 && (!res.ok || data?.success === false)) {
        deletedMeetingIdsRef.current.delete(id);
        if (prevMeeting) {
          setMeetings((prev) => {
            if (prev.some((m) => m.id === id)) return prev;
            const next = [...prev];
            next.splice(Math.min(prevIdx, next.length), 0, prevMeeting);
            return next;
          });
        }
        showToast(data?.error || 'Could not delete meeting. Please try again.');
        return false;
      }

      deletedMeetingIdsRef.current.set(id, Date.now());
      showToast('Meeting removed');
      return true;
    } catch {
      deletedMeetingIdsRef.current.delete(id);
      if (prevMeeting) {
        setMeetings((prev) => {
          if (prev.some((m) => m.id === id)) return prev;
          const next = [...prev];
          next.splice(Math.min(prevIdx, next.length), 0, prevMeeting);
          return next;
        });
      }
      showToast('Network error deleting meeting. Restored item.');
      return false;
    }
  };

  // ---- Employee & Team Mutations ----
  const addEmployee = (empData: Partial<Employee> & { name: string; role: string; department?: string }) => {
    if (!requirePaidAccess()) return;
    if (employees.length >= planLimits.maxMembers) {
      showToast(`Workspace team member limit reached (max ${planLimits.maxMembers} members on ${planLimits.name}). Upgrade to Pro for up to 10 members.`);
      return;
    }

    const initials = empData.name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2) || 'CU';

    const assignedTier = 'standard';

    const cleanEmpEmail = empData.email ? empData.email.trim().toLowerCase() : `${empData.name.toLowerCase().replace(/\s+/g, '.')}@cursis.io`;
    const isEmpFounder = isFounderEmail(cleanEmpEmail);
    let sanitizedRole = empData.role || 'Team Member';
    let sanitizedWorkspaceRole = empData.workspaceRole || teamSettings.defaultRole;

    if (!isEmpFounder) {
      if (/founder|ceo/i.test(sanitizedRole)) {
        sanitizedRole = 'Team Member';
      }
      if (sanitizedWorkspaceRole === 'owner') {
        sanitizedWorkspaceRole = 'member';
      }
    } else {
      sanitizedRole = 'Founder & CEO';
      sanitizedWorkspaceRole = 'owner';
    }

    const newEmp: Employee = {
      id: 'u_' + Date.now(),
      name: empData.name,
      initials,
      role: sanitizedRole,
      teamIds: empData.teamIds || ['team_core'],
      workspaceRole: sanitizedWorkspaceRole,
      status: empData.status || 'online',
      color: empData.color || '#FF5500',
      tasks: 0,
      projects: 0,
      email: cleanEmpEmail,
      skills: isEmpFounder ? ['Founder & CEO', 'Strategy', 'Architecture'] : (empData.skills && empData.skills.length > 0 ? empData.skills : ['General']),
      joinedAt: new Date().toISOString().split('T')[0],
      invitedBy: user.id,
      planTier: assignedTier,
    };

    setEmployees((prev) => [...prev, newEmp]);
    addAuditEntry(user.name, 'team.member.added', newEmp.name, `Added ${newEmp.name} as ${newEmp.role}`);

    // Asynchronously persist to MongoDB
    try {
      fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          name: newEmp.name,
          displayName: newEmp.name,
          email: newEmp.email,
          role: newEmp.workspaceRole,
          title: newEmp.role,
          skills: newEmp.skills,
          presence: newEmp.status,
          planTier: newEmp.planTier,
        }),
      })
        .then(() => {
          syncTeamAndNotifications(activeWorkspaceId);
        })
        .catch(() => { });
    } catch { }

    showToast(`Added ${newEmp.name} to team `);
  };

  const updateEmployee = (id: string, updates: Partial<Employee>) => {
    if (!requirePaidAccess()) return;
    const existing = employees.find((e) => e.id === id);
    const targetEmail = updates.email || existing?.email;
    const isTargetFounder = isFounderEmail(targetEmail);

    const sanitizedUpdates = { ...updates };
    if (!isTargetFounder) {
      if (sanitizedUpdates.role && /founder|ceo/i.test(sanitizedUpdates.role)) {
        sanitizedUpdates.role = 'User';
      }
      if (sanitizedUpdates.workspaceRole === 'owner') {
        sanitizedUpdates.workspaceRole = 'member';
      }
    }

    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, ...sanitizedUpdates } : e)));
    const emp = employees.find((e) => e.id === id);
    addAuditEntry(user.name, 'team.member.updated', emp?.name || id, `Updated profile / role details`);

    try {
      fetch('/api/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: id, workspaceId: activeWorkspaceId, updates: {
            ...sanitizedUpdates,
            role: sanitizedUpdates.workspaceRole,
          }
        }),
      }).catch(() => { });
    } catch { }

    showToast('Team member updated ');
  };

  const removeEmployee = async (id: string) => {
    if (!requirePaidAccess()) return;
    const emp = employees.find((e) => e.id === id);
    const empEmail = (emp?.email || '').trim().toLowerCase();

    try {
      const queryParams = new URLSearchParams({
        userId: id,
        workspaceId: activeWorkspaceId,
      });
      if (empEmail) {
        queryParams.set('email', empEmail);
      }

      const res = await fetch(`/api/team?${queryParams.toString()}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        showToast(data.error || 'Failed to remove team member');
        return;
      }

      // Success! Now remove from local state
      removedMemberIdsRef.current.add(id);
      if (empEmail) {
        removedMemberIdsRef.current.add(empEmail);
      }
      if (typeof window !== 'undefined') {
        try {
          const key = `cursis_removed_members_${activeWorkspaceId}`;
          const stored = JSON.parse(localStorage.getItem(key) || '[]');
          if (!stored.includes(id)) stored.push(id);
          if (empEmail && !stored.includes(empEmail)) stored.push(empEmail);
          localStorage.setItem(key, JSON.stringify(stored));
        } catch { }
      }

      setEmployees((prev) =>
        prev.filter((e) => e.id !== id && (!empEmail || (e.email || '').trim().toLowerCase() !== empEmail))
      );
      if (profilePanelEmployeeId === id) {
        setProfilePanelEmployeeId(null);
      }
      addAuditEntry(user.name, 'team.member.removed', emp?.name || id, `Removed member from workspace`);
      showToast(`Removed ${emp?.name || 'member'} from workspace`);

      // Re-sync authoritative list from server
      await syncTeamAndNotifications(activeWorkspaceId);
    } catch (err) {
      console.warn('Notice: Error removing member:', err);
      showToast('Error: Network error while removing member.');
    }
  };

  const seedEnterpriseDirectory = () => {
    showToast('Enterprise directory is active. Team members are managed via invitations.');
  };

  const resetEnterpriseDirectory = () => {
    setEmployees((prev) => {
      const genuine = prev.filter((e) => !e.id.startsWith('u_std_') && !e.id.startsWith('u_pro_') && !e.id.startsWith('emp_'));
      return genuine.length > 0
        ? genuine
        : (user.email
          ? [
            {
              id: user.id || 'u_owner',
              name: user.name || 'Founder',
              initials: user.initials || 'FC',
              role: user.role || 'Founder & CEO',
              department: 'Leadership',
              departmentId: 'dept_leadership',
              teamIds: ['team_core'],
              workspaceRole: user.workspaceRole || 'member',
              status: 'online',
              color: '#FF5500',
              tasks: 0,
              projects: 0,
              email: user.email,
              skills: ['Leadership', 'Strategy'],
              joinedAt: new Date().toISOString().split('T')[0],
              planTier: 'standard',
            },
          ]
          : []);
    });
    showToast('Enterprise directory cleaned: zero mock records');
  };

  const redeemCode = async (rawCode: string): Promise<{ success: boolean; message: string; perks?: string[] }> => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      return { success: false, message: 'Please enter a valid redeem code.' };
    }

    if (redeemedCodes.includes(code)) {
      return { success: false, message: `Code "${code}" has already been redeemed and can only be used once.` };
    }

    let perks: string[] = [];
    let isSpecialFeatureUnlock = false;

    try {
      const res = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, userId: user.id, email: user.email, workspaceId: activeWorkspaceId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.alreadyRedeemed) {
          setRedeemedCodes((prev) => Array.from(new Set([...prev, code])));
          try {
            const cur = JSON.parse(localStorage.getItem('cursis_redeemed_codes') || '[]');
            localStorage.setItem('cursis_redeemed_codes', JSON.stringify(Array.from(new Set([...cur, code]))));
          } catch { }
        }
        return {
          success: false,
          message: data.message || `Code "${code}" could not be redeemed.`,
        };
      }
      perks = Array.isArray(data.perks) ? data.perks : [];
    } catch (err) {
      console.warn('Backend redeem check error:', err);
      return {
        success: false,
        message: 'Could not connect to the server to verify this voucher. Please check your network and try again.',
      };
    }

    if (perks.length === 0) {
      if (code === 'CURSIS-PRO-2026') {
        perks = [
          'Executive Autonomous Copilot Unlocked',
          'Real-Time Bottleneck Detection',
          'Unlimited Multi-Agent Execution',
        ];
      } else if (code === 'ENTERPRISE-SCALE-4') {
        perks = [
          'Enterprise Feature Pack Granted',
          'Ordis Autonomous Copilot & Ambient Scanner Active',
          'Full 2,000-User Enterprise Scale Support',
          'Instant Enterprise Telemetry Synthesis',
        ];
      } else if (code === 'ORDIS-VIP-ACCESS') {
        perks = [
          'Executive VIP Access Activated',
          'Ordis Autonomous Agents Active (Bottleneck Scanner & Copilot)',
          'SOC-2 Audit Telemetry Access',
        ];
      } else if (code === 'FEATURE-STUDIO-PRO') {
        perks = [
          'Dynamic Feature Builder Studio Unlocked',
          'Executive KPI Telemetry Synthesized',
          'AI Code Review & Deployment Gatekeeper Active',
        ];
      } else if (code === 'SPECIAL-FOUNDER') {
        perks = [
          'Sovereign Founder Tier Activated',
          'VIP Founder Badge Unlocked',
          'Unlimited Ambient Copilot Cycles',
          'Zero Rate-Limit Autonomy',
        ];
      }
    }

    if (code === 'FEATURE-STUDIO-PRO' || code === 'CURSIS-PRO-2026' || code === 'ENTERPRISE-SCALE-4') {
      isSpecialFeatureUnlock = true;
    }

    setUser((prev) => ({ ...prev, planTier: 'standard' }));
    setWorkspaces((prev) =>
      prev.map((w) => (w.id === activeWorkspaceId ? { ...w, tier: 'paid' } : w))
    );

    if (isSpecialFeatureUnlock || code === 'CURSIS-PRO-2026' || code === 'ENTERPRISE-SCALE-4') {
      const specialTelemetryFeature: DynamicFeature = {
        id: 'feat_exec_telemetry_' + Date.now(),
        name: 'Executive KPI Telemetry Studio',
        category: 'Analytics & Strategy',
        description: 'Autonomous ambient scanner that computes company-wide sprint velocity, cost optimization, and bottleneck risks.',
        icon: '',
        fields: [
          { name: 'targetQuarter', type: 'text', placeholder: 'Q3 / Q4 2026' },
          { name: 'riskThreshold', type: 'select', placeholder: 'High Risk (>3 Blockers)' },
        ],
        actions: [
          { label: 'Run Ambient Diagnostics', actionKey: 'run_diagnostics', style: 'primary' },
          { label: 'Export Board Deck', actionKey: 'export_deck', style: 'secondary' },
        ],
        status: 'active',
        createdAt: new Date().toISOString().split('T')[0],
        builtBy: 'ordis_pro',
      };

      const specialCodeReviewFeature: DynamicFeature = {
        id: 'feat_code_guard_' + Date.now(),
        name: 'Autonomous Code Review & QA Pipeline',
        category: 'Engineering & DevOps',
        description: 'Auto-scans PRs and task commits for regression vulnerabilities, performance regressions, and architectural invariants.',
        icon: '',
        fields: [
          { name: 'repositoryBranch', type: 'text', placeholder: 'main / production' },
          { name: 'coverageGoal', type: 'text', placeholder: '90%' },
        ],
        actions: [
          { label: 'Trigger Full Codebase Audit', actionKey: 'audit_codebase', style: 'primary' },
          { label: 'Sync CI/CD Webhook', actionKey: 'sync_webhook', style: 'accent' },
        ],
        status: 'active',
        createdAt: new Date().toISOString().split('T')[0],
        builtBy: 'ordis_pro',
      };

      setDynamicFeatures((prev) => {
        const hasTelemetry = prev.some((f) => f.name.includes('Executive KPI'));
        const additions = [];
        if (!hasTelemetry) additions.push(specialTelemetryFeature);
        additions.push(specialCodeReviewFeature);
        return [...additions, ...prev];
      });
    }

    const nextRedeemed = [...redeemedCodes, code];
    setRedeemedCodes(nextRedeemed);
    try {
      localStorage.setItem('cursis_redeemed_codes', JSON.stringify(nextRedeemed));
    } catch { }

    addAuditEntry(user.name, 'voucher.code.redeemed', code, `Claimed ${perks.length} enterprise features via voucher`);
    showToast(` Code "${code}" redeemed! Executive and Special Features unlocked.`);

    try {
      fetch('/api/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, updates: { planTier: 'standard' } }),
      }).catch(() => { });
    } catch { }

    return {
      success: true,
      message: `Code "${code}" successfully redeemed!`,
      perks,
    };
  };

  const sendInvitation = async (inv: { email: string; name?: string; roleTitle?: string; workspaceRole: string; team?: string | null; planTier?: 'standard'; note?: string }) => {
    if (!requirePaidAccess()) return;
    const pendingCount = invitations.filter((i) => i.status === 'pending').length;
    if (employees.length >= 4) {
      showToast('Workspace team member limit reached (max 4 members)');
      return;
    }
    if (employees.length + pendingCount >= 4) {
      showToast(`Cannot send invite: workspace is at capacity (${employees.length} members + ${pendingCount} pending invites = 4 max)`);
      return;
    }

    try {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inv.email,
          role: inv.workspaceRole || 'member',
          team: inv.team || null,
          note: inv.note,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to send invitation');
        return;
      }

      showToast(`Invitation sent to ${inv.email}`);
      addAuditEntry(user.name, 'team.invitation.sent', inv.email, `Dispatched invite to ${inv.email} (${inv.workspaceRole || 'member'})`);
      syncTeamAndNotifications(activeWorkspaceId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to send invitation');
    }
  };

  const revokeInvitation = async (id: string) => {
    if (!requirePaidAccess()) return;
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/invitations?invitationId=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to revoke invitation');
        return;
      }

      setInvitations((prev) => prev.filter((i) => i.id !== id));
      showToast('Invitation revoked');
      addAuditEntry(user.name, 'team.invitation.revoked', id, 'Revoked invitation');
      syncTeamAndNotifications(activeWorkspaceId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to revoke invitation');
    }
  };

  const acceptInvitation = async (invitationId: string) => {
    if (!requirePaidAccess()) return;
    try {
      const res = await fetch(`/api/invitations/${invitationId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to accept invitation');
        return;
      }

      showToast(data.message || 'Invitation accepted! You have joined the workspace.');
      addAuditEntry(user.name, 'team.invitation.accepted', invitationId, 'Accepted workspace invitation');

      if (data.workspaceId) {
        setActiveWorkspaceId(data.workspaceId);
      }

      // Refresh workspaces to immediately list the new workspace
      await fetchWorkspaces();

      const finalWsId = data.workspaceId || activeWorkspaceId;
      if (finalWsId && finalWsId !== 'ws_default' && finalWsId !== 'ws_public') {
        setActiveWorkspaceId(finalWsId);
        await syncTeamAndNotifications(finalWsId);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to accept invitation');
    }
  };

  const declineInvitation = async (invitationId: string) => {
    if (!requirePaidAccess()) return;
    try {
      const res = await fetch(`/api/invitations/${invitationId}/decline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'Failed to decline invitation');
        return;
      }

      showToast(data.message || 'Invitation declined');
      addAuditEntry(user.name, 'team.invitation.declined', invitationId, 'Declined workspace invitation');
      await syncTeamAndNotifications(activeWorkspaceId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to decline invitation');
    }
  };

  const markNotificationsRead = async () => {
    if (!requirePaidAccess()) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
    } catch { }
    showToast('All notifications marked as read ');
  };

  // ---- Ordis Natural Language Commander & Conversational AI Chatbot ----
  const sendOrdisMessage = async (text: string) => {
    if (!hasPaidAccessRef.current) {
      setPricingModalOpen(true);
      return;
    }
    if (!text.trim()) return;
    if (!planLimits.hasOrdisAi) {
      setPricingModalOpen(true);
      return;
    }
    if (ordisQuota.limitReached) {
      showToast(`Starter limit reached (${ordisQuota.limit}/${ordisQuota.limit} prompts used). Buy the Pro Plan for unlimited usage.`);
      return;
    }
    const chatSession = beginOrdisChat();
    if (!chatSession) return;
    const setChatHistory = chatSession.setMessages;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = { role: 'user', text, time: nowStr };
    const typingMsg: ChatMessage = { role: 'ai', text: null, typing: true };
    setChatHistory((prev) => [...prev, userMsg, typingMsg]);

    const ordisState: OrdisContextState = {
      plan: 'paid',
      user,
      workspace: { name: activeWorkspace.name, plan: user.activePlan?.planName || planLimits.name },
      activeWorkspace,
      employees,
      projects,
      tasks,
      meetings,
      notifications,
      activity,
      automations,
      documents,
      crm,
      integrations,
      webhooks,
      apiKeys,
      workspaceSettings,
      teamSettings,
      notificationSettings,
      meetingCalendarSettings,
      ordisSettings,
    };

    const applyResult = async (result: any, source: 'groq' | 'local_fallback') => {

      setAiEngineStatus(source);

      // In-app navigation if requested
      if (result.navigateToPage) {
        setCurrentPage(result.navigateToPage);
      }

      // Reload authoritative records after all actions, including partial successes.
      if (result.refreshWorkspace) {
        await syncTeamAndNotifications(activeWorkspaceId);
        const token = localStorage.getItem('cursis_token');
        const read = async (resource: string) => {
          const response = await fetch(`/api/${resource}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`, {
            credentials: 'include', headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (!response.ok) throw new Error(`Could not refresh ${resource}`);
          const json = await response.json();
          return json.data || json;
        };
        const refreshed = await Promise.allSettled([read('projects'), read('documents'), read('automations'), read('crm/deals')]);
        const projectData = refreshed[0].status === 'fulfilled' ? refreshed[0].value : null;
        if (Array.isArray(projectData?.projects)) setProjects(projectData.projects.map((p: any) => ({
          id: p.id, name: p.name, icon: 'folder', color: '#FF5500', desc: p.description || '',
          progress: p.progressPercent || 0, status: p.status || 'Planning', deadline: p.deadline || '',
          team: p.teamMemberIds || [], tasks: p.taskCount || 0, completed: p.completedTaskCount || 0,
        })));
        const documentData = refreshed[1].status === 'fulfilled' ? refreshed[1].value : null;
        if (Array.isArray(documentData?.documents)) setDocuments(documentData.documents.map((d: any) => ({
          ...d, name: d.title || d.name, type: 'generated', size: d.fileSize || '', updated: d.updatedAt || d.createdAt,
          author: d.authorName || '', project: d.projectId || '', tags: d.tags || [], version: d.version || 1,
          versions: d.versions || [], aiSummary: d.summary || '', keyClauses: [], sharedWith: [], esignStatus: null,
        })));
        const automationData = refreshed[2].status === 'fulfilled' ? refreshed[2].value : null;
        if (Array.isArray(automationData?.automations)) setAutomations(automationData.automations.map((a: any) => ({
          ...a, active: a.isActive ?? a.enabled ?? a.active ?? true, when: typeof a.trigger === 'string' ? a.trigger : JSON.stringify(a.trigger),
          condition: a.conditions ? JSON.stringify(a.conditions) : null, then: JSON.stringify(a.actions || []), icon: 'zap', color: '#FF5500',
        })));
        const dealData = refreshed[3].status === 'fulfilled' ? refreshed[3].value : null;
        if (Array.isArray(dealData?.deals)) setCrm(prev => ({
          ...prev, deals: dealData.deals.map((d: any) => ({
            ...d, client: d.company || d.client || '', value: String(d.value ?? 0), owner: d.ownerId || '',
            lastActivity: d.updatedAt || d.createdAt || '', notes: d.notes || '', contactEmail: d.contactEmail || '', probability: d.probability || 0,
          }))
        }));
        if (refreshed.some(item => item.status === 'rejected')) showToast('Action completed; some panels could not refresh. Reopen the page to reload.');
      }

      // Apply any state mutations returned by Ordis
      if (result.stateMutations) {
        const m = result.stateMutations;
        if (m.createdTask) {
          setTasks((prev) => [m.createdTask!, ...prev]);
          setTimeout(() => syncTeamAndNotifications(), 1000);
        }
        if (m.updatedTasks) {
          setTasks(m.updatedTasks);
          setTimeout(() => syncTeamAndNotifications(), 1000);
        }
        if (m.createdProject) {
          addProject(m.createdProject);
        }
        if (m.updatedProjects) {
          setProjects(m.updatedProjects);
        }
        if (m.createdMeeting) {
          setMeetings((prev) => [m.createdMeeting!, ...prev]);
        }
        if (m.createdDocument) {
          const newDoc = m.createdDocument;
          setDocuments((prev) => [newDoc, ...prev]);
          const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
          const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
            ? activeWorkspaceId
            : (workspaces.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);
          fetch('/api/documents', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              workspaceId: wsId,
              title: newDoc.name,
              content: newDoc.aiSummary || '',
              category: newDoc.type || 'general',
              tags: newDoc.tags || ['AI-Draft'],
            }),
          }).catch((err) => console.warn('Document persist notice:', err));
        }
        if (m.createdAutomation) {
          setAutomations((prev) => [m.createdAutomation!, ...prev]);
        }
        if (m.updatedAutomations) {
          setAutomations(m.updatedAutomations);
        }
        if (m.createdDeal) {
          setCrm((prev) => ({
            ...prev,
            deals: [m.createdDeal!, ...prev.deals],
          }));
        }
        if (m.createdContact) {
          setCrm((prev) => ({
            ...prev,
            contacts: [m.createdContact!, ...prev.contacts],
          }));
        }
        if (m.createdInvitation) {
          setInvitations((prev) => [m.createdInvitation!, ...prev]);
        }
        if (m.createdEmployee) {
          setEmployees((prev) => [...prev, m.createdEmployee!]);
        }
        if (m.updatedEmployees) {
          setEmployees(m.updatedEmployees);
        }
        if (m.createdDynamicFeature) {
          setDynamicFeatures((prev) => [m.createdDynamicFeature!, ...prev]);
        }
        if (m.createdApiKey) {
          setApiKeys((prev) => [m.createdApiKey!, ...prev]);
        }
        if (m.createdWebhook) {
          setWebhooks((prev) => [m.createdWebhook!, ...prev]);
        }
        if (m.updatedWorkspaceSettings) {
          updateWorkspaceSettings(m.updatedWorkspaceSettings);
        }
        if (m.updatedNotificationSettings) {
          updateNotificationSettings(m.updatedNotificationSettings);
        }
        if (m.updatedMeetingCalendarSettings) {
          updateMeetingCalendarSettings(m.updatedMeetingCalendarSettings);
        }
        if (m.updatedOrdisSettings) {
          updateOrdisSettings(m.updatedOrdisSettings);
        }
        if (m.updatedTeamSettings) {
          updateTeamSettings(m.updatedTeamSettings);
        }
      }

      if (result.toastMessage) {
        showToast(result.toastMessage);
      }

      if (result.auditEntry) {
        addAuditEntry(
          result.auditEntry.actor,
          result.auditEntry.action,
          result.auditEntry.target,
          result.auditEntry.details
        );
      }

      // Add AI response to chat history
      const aiTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatHistory((prev) => [
        ...prev.filter((m) => !m.typing),
        {
          role: 'ai',
          text: result.responseText,
          time: aiTimeStr,
          actionCard: result.actionCard,
          suggestedFollowUps: result.suggestedFollowUps,
        },
      ]);
    };

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
      const response = await fetch('/api/ordis/chat', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          history: chatSession.history.slice(-40).map((m) => ({ role: m.role, text: m.text })),
          state: ordisState,
          apiKey: groqApiKey,
          model: ordisModel,
        }),
      });

      if (response.ok) {
        const payload = await response.json();
        if (payload.ordisUsage && typeof payload.ordisUsage.used === 'number' && payload.ordisUsage.limit !== null) {
          const wsKey = activeWorkspace?.id || activeWorkspaceId;
          if (wsKey) {
            setOrdisUsageByWs((prev) => ({
              ...prev,
              [wsKey]: {
                period: payload.ordisUsage.period || new Date().toISOString().slice(0, 7),
                used: payload.ordisUsage.used,
              },
            }));
          }
        }
        if (payload.success && payload.data) {
          await applyResult(payload.data, payload.source === 'groq' ? 'groq' : 'local_fallback');
          return;
        }
      }

      // If API route returned a non-ok response, show the error
      const errPayload = await response.json().catch(() => null);
      if (response.status === 403 && errPayload?.code === 'ORDIS_PROMPT_LIMIT_REACHED') {
        const wsKey = activeWorkspace?.id || activeWorkspaceId;
        if (wsKey) {
          setOrdisUsageByWs((prev) => ({
            ...prev,
            [wsKey]: {
              period: errPayload.period || new Date().toISOString().slice(0, 7),
              used: typeof errPayload.used === 'number' ? errPayload.used : (planLimits.ordisPromptLimit ?? 5),
            },
          }));
        }
        setChatHistory((prev) => prev.filter((m) => !m.typing && m !== userMsg));
        showToast(errPayload.error || 'Starter prompt limit reached. Buy the Pro Plan for unlimited usage.');
        return;
      }
      const errText = errPayload?.error || `Server returned ${response.status}`;
      setChatHistory((prev) => prev.filter((m) => !m.typing));
      const errTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'ai',
          text: `**Notice**\n\n${errText}\n\nPlease try again or check your workspace connection.`,
          time: errTimeStr,
        },
      ]);
      setAiEngineStatus('local_fallback');
    } catch (err: any) {
      const errMsg = err?.message || 'Network error';
      console.error('Ordis chat fetch failed:', errMsg);
      setChatHistory((prev) => prev.filter((m) => !m.typing));
      const errTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'ai',
          text: `**Connection Notice**\n\nCould not reach the Ordis API: ${errMsg}\n\nMake sure the dev server is running.`,
          time: errTimeStr,
        },
      ]);
      setAiEngineStatus('local_fallback');
    }
  };

  // Lookups
  const getEmployee = (id: string) => employees.find((e) => e.id === id);
  const getProject = (id: string) => projects.find((p) => p.id === id);
  const getTasksForProject = (projectId: string) => tasks.filter((t) => t.project === projectId);
  const getTasksForEmployee = (employeeId: string) => tasks.filter((t) => t.assignee === employeeId);
  const getTasksByStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status);
  const getUpcomingMeetings = () => meetings.filter((m) => m.status !== 'completed');
  const getCompletedMeetings = () => meetings.filter((m) => m.status === 'completed');

  const updateOrgSettings = (updates: Partial<OrgSettings>) => {
    if (!requirePaidAccess()) return;
    setOrgSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(`cursis_org_settings_${activeWorkspaceId}`, JSON.stringify(next));
      } catch { }
      return next;
    });
    addAuditEntry(user.name, 'security.settings.updated', 'Security Policies', 'Updated workspace security policies and organization settings');
    showToast('Security & compliance settings saved');

    const effectiveWsId = (activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public')
      ? activeWorkspaceId
      : (workspaces?.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id || 'ws_' + user.id);

    try {
      fetch('/api/workspaces', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: effectiveWsId,
          securityPolicies: updates.securityPolicies,
          settings: { securityPolicies: updates.securityPolicies },
        }),
      }).catch((e) => console.warn('Workspace security policies update notice:', e));
    } catch { }
  };

  const toggleAgent = (id: string) => {
    if (!requirePaidAccess()) return;
    setAgents((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
    showToast('Ordis agent state toggled');
  };

  // ---- Integrations Mutations ----
  const toggleIntegration = (id: string) => {
    if (!requirePaidAccess()) return;
    setIntegrations((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
            ...item,
            status: item.status === 'connected' ? 'disconnected' : 'connected',
            connectedAt: item.status === 'connected' ? null : new Date().toISOString().split('T')[0],
          }
          : item
      )
    );
  };

  // Helper for cryptographically secure webhook secret generation (>= 32 chars)
  const generateSecureWebhookSecret = (): string => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      return 'whsec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      return 'whsec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return 'whsec_' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  };

  const addWebhook = (whData: Omit<WebhookItem, 'id' | 'lastTriggered'>) => {
    if (!requirePaidAccess()) return;
    const actorName = user?.name || user?.email || 'System';
    const newWh: WebhookItem = {
      id: 'wh_' + Date.now(),
      name: whData.name,
      url: whData.url,
      events: whData.events,
      status: whData.status || 'active',
      secret: whData.secret && whData.secret.length >= 32 ? whData.secret : generateSecureWebhookSecret(),
      lastTriggered: 'Just now',
    };
    setWebhooks((prev) => [newWh, ...prev]);
    addAuditEntry(actorName, 'webhook.created', newWh.name, `Created webhook for ${newWh.url}`);
    showToast(`Webhook "${newWh.name}" created `);
  };

  const addApiKey = (name: string, scopes: string[]) => {
    if (!requirePaidAccess()) return;
    const actorName = user?.name || user?.email || 'System';
    const keyBytes = new Uint8Array(24);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(keyBytes);
    } else {
      for (let i = 0; i < 24; i++) keyBytes[i] = Math.floor(Math.random() * 256);
    }
    const randomSuffix = Array.from(keyBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const key = `crs_live_${randomSuffix}`;
    const prefix = key.substring(0, 13);
    const newKey: ApiKeyItem = {
      id: 'key_' + Date.now(),
      name,
      key,
      prefix,
      created: new Date().toISOString().split('T')[0],
      lastUsed: 'Never',
      status: 'active',
      scopes,
      permissions: scopes,
      createdBy: actorName,
    };
    setApiKeys((prev) => [newKey, ...prev]);
    addAuditEntry(actorName, 'apikey.created', name, `Generated API key with ${scopes.length} scopes`);
    showToast(`API Key "${name}" generated `);
  };

  const revokeApiKey = (id: string) => {
    if (!requirePaidAccess()) return;
    setApiKeys((prev) =>
      prev.map((k) => (k.id === id ? { ...k, status: 'revoked' as const } : k))
    );
    showToast('API Key revoked');
  };

  // ---- Document Mutations ----
  const addDocument = (docData: Partial<DocumentItem> & { name: string; type: DocumentItem['type'] }) => {
    if (!requirePaidAccess()) return;
    const newDoc: DocumentItem = {
      id: 'doc_' + Date.now(),
      name: docData.name,
      type: docData.type,
      size: docData.size || '1.2 MB',
      updated: new Date().toISOString().split('T')[0],
      author: user.name,
      project: docData.project || (projects[0]?.id || 'p1'),
      tags: docData.tags || ['Generated', 'AI'],
      version: 1,
      versions: [{ v: 1, date: new Date().toISOString().split('T')[0], author: user.name }],
      aiSummary: docData.aiSummary || 'Document automatically drafted by Cursis Document Engine.',
      keyClauses: docData.keyClauses || [],
      sharedWith: docData.sharedWith || [user.id],
      esignStatus: docData.esignStatus || null,
      fileUrl: docData.fileUrl,
      fileType: docData.fileType,
      fileSize: docData.fileSize,
      category: docData.category || 'General',
    };
    setDocuments((prev) => [newDoc, ...prev]);
    addAuditEntry(user.name, 'document.generated', newDoc.name, 'Generated document via paperwork engine');
    showToast(`Document "${newDoc.name}" added `);

    const effectiveWsId = (activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public')
      ? activeWorkspaceId
      : (workspaces?.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id || 'ws_' + user.id);

    fetch('/api/documents', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: effectiveWsId,
        title: newDoc.name,
        category: newDoc.category || newDoc.type,
        tags: newDoc.tags,
        projectId: newDoc.project,
        fileType: newDoc.fileType,
        fileSize: newDoc.fileSize || newDoc.size,
        fileUrl: newDoc.fileUrl,
        content: docData.content || '',
        summary: newDoc.aiSummary,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          setDocuments((prev) => prev.filter((d) => d.id !== newDoc.id));
          showToast('Failed to save document to server');
          return;
        }
        const data = await res.json().catch(() => null);
        const serverDoc = data?.data?.document || data?.document;
        if (serverDoc?.id && serverDoc.id !== newDoc.id) {
          setDocuments((prev) => prev.map((d) => (d.id === newDoc.id ? { ...d, id: serverDoc.id } : d)));
        }
      })
      .catch((e) => {
        console.warn('Document POST notice:', e);
        setDocuments((prev) => prev.filter((d) => d.id !== newDoc.id));
        showToast('Network error saving document');
      });
  };

  const updateDocument = (id: string, updates: Partial<DocumentItem>) => {
    if (!requirePaidAccess()) return;
    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.id !== id) return doc;
        const newVersion = updates.version !== undefined ? updates.version : (doc.version || 1) + 1;
        const updatedVersions = doc.versions ? [...doc.versions] : [{ v: doc.version || 1, date: doc.updated, author: doc.author }];
        if (updates.name && updates.name !== doc.name) {
          updatedVersions.push({
            v: newVersion,
            date: new Date().toISOString().split('T')[0],
            author: user.name,
          });
        }
        return {
          ...doc,
          ...updates,
          version: newVersion,
          versions: updatedVersions,
          updated: new Date().toISOString().split('T')[0],
        };
      })
    );
    const doc = documents.find((d) => d.id === id);
    addAuditEntry(user.name, 'document.updated', doc?.name || id, `Updated document metadata`);
    showToast('Document updated successfully');

    try {
      fetch('/api/documents', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          title: updates.name,
          summary: updates.aiSummary,
          ...updates,
        }),
      }).catch(() => { });
    } catch { }
  };

  const deleteDocument = (id: string) => {
    if (!requirePaidAccess()) return;
    const doc = documents.find((d) => d.id === id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    addAuditEntry(user.name, 'document.deleted', doc?.name || id, `Deleted document`);
    showToast('Document deleted');

    try {
      fetch(`/api/documents?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      }).catch(() => { });
    } catch { }
  };

  // ---- Automation Mutations ----
  const toggleAutomation = (id: string) => {
    if (!requirePaidAccess()) return;
    let nextState = false;
    setAutomations((prev) =>
      prev.map((a) => {
        if (a.id === id) {
          nextState = !a.active;
          return { ...a, active: nextState };
        }
        return a;
      })
    );
    fetch(`/api/automations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ active: nextState }),
    }).catch(() => { });
    showToast('Automation rule toggled');
  };

  const addAutomation = (autoData: Partial<AutomationRule> & { name: string; when: string; then: string }) => {
    if (!requirePaidAccess()) return;
    const newAuto: AutomationRule = {
      id: 'auto_' + Date.now(),
      name: autoData.name,
      active: autoData.active !== undefined ? autoData.active : true,
      when: autoData.when,
      condition: autoData.condition || null,
      then: autoData.then,
      icon: autoData.icon || '',
      color: autoData.color || '#FF5500',
      type: autoData.type || 'standard',
      executionCount: autoData.executionCount || 0,
      lastRun: autoData.lastRun || 'Never',
    };
    setAutomations((prev) => [newAuto, ...prev]);
    fetch('/api/automations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(newAuto),
    }).catch(() => { });
    showToast(`Automation "${newAuto.name}" created`);
  };

  const updateAutomation = (id: string, updates: Partial<AutomationRule>) => {
    if (!requirePaidAccess()) return;
    setAutomations((prev) => prev.map((a) => (a.id === id ? { ...a, ...updates } : a)));
    fetch(`/api/automations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(updates),
    }).catch(() => { });
  };

  const deleteAutomation = (id: string) => {
    if (!requirePaidAccess()) return;
    setAutomations((prev) => prev.filter((a) => a.id !== id));
    fetch(`/api/automations/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => { });
    showToast('Automation deleted');
  };

  const addDeal = (dealData: Omit<CrmDeal, 'id' | 'lastActivity'>) => {
    if (!requirePaidAccess()) return;
    const numericValue = typeof dealData.value === 'number'
      ? dealData.value
      : parseFloat(String(dealData.value || '').replace(/[^0-9.-]/g, '')) || 0;
    const newDeal: CrmDeal = {
      id: 'd_' + Date.now(),
      title: dealData.title,
      client: dealData.client,
      value: dealData.value,
      stage: dealData.stage,
      owner: dealData.owner,
      probability: dealData.probability,
      notes: dealData.notes,
      contactEmail: dealData.contactEmail,
      lastActivity: 'Just now',
    };
    setCrm((prev) => ({
      ...prev,
      deals: [newDeal, ...prev.deals],
    }));
    addAuditEntry(user.name, 'crm.deal.created', newDeal.title, `Added deal for ${newDeal.client} valued at ${newDeal.value}`);

    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces?.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

    fetch('/api/crm/deals', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: wsId,
        title: dealData.title,
        company: dealData.client,
        value: numericValue,
        currency: 'USD',
        stage: dealData.stage || 'lead',
        contactEmail: dealData.contactEmail,
        notes: dealData.notes,
      }),
    })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json().catch(() => null);
          const serverDeal = data?.data?.deal || data?.deal;
          if (serverDeal?.id) {
            setCrm((prev) => ({
              ...prev,
              deals: prev.deals.map((d) => (d.id === newDeal.id ? { ...d, id: serverDeal.id } : d)),
            }));
          }
          showToast(`Deal "${newDeal.title}" created`);
        } else {
          setCrm((prev) => ({
            ...prev,
            deals: prev.deals.filter((d) => d.id !== newDeal.id),
          }));
          showToast('Failed to save deal to server');
        }
      })
      .catch(() => {
        setCrm((prev) => ({
          ...prev,
          deals: prev.deals.filter((d) => d.id !== newDeal.id),
        }));
        showToast('Network error saving deal');
      });
  };

  const updateDealStage = (dealId: string, stage: string) => {
    if (!requirePaidAccess()) return;
    setCrm((prev) => ({
      ...prev,
      deals: prev.deals.map((d) => (d.id === dealId ? { ...d, stage, lastActivity: 'Just now' } : d)),
    }));
    showToast('Deal stage updated');

    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces?.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

    fetch('/api/crm/deals', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: wsId,
        id: dealId,
        stage,
      }),
    }).catch(() => { });
  };

  const addContact = (contactData: Omit<CrmContact, 'id' | 'lastContact'>) => {
    if (!requirePaidAccess()) return;
    const newContact: CrmContact = {
      id: 'c_' + Date.now(),
      name: contactData.name,
      company: contactData.company,
      email: contactData.email,
      phone: contactData.phone,
      role: contactData.role,
      status: contactData.status,
      dealId: contactData.dealId,
      notes: contactData.notes,
      lastContact: 'Just now',
    };
    setCrm((prev) => ({
      ...prev,
      contacts: [newContact, ...prev.contacts],
    }));

    const wsId = activeWorkspaceId && activeWorkspaceId !== 'ws_default' && activeWorkspaceId !== 'ws_public'
      ? activeWorkspaceId
      : (workspaces?.find((w) => w.id !== 'ws_default' && w.id !== 'ws_public')?.id || user.id);

    fetch('/api/crm/contacts', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: wsId,
        name: contactData.name,
        company: contactData.company,
        email: contactData.email,
        phone: contactData.phone,
        role: contactData.role,
        dealId: contactData.dealId,
        notes: contactData.notes,
      }),
    })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json().catch(() => null);
          const serverContact = data?.data?.contact || data?.contact;
          if (serverContact?.id) {
            setCrm((prev) => ({
              ...prev,
              contacts: prev.contacts.map((c) => (c.id === newContact.id ? { ...c, id: serverContact.id } : c)),
            }));
          }
          showToast(`Contact "${newContact.name}" added`);
        } else {
          setCrm((prev) => ({
            ...prev,
            contacts: prev.contacts.filter((c) => c.id !== newContact.id),
          }));
          showToast('Failed to save contact to server');
        }
      })
      .catch(() => {
        setCrm((prev) => ({
          ...prev,
          contacts: prev.contacts.filter((c) => c.id !== newContact.id),
        }));
        showToast('Network error saving contact');
      });
  };

  const submitAgencyRequest = (req: { company: string; email: string; solutionType: string; requirements: string; privacyConsent: boolean }) => {
    if (!requirePaidAccess()) return;
    addAuditEntry(user.name, 'agency.request.submitted', req.company, `Requested ${req.solutionType}`);
    const token = typeof window !== 'undefined' ? localStorage.getItem('cursis_token') : null;
    fetch('/api/agency/request-build', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        companyName: req.company,
        contactEmail: req.email,
        requestedService: req.solutionType,
        requirements: req.requirements,
        privacyConsent: req.privacyConsent,
        ageConfirmed: req.privacyConsent,
        noticeVersion: PRIVACY_VERSION,
      }),
    })
      .then((res) => {
        if (res.ok) {
          showToast(`Request submitted for ${req.company}. Our agency lead will contact you within 24 hours `);
        } else {
          showToast(`Failed to submit request for ${req.company}`);
        }
      })
      .catch(() => showToast(`Network error submitting agency request`));
  };

  return (
    <DashboardContext.Provider
      value={{
        currentPage,
        setCurrentPage,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        switchWorkspace,
        fetchWorkspaces,
        syncTeamAndNotifications,
        workspace: { name: activeWorkspace?.name || INITIAL_WORKSPACE_SUMMARY.name, plan: user.activePlan?.planName || '' },
        activeModal,
        openModal,
        closeModal,
        pricingModalOpen,
        openPricingModal,
        closePricingModal,
        hasPaidAccess,
        commandPaletteOpen,
        openCommandPalette,
        closeCommandPalette,
        notificationsOpen,
        toggleNotifications,
        closeNotifications,
        ordisFloatingOpen,
        setOrdisFloatingOpen,
        toggleOrdisFloating,
        voiceMode,
        toggleVoiceMode,
        profilePanelEmployeeId,
        openProfilePanel,
        closeProfilePanel,
        selectedMeetingNotes,
        openMeetingNotes,
        genericModal,
        openGenericModal,
        closeGenericModal,
        toasts,
        showToast,
        removeToast,
        user,
        memberLimit,
        planLimits,
        employees,
        teams,
        invitations,
        projects,
        tasks,
        meetings,
        notifications,
        activity,
        automations,
        toggleAutomation,
        addAutomation,
        updateAutomation,
        deleteAutomation,
        documents,
        addDocument,
        updateDocument,
        deleteDocument,
        workflows,
        crm,
        customCrm: crm,
        addDeal,
        updateDealStage,
        addContact,
        submitAgencyRequest,
        integrations,
        toggleIntegration,
        webhooks,
        addWebhook,
        apiKeys,
        addApiKey,
        revokeApiKey,
        chatHistory,
        chatConversations, activeChatId, chatHistoryReady, chatHistoryStatus,
        newOrdisChat, selectOrdisChat, renameOrdisChat, deleteOrdisChat,
        clearChatHistory,
        workspaceSettings,
        updateWorkspaceSettings,
        saveWorkspaceName,
        updateWorkspaceName,
        teamSettings,
        updateTeamSettings,
        notificationSettings,
        updateNotificationSettings,
        meetingCalendarSettings,
        updateMeetingCalendarSettings,
        ordisSettings,
        updateOrdisSettings,
        resetSettingsToDefault,
        sendTestNotification,
        orgSettings,
        roles,
        auditLogs,
        auditLog: auditLogs,
        agents,
        ordisAgents: agents,
        addAuditEntry,
        fetchAuditLogs,
        addTask,
        updateTask,
        deleteTask,
        assignTask,
        updateTaskStatus,
        toggleTaskComplete,
        addProject,
        updateProject,
        deleteProject,
        addMeeting,
        updateMeeting,
        deleteMeeting,
        addEmployee,
        updateEmployee,
        removeEmployee,
        sendInvitation,
        revokeInvitation,
        acceptInvitation,
        declineInvitation,
        sendOrdisMessage,
        ordisQuota,
        markNotificationsRead,
        groqApiKey,
        setGroqApiKey,
        ordisModel,
        setOrdisModel,
        aiEngineStatus,
        dynamicFeatures,
        setDynamicFeatures,
        seedEnterpriseDirectory,
        resetEnterpriseDirectory,
        redeemedCodes,
        redeemCode,
        getEmployee,
        getProject,
        getTasksForProject,
        getTasksForEmployee,
        getTasksByStatus,
        getUpcomingMeetings,
        getCompletedMeetings,
        updateOrgSettings,
        toggleAgent,
        updateUserPhoto,
        signOut: handleSignOut,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return context;
}

