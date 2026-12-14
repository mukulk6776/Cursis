'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import {
  Briefcase,
  User,
  Building2,
  Check,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  X,
  Sun,
  Moon,
  FolderKanban,
  CheckSquare,
  Users,
  ShieldCheck,
  Layers,
} from 'lucide-react';

type UsageIntent = 'work' | 'personal' | 'agency';
type ToneVariant = 'brand' | 'info' | 'purple';

interface UsageOption {
  id: UsageIntent;
  title: string;
  badge?: string;
  description: string;
  tone: ToneVariant;
  iconBg: string;
  iconColor: string;
  icon: React.ReactNode;
}

const USAGE_OPTIONS: UsageOption[] = [
  {
    id: 'work',
    title: 'For teams & company work',
    badge: 'Most Popular',
    description: 'Align sprints, meetings, goals, and shared execution in one hub',
    tone: 'brand',
    iconBg: 'var(--c-brand-bg)',
    iconColor: 'var(--c-brand)',
    icon: <Briefcase size={20} />,
  },
  {
    id: 'personal',
    title: 'For personal projects',
    description: 'Plan clearly, prioritize daily tasks, and track independent milestones',
    tone: 'info',
    iconBg: 'var(--c-info-bg)',
    iconColor: 'var(--c-info)',
    icon: <User size={20} />,
  },
  {
    id: 'agency',
    title: 'For agency & client work',
    description: 'Coordinate custom client deliverables, retainers, and managed automations',
    tone: 'purple',
    iconBg: 'var(--c-purple-bg)',
    iconColor: 'var(--c-purple)',
    icon: <Building2 size={20} />,
  },
];

const ACCENT_SWATCHES = [
  { id: '#FF5500', label: 'Cursis Orange' },
  { id: '#3B82F6', label: 'Cobalt Blue' },
  { id: '#10B981', label: 'Emerald Mint' },
  { id: '#8B5CF6', label: 'Ordis Violet' },
  { id: '#EC4899', label: 'Coral Rose' },
];

const STEP_META = [
  { num: 1 as const, label: 'Purpose' },
  { num: 2 as const, label: 'Workspace' },
  { num: 3 as const, label: 'Kickoff' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function WorkspaceSetupModal() {
  const {
    activeModal,
    closeModal,
    workspaceSettings,
    updateWorkspaceSettings,
    user,
    showToast,
    addProject,
    addTask,
    sendInvitation,
    hasPaidAccess,
  } = useDashboard();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [intent, setIntent] = useState<UsageIntent>('work');
  const [improveAi, setImproveAi] = useState(true);

  // Step 2 Fields
  const [userName, setUserName] = useState('');
  const [wsName, setWsName] = useState('');
  const [userRole, setUserRole] = useState('Founder / Team Lead');
  const [accentColor, setAccentColor] = useState('#FF5500');

  // Step 3 Fields
  const [projectName, setProjectName] = useState('Core Product Roadmap');
  const [initialTask, setInitialTask] = useState('Kickoff & Sprint Planning');
  const [inviteEmails, setInviteEmails] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeTheme: 'light' | 'dark' = workspaceSettings.theme === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    if (activeModal === 'workspace-setup-modal') {
      const defaultUser = user.name || 'Alex Morgan';
      setUserName(defaultUser);
      setWsName(
        workspaceSettings.name ||
          (user.name ? `${user.name.split(' ')[0]}'s Workspace` : 'My Workspace')
      );
      const existingAccent = (workspaceSettings.accentColor || '').trim();
      const isNeutralBlack =
        !existingAccent || ['#000', '#000000', '#18181b'].includes(existingAccent.toLowerCase());
      setAccentColor(isNeutralBlack ? '#FF5500' : existingAccent);
      setStep(1);
    }
  }, [activeModal, workspaceSettings.name, workspaceSettings.accentColor, user.name]);

  const handleSkip = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cursis_workspace_setup_completed', 'true');
        localStorage.removeItem('cursis_show_workspace_setup');
        sessionStorage.removeItem('cursis_show_workspace_setup');
        const url = new URL(window.location.href);
        url.searchParams.delete('setup');
        url.searchParams.delete('onboarding');
        window.history.replaceState({}, '', url.pathname);
      } catch {}
    }
    closeModal();
  }, [closeModal]);

  useEffect(() => {
    if (activeModal !== 'workspace-setup-modal') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, handleSkip]);

  if (activeModal !== 'workspace-setup-modal') return null;

  const handleThemeSwitch = (nextTheme: 'light' | 'dark') => {
    if (nextTheme === activeTheme) return;
    updateWorkspaceSettings({ theme: nextTheme });
  };

  const handleFinish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);

    const cleanWsName = wsName.trim() || `${userName.trim() || 'My'}'s Workspace`;
    const cleanProjectName = projectName.trim() || 'Core Product Roadmap';
    const cleanInitialTask = initialTask.trim();
    const chosenAccent = accentColor || '#FF5500';
    const tagline =
      intent === 'work'
        ? 'Empowering modern teams to build unified projects'
        : intent === 'agency'
          ? 'Bespoke client deliverables and agile operations'
          : 'Personal focus and task execution';

    // Always persist chosen appearance theme & client onboarding preferences
    updateWorkspaceSettings({ theme: activeTheme });

    if (hasPaidAccess) {
      updateWorkspaceSettings({
        name: cleanWsName,
        tagline,
        accentColor: chosenAccent,
        density: 'comfortable',
      });

      if (cleanProjectName) {
        const newProjId = 'proj_' + Date.now();
        addProject({
          id: newProjId,
          name: cleanProjectName,
          desc: `Primary operational project for ${cleanWsName}`,
          color: chosenAccent,
          icon: 'folder',
          status: 'In Progress',
          progress: 0,
          deadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
          team: [user.id || 'usr_current'],
          tasks: cleanInitialTask ? 1 : 0,
          completed: 0,
        });

        if (cleanInitialTask) {
          addTask({
            name: cleanInitialTask,
            project: newProjId,
            priority: 'high',
            status: 'todo',
            assignee: user.id || '',
            deadline: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          });
        }
      }

      if (inviteEmails.trim() && sendInvitation) {
        const rawList = inviteEmails
          .split(/[\n,]/)
          .map((em) => em.trim().toLowerCase())
          .filter((em) => em.includes('@'));

        const capped = rawList.slice(0, 3);
        for (const email of capped) {
          try {
            await sendInvitation({
              email,
              workspaceRole: 'member',
              team: null,
            });
          } catch {}
        }
      }
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cursis_custom_workspace_name', cleanWsName);
        localStorage.setItem('cursis_onboarding_intent', intent);
        localStorage.setItem('cursis_onboarding_accent', chosenAccent);
        localStorage.setItem('cursis_workspace_setup_completed', 'true');
        localStorage.removeItem('cursis_show_workspace_setup');
        sessionStorage.removeItem('cursis_show_workspace_setup');

        const url = new URL(window.location.href);
        url.searchParams.delete('setup');
        url.searchParams.delete('onboarding');
        window.history.replaceState({}, '', url.pathname);
      } catch {}
    }

    showToast(
      hasPaidAccess
        ? `Welcome to CURSIS! ${cleanWsName} is ready.`
        : `Welcome to CURSIS! ${cleanWsName} workspace preview is ready.`
    );
    setIsSubmitting(false);
    closeModal();
  };

  const previewName = wsName.trim() || 'My Workspace';
  const intentLabel =
    intent === 'work' ? 'Team Workspace' : intent === 'agency' ? 'Agency Suite' : 'Personal Hub';

  return (
    <div
      className="modal-overlay active cursis-onboarding-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSkip();
      }}
    >
      <div
        className="modal cursis-onboarding-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-step-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Atmospheric Header & Progress Stepper */}
        <div className="cursis-onboarding-hero-glow">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '18px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '10px',
                  background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}CC 100%)`,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: `0 4px 14px -2px ${accentColor}66`,
                  transition: 'background 0.2s ease, box-shadow 0.2s ease',
                }}
              >
                <Layers size={16} strokeWidth={2.3} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: 'var(--c-brand)',
                  }}
                >
                  Workspace Setup
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                  Step {step} of 3 · {STEP_META[step - 1].label}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {/* Theme-Adaptive Preview Toggle */}
              <div className="cursis-onboarding-theme-pill" role="group" aria-label="Color theme">
                <button
                  type="button"
                  className={`cursis-onboarding-theme-btn ${activeTheme === 'light' ? 'is-active' : ''}`}
                  onClick={() => handleThemeSwitch('light')}
                  aria-pressed={activeTheme === 'light'}
                  title="Light theme"
                >
                  <Sun size={12} />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  className={`cursis-onboarding-theme-btn ${activeTheme === 'dark' ? 'is-active' : ''}`}
                  onClick={() => handleThemeSwitch('dark')}
                  aria-pressed={activeTheme === 'dark'}
                  title="Dark theme"
                >
                  <Moon size={12} />
                  <span>Dark</span>
                </button>
              </div>

              <button
                type="button"
                className="cursis-onboarding-close"
                onClick={handleSkip}
                aria-label="Close setup wizard"
                title="Skip setup"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* 3-Step Visual Stepper */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {STEP_META.map((item, idx) => {
              const isCompleted = step > item.num;
              const isActive = step === item.num;
              const canJump = item.num <= step;

              return (
                <React.Fragment key={item.num}>
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => canJump && setStep(item.num)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: canJump ? 'pointer' : 'default',
                      opacity: canJump ? 1 : 0.55,
                      transition: 'opacity 0.2s ease',
                    }}
                  >
                    <span
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isCompleted
                          ? 'var(--c-success)'
                          : isActive
                            ? 'var(--c-brand)'
                            : 'var(--surface-card)',
                        color: isCompleted || isActive ? '#ffffff' : 'var(--text-tertiary)',
                        border:
                          isCompleted || isActive ? 'none' : '1px solid var(--border-color)',
                        boxShadow: isActive ? '0 0 0 3px var(--c-brand-bg)' : 'none',
                        transition: 'all 0.22s ease',
                      }}
                    >
                      {isCompleted ? <Check size={12} strokeWidth={3} /> : item.num}
                    </span>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: isActive ? 700 : 600,
                        color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {item.label}
                    </span>
                  </button>

                  {idx < STEP_META.length - 1 && (
                    <div
                      style={{
                        flex: 1,
                        height: '3px',
                        borderRadius: '999px',
                        background: 'var(--border-color)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: step > item.num ? '100%' : '0%',
                          height: '100%',
                          background: 'linear-gradient(90deg, var(--c-success), var(--c-brand))',
                          transition: 'width 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Body Content */}
        <div className="cursis-onboarding-body" style={{ padding: '26px 28px 26px' }}>
          {/* STEP 1: Purpose */}
          {step === 1 && (
            <div key="step-1" className="cursis-onboarding-step-fade">
              <div style={{ marginBottom: '20px' }}>
                <h1
                  id="onboarding-step-title"
                  style={{
                    fontSize: '23px',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    margin: '0 0 6px 0',
                    letterSpacing: '-0.025em',
                  }}
                >
                  How do you want to use CURSIS?
                </h1>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                  We tailor templates, workflows, and Ordis suggestions around your team style.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
                {USAGE_OPTIONS.map((opt) => {
                  const isSelected = intent === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      data-tone={opt.tone}
                      className={`cursis-onboarding-option ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setIntent(opt.id)}
                      aria-pressed={isSelected}
                    >
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '11px',
                          background: opt.iconBg,
                          color: opt.iconColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          border: '1px solid rgba(128, 128, 128, 0.14)',
                        }}
                      >
                        {opt.icon}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '2px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '14.5px',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                            }}
                          >
                            {opt.title}
                          </span>
                          {opt.badge && (
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: 'var(--c-brand-bg)',
                                color: 'var(--c-brand)',
                                border: '1px solid var(--c-brand-border)',
                              }}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                          {opt.description}
                        </div>
                      </div>

                      <div
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '999px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          background: isSelected ? opt.iconColor : 'transparent',
                          color: '#ffffff',
                          border: isSelected ? 'none' : '1.5px solid var(--border-dark)',
                          transition: 'all 0.18s ease',
                        }}
                      >
                        {isSelected && <Check size={13} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Ordis Copilot Toggle Card */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  cursor: 'pointer',
                  marginBottom: '24px',
                  padding: '13px 15px',
                  borderRadius: '12px',
                  background: 'var(--c-purple-bg)',
                  border: '1px solid rgba(139, 92, 246, 0.24)',
                  userSelect: 'none',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '9px',
                    background: 'var(--surface-modal)',
                    color: 'var(--c-purple)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '1px',
                  }}
                >
                  <Sparkles size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Enable Ordis Workspace Intelligence
                  </div>
                  <p
                    style={{
                      margin: '2px 0 0 0',
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.45,
                    }}
                  >
                    Allow Ordis Copilot to adapt to sprint rhythms and highlight blocker risks early.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={improveAi}
                  onChange={(e) => setImproveAi(e.target.checked)}
                  style={{
                    marginTop: '4px',
                    width: '17px',
                    height: '17px',
                    accentColor: 'var(--c-brand)',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                />
              </label>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setStep(2)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  fontSize: '14px',
                  fontWeight: 700,
                  borderRadius: '10px',
                  background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}DD 100%)`,
                  color: '#ffffff',
                  border: 'none',
                  boxShadow: `0 6px 18px -2px ${accentColor}55`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                Continue <ArrowRight size={16} />
              </button>
            </div>
          )}

          {/* STEP 2: Identity & Accent */}
          {step === 2 && (
            <div key="step-2" className="cursis-onboarding-step-fade">
              <div style={{ marginBottom: '18px' }}>
                <h1
                  id="onboarding-step-title"
                  style={{
                    fontSize: '23px',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    margin: '0 0 6px 0',
                    letterSpacing: '-0.025em',
                  }}
                >
                  Personalize your workspace identity
                </h1>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                  Set your workspace display name, role, and signature accent color.
                </p>
              </div>

              {/* Live Workspace Preview Banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '14px 16px',
                  borderRadius: '14px',
                  marginBottom: '20px',
                  background: 'var(--c-bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}CC 100%)`,
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '15px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: `0 6px 16px -4px ${accentColor}66`,
                    transition: 'background 0.2s ease, box-shadow 0.2s ease',
                  }}
                >
                  {getInitials(previewName)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {previewName}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {userName.trim() || 'Team Lead'} · {userRole}
                  </div>
                </div>
                <span className="badge badge-info" style={{ fontSize: '11px', flexShrink: 0 }}>
                  {intentLabel}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '22px' }}>
                <div>
                  <label className="input-label" style={{ marginBottom: '6px' }}>
                    Your Name
                  </label>
                  <div className="cursis-onboarding-input-wrap">
                    <span className="cursis-onboarding-input-icon">
                      <User size={15} />
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="e.g. Alex Morgan"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="input-label" style={{ marginBottom: '6px' }}>
                    Workspace Name
                  </label>
                  <div className="cursis-onboarding-input-wrap">
                    <span className="cursis-onboarding-input-icon">
                      <Building2 size={15} />
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={wsName}
                      onChange={(e) => setWsName(e.target.value)}
                      placeholder="e.g. Acme Studio or Apex Ops"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '14px',
                    alignItems: 'end',
                  }}
                >
                  <div>
                    <label className="input-label" style={{ marginBottom: '6px' }}>
                      Your Role
                    </label>
                    <div className="cursis-onboarding-input-wrap">
                      <span className="cursis-onboarding-input-icon">
                        <ShieldCheck size={15} />
                      </span>
                      <select
                        className="input select"
                        value={userRole}
                        onChange={(e) => setUserRole(e.target.value)}
                        style={{ width: '100%' }}
                      >
                        <option value="Founder / Team Lead">Founder / Team Lead</option>
                        <option value="Product Manager">Product Manager</option>
                        <option value="Software Engineer">Software Engineer</option>
                        <option value="Designer">Designer</option>
                        <option value="Operations & Strategy">Operations &amp; Strategy</option>
                        <option value="Client Partner">Client Partner</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="input-label" style={{ marginBottom: '8px' }}>
                      Workspace Accent
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', height: '38px' }}>
                      {ACCENT_SWATCHES.map((swatch) => {
                        const isSelected = accentColor.toLowerCase() === swatch.id.toLowerCase();
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            className={`cursis-onboarding-swatch ${isSelected ? 'is-active' : ''}`}
                            style={{ background: swatch.id, color: swatch.id }}
                            onClick={() => setAccentColor(swatch.id)}
                            aria-label={`Select ${swatch.label} accent`}
                            title={swatch.label}
                          >
                            {isSelected && <Check size={13} color="#ffffff" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStep(1)}
                  style={{
                    flex: 1,
                    padding: '11px',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <ArrowLeft size={15} /> Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStep(3)}
                  style={{
                    flex: 2,
                    padding: '11px',
                    borderRadius: '10px',
                    background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}DD 100%)`,
                    border: 'none',
                    color: '#ffffff',
                    boxShadow: `0 6px 18px -2px ${accentColor}55`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  Continue <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: First Project & Team Kickoff */}
          {step === 3 && (
            <form key="step-3" className="cursis-onboarding-step-fade" onSubmit={handleFinish}>
              <div style={{ marginBottom: '18px' }}>
                <h1
                  id="onboarding-step-title"
                  style={{
                    fontSize: '23px',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    margin: '0 0 6px 0',
                    letterSpacing: '-0.025em',
                  }}
                >
                  Launch your first project
                </h1>
                <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                  Seed your workspace with a starter initiative and first actionable milestone.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '18px' }}>
                <div>
                  <label className="input-label" style={{ marginBottom: '6px' }}>
                    First Project Name
                  </label>
                  <div className="cursis-onboarding-input-wrap">
                    <span className="cursis-onboarding-input-icon">
                      <FolderKanban size={15} />
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g. Q4 Product Launch or Core Roadmap"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="input-label" style={{ marginBottom: '6px' }}>
                    Initial Task
                  </label>
                  <div className="cursis-onboarding-input-wrap">
                    <span className="cursis-onboarding-input-icon">
                      <CheckSquare size={15} />
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={initialTask}
                      onChange={(e) => setInitialTask(e.target.value)}
                      placeholder="e.g. Finalize specs & deliverable deadlines"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '6px',
                    }}
                  >
                    <label className="input-label" style={{ margin: 0 }}>
                      Invite Teammates (Optional)
                    </label>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                      {hasPaidAccess ? 'Based on active plan quota' : 'Available on paid workspace plans'}
                    </span>
                  </div>
                  <div className="cursis-onboarding-input-wrap">
                    <span className="cursis-onboarding-input-icon">
                      <Users size={15} />
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={inviteEmails}
                      onChange={(e) => setInviteEmails(e.target.value)}
                      placeholder="teammate@company.com, colleague@work.com"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--text-tertiary)',
                      marginTop: '5px',
                      display: 'block',
                    }}
                  >
                    Separate multiple emails with commas. You can always invite collaborators later.
                  </span>
                </div>
              </div>

              {/* Compact Multi-Tone Readiness Summary */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'var(--c-bg-subtle)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '22px',
                }}
              >
                <span className="badge badge-info" style={{ fontSize: '11px' }}>
                  {previewName}
                </span>
                <span className="badge badge-success" style={{ fontSize: '11px' }}>
                  {projectName.trim() || 'Core Product Roadmap'}
                </span>
                <span className="badge badge-purple" style={{ fontSize: '11px' }}>
                  Ordis Copilot: {improveAi ? 'Active' : 'Standard'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  style={{
                    flex: 1,
                    padding: '11px',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <ArrowLeft size={15} /> Back
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting}
                  style={{
                    flex: 2,
                    padding: '11px',
                    borderRadius: '10px',
                    background: `linear-gradient(135deg, ${accentColor} 0%, ${accentColor}DD 100%)`,
                    border: 'none',
                    color: '#ffffff',
                    boxShadow: `0 6px 18px -2px ${accentColor}55`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  {isSubmitting ? 'Configuring…' : 'Launch Workspace'} <ArrowRight size={15} />
                </button>
              </div>

              <div style={{ textAlign: 'center', marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={handleSkip}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-tertiary)',
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Skip setup for now
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
