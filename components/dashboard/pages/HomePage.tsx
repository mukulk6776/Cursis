'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FolderKanban,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { formatDate, isOverdue, getGreeting } from '@/lib/dashboard/data';
import ActivationChecklist from '@/components/dashboard/ActivationChecklist';
import EmptyState from '@/components/dashboard/EmptyState';
import ActivePlanBadge from '@/components/dashboard/ActivePlanBadge';
import { getMeetingPlatformLabel, normalizeMeetingUrl } from '@/lib/meetings/links';

interface SparklineProps {
  id: string;
  stroke: string;
  values: number[];
}

function KpiSparkline({ id, stroke, values }: SparklineProps) {
  const safe = values.length >= 2 ? values : [4, 7, 5, 9, 8, 12];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;
  const w = 220;
  const h = 44;

  const coords = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * w;
    const y = h - 6 - ((v - min) / range) * (h - 14);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ width: '100%', height: '40px', display: 'block', marginTop: '10px' }}
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CircularProgressRing({ percent, color }: { percent: number; color: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 21;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (clamped / 100) * circ;

  return (
    <div style={{ position: 'relative', width: '52px', height: '52px', flexShrink: 0 }}>
      <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke="var(--border-color)"
          strokeWidth="4.5"
        />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 26 26)"
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '11.5px',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          color: 'var(--text-primary)',
        }}
      >
        {clamped}%
      </div>
    </div>
  );
}

function getDeadlineCountdown(deadline: string): { value: number; unit: string; isLate: boolean } {
  if (!deadline) return { value: 0, unit: 'DAYS', isLate: false };
  const target = new Date(deadline);
  if (Number.isNaN(target.getTime())) return { value: 0, unit: 'DAYS', isLate: false };
  const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000);
  if (diffDays < 0) return { value: Math.abs(diffDays), unit: 'LATE', isLate: true };
  return { value: diffDays, unit: 'DAYS', isLate: false };
}

export default function HomePage() {
  const {
    user,
    tasks,
    projects,
    meetings,
    employees,
    activity,
    activeWorkspace,
    setCurrentPage,
    openModal,
    toggleTaskComplete,
    getProject,
    getEmployee,
    sendOrdisMessage,
    planLimits,
    ordisQuota,
    hasPaidAccess,
    openPricingModal,
  } = useDashboard();

  const [aiInput, setAiInput] = useState('');
  const [activeTab, setActiveTab] = useState<'active' | 'overdue' | 'completed'>('active');

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = tasks.filter((t) => t.status !== 'completed').length;
  const overdueTasks = tasks.filter((t) => isOverdue(t.deadline) && t.status !== 'completed');
  const upcomingMeetings = meetings.filter((m) => m.status !== 'completed');
  const canAssignTasks = ['owner', 'admin'].includes(user.workspaceRole || 'member');
  const onlineCount = employees.filter((e) => e.status === 'online').length;
  const avgProjectProgress =
    projects.length > 0
      ? Math.round(projects.reduce((acc, p) => acc + (p.progress || 0), 0) / projects.length)
      : 0;

  const dateGutter = useMemo(() => {
    try {
      return new Date()
        .toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })
        .toUpperCase();
    } catch {
      return 'TODAY';
    }
  }, []);

  const handleSendPrompt = (promptText?: string) => {
    if (!hasPaidAccess || !planLimits.hasOrdisAi || ordisQuota.limitReached) {
      openPricingModal();
      return;
    }
    const text = (promptText || aiInput).trim();
    if (!text) return;
    sendOrdisMessage(text);
    setCurrentPage('ordis');
    setAiInput('');
  };

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === 'active') return t.status !== 'completed';
    if (activeTab === 'overdue') return isOverdue(t.deadline) && t.status !== 'completed';
    if (activeTab === 'completed') return t.status === 'completed';
    return true;
  });

  const firstName = (user.name || 'Team').split(' ')[0];

  return (
    <div className="page active cursis-home-wrap" id="page-home">
      <ActivationChecklist />

      {/* Editorial Hero Header + Rotated Date Strip */}
      <div className="cursis-home-hero">
        <div className="cursis-date-gutter" aria-hidden="true">
          {dateGutter}
        </div>

        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div className="cursis-hero-eyebrow">
              <span>{activeWorkspace.name || 'CURSIS WORKSPACE'}</span>
              <span>·</span>
              <span>{user.workspaceRole || 'member'}</span>
              <ActivePlanBadge activePlan={user.activePlan} size="md" />
            </div>

            <h1 className="cursis-hero-title">
              {getGreeting()},{' '}
              <span className="cursis-hero-title-muted">{firstName}.</span>
            </h1>

            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
              {inProgressTasks > 0 ? (
                <>
                  <strong style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                    {inProgressTasks} {inProgressTasks === 1 ? 'task' : 'tasks'} in motion
                  </strong>
                  {overdueTasks.length > 0 ? ` · ${overdueTasks.length} needing attention` : ''}
                  {upcomingMeetings.length > 0
                    ? ` · ${upcomingMeetings.length} upcoming ${upcomingMeetings.length === 1 ? 'sync' : 'syncs'}`
                    : '.'}
                </>
              ) : (
                activeWorkspace.tagline || 'Workspace overview and operational focus.'
              )}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => openModal('meeting-modal')}
              className="btn btn-secondary btn-sm"
              style={{ borderRadius: '9999px', height: '36px', padding: '0 14px', fontSize: '12.5px' }}
            >
              <Calendar size={14} aria-hidden="true" />
              Schedule Sync
            </button>
            {canAssignTasks && (
              <button
                type="button"
                onClick={() => openModal('task-modal')}
                className="cursis-brand-pill"
                style={{ height: '36px', padding: '0 16px', fontSize: '12.5px' }}
              >
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                New Task
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 Tinted Gradient-Wash Sparkline KPI Cards */}
      <div className="cursis-kpi-grid">
        <button
          type="button"
          className="cursis-kpi-card"
          data-tone="brand"
          onClick={() => setCurrentPage('tasks')}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
            <div className="cursis-kpi-value">{inProgressTasks}</div>
            <span className="cursis-kpi-icon" style={{ color: 'var(--c-brand)' }}>
              <CheckCircle2 size={16} aria-hidden="true" />
            </span>
          </div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '12px' }}>
              Active Tasks
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--c-brand-text)', fontWeight: 600 }}>
              {completedTasks} completed overall
            </div>
            <KpiSparkline
              id="tasks"
              stroke="var(--c-brand)"
              values={[3, Math.max(2, inProgressTasks - 2), 5, Math.max(3, completedTasks), inProgressTasks + 2, Math.max(4, inProgressTasks + 4)]}
            />
          </div>
        </button>

        <button
          type="button"
          className="cursis-kpi-card"
          data-tone="mint"
          onClick={() => setCurrentPage('projects')}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
            <div className="cursis-kpi-value">{projects.length}</div>
            <span className="cursis-kpi-icon" style={{ color: 'var(--c-success)' }}>
              <FolderKanban size={16} aria-hidden="true" />
            </span>
          </div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '12px' }}>
              Active Projects
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--c-success)', fontWeight: 600 }}>
              {projects.length > 0 ? `${avgProjectProgress}% avg progress` : 'Ready for kickoff'}
            </div>
            <KpiSparkline
              id="projects"
              stroke="var(--c-success)"
              values={[18, 32, 28, Math.max(35, avgProjectProgress - 12), Math.max(42, avgProjectProgress), Math.max(55, avgProjectProgress + 8)]}
            />
          </div>
        </button>

        <button
          type="button"
          className="cursis-kpi-card"
          data-tone="info"
          onClick={() => setCurrentPage('team')}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
            <div className="cursis-kpi-value">{employees.length > 0 ? employees.length : 1}</div>
            <span className="cursis-kpi-icon" style={{ color: 'var(--c-info)' }}>
              <Users size={16} aria-hidden="true" />
            </span>
          </div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '12px' }}>
              Team Roster
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--c-info)', fontWeight: 600 }}>
              {employees.length > 0 ? `${onlineCount} online now` : 'Workspace active'}
            </div>
            <KpiSparkline
              id="team"
              stroke="var(--c-info)"
              values={[2, 4, 3, Math.max(4, onlineCount + 2), Math.max(5, employees.length), Math.max(6, employees.length + 1)]}
            />
          </div>
        </button>

        <button
          type="button"
          className="cursis-kpi-card"
          data-tone="purple"
          onClick={() => setCurrentPage('tasks')}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
            <div className="cursis-kpi-value">{overdueTasks.length}</div>
            <span className="cursis-kpi-icon" style={{ color: 'var(--c-purple)' }}>
              <AlertCircle size={16} aria-hidden="true" />
            </span>
          </div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '12px' }}>
              Overdue Focus
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--c-purple)', fontWeight: 600 }}>
              {overdueTasks.length > 0 ? 'Requires immediate review' : 'All deadlines on track'}
            </div>
            <KpiSparkline
              id="overdue"
              stroke="var(--c-purple)"
              values={[5, 4, 6, Math.max(2, overdueTasks.length + 2), Math.max(1, overdueTasks.length), Math.max(1, overdueTasks.length)]}
            />
          </div>
        </button>
      </div>

      {/* Inline Ordis Quick-Command Glass Card */}
      <Card
        style={{
          padding: '16px 18px',
          marginBottom: '26px',
          borderRadius: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '10px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '9999px',
                background: 'var(--cursis-brand-gradient)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
            </span>
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              Ordis Copilot
            </span>
            <Badge variant="purple" style={{ fontSize: '10px' }}>
              Action Console
            </Badge>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {hasPaidAccess && planLimits.hasOrdisAi && !ordisQuota.limitReached && ordisQuota.limit !== null && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-color)',
                }}
              >
                {ordisQuota.remaining} / {ordisQuota.limit} Starter prompts left
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCurrentPage('ordis')}
              style={{ fontSize: '12px', color: 'var(--text-secondary)', borderRadius: '9999px', padding: '2px 10px' }}
            >
              Open Full Console <ArrowRight size={13} aria-hidden="true" />
            </Button>
            {(!hasPaidAccess || !planLimits.hasOrdisAi || ordisQuota.limitReached) && (
              <button
                type="button"
                onClick={() => openPricingModal()}
                className="cursis-ink-pill"
                style={{ height: '28px', fontSize: '11.5px', padding: '0 11px' }}
              >
                Unlock Pro <ArrowRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
          <input
            type="text"
            className="input"
            style={{
              flex: 1,
              fontSize: '13px',
              height: '40px',
              borderRadius: '9999px',
              paddingLeft: '16px',
              paddingRight: '16px',
            }}
            placeholder="Ask Ordis: e.g. 'Show sprint bottlenecks', 'Mark auth task completed', 'Schedule meeting'..."
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSendPrompt();
              }
            }}
          />
          <button
            type="button"
            className="cursis-brand-pill"
            onClick={() => handleSendPrompt()}
            style={{ height: '40px', padding: '0 18px', fontSize: '13px' }}
          >
            Execute <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-tertiary)' }}>
            Quick Prompts:
          </span>
          {[
            'Workspace status report',
            'Show sprint bottlenecks',
            'Add team member',
          ].map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSendPrompt(prompt)}
              style={{
                cursor: 'pointer',
                background: 'var(--c-bg-subtle)',
                border: '1px solid var(--border-color)',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 600,
                padding: '3px 10px',
                color: 'var(--text-secondary)',
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
      </Card>

      {/* Main Split Grid: 01 Needs Action / Sprint Focus & 02 Syncs + Signals */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: '20px',
          marginBottom: '28px',
        }}
      >
        {/* Column 1: 01 Sprint Focus */}
        <section>
          <div className="cursis-sec-header">
            <span className="cursis-sec-no">01</span>
            <h2 className="cursis-sec-title">Sprint focus</h2>
            <span className="cursis-sec-count">{filteredTasks.length}</span>
            <div className="cursis-sec-rule" />
            <div style={{ display: 'flex', gap: '4px' }}>
              {(
                [
                  { id: 'active', label: `Active (${inProgressTasks})` },
                  { id: 'overdue', label: `Overdue (${overdueTasks.length})` },
                  { id: 'completed', label: `Done (${completedTasks})` },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      border: '1px solid var(--border-color)',
                      cursor: 'pointer',
                      background: selected ? 'var(--cursis-ink-pill-bg)' : 'var(--surface-card)',
                      color: selected ? 'var(--cursis-ink-pill-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cursis-nest-card">
            <div className="cursis-nest" style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filteredTasks.length === 0 ? (
                <EmptyState
                  compact
                  title="No tasks in this view"
                  description={
                    tasks.length === 0
                      ? canAssignTasks
                        ? "Get started by adding your team's first deliverable."
                        : 'Tasks assigned by a workspace Owner or Admin will appear here.'
                      : 'All tasks in this view are completed or cleared.'
                  }
                  actionLabel={canAssignTasks ? '+ Create Task' : undefined}
                  onAction={canAssignTasks ? () => openModal('task-modal') : undefined}
                />
              ) : (
                filteredTasks.slice(0, 6).map((task) => {
                  const proj = getProject(task.project);
                  const emp = getEmployee(task.assignee);
                  const isDone = task.status === 'completed';

                  return (
                    <div
                      key={task.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '10px 14px',
                        background: 'var(--surface-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '14px',
                        opacity: isDone ? 0.62 : 1,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => toggleTaskComplete(task.id)}
                        style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--c-brand)' }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13px',
                            fontWeight: 700,
                            textDecoration: isDone ? 'line-through' : 'none',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {task.name}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {proj ? proj.name : 'General'} · {emp ? emp.name : 'Unassigned'} · Due {formatDate(task.deadline)}
                        </div>
                      </div>
                      <span
                        className={`badge priority-${task.priority || 'medium'}`}
                        style={{ fontSize: '10px', textTransform: 'uppercase' }}
                      >
                        {task.priority}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="cursis-groove" />
            <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                Showing top {Math.min(filteredTasks.length, 6)} of {filteredTasks.length}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage('tasks')}
                className="cursis-ink-pill"
                style={{ height: '28px', fontSize: '11.5px', padding: '0 12px' }}
              >
                All tasks <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Column 2: 02 Syncs & Activity */}
        <section>
          <div className="cursis-sec-header">
            <span className="cursis-sec-no">02</span>
            <h2 className="cursis-sec-title">Upcoming syncs &amp; activity</h2>
            <span className="cursis-sec-count">{upcomingMeetings.length}</span>
            <div className="cursis-sec-rule" />
            <button
              type="button"
              onClick={() => setCurrentPage('meetings')}
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '9999px',
                border: '1px solid var(--border-color)',
                background: 'var(--surface-card)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              All syncs
            </button>
          </div>

          <div className="cursis-nest-card">
            <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {upcomingMeetings.length === 0 ? (
                <EmptyState
                  compact
                  title="No upcoming syncs today"
                  description="Coordinate with team members by scheduling a video sync."
                  actionLabel="+ Schedule Sync"
                  onAction={() => openModal('meeting-modal')}
                />
              ) : (
                upcomingMeetings.slice(0, 3).map((m) => {
                  const joinUrl = normalizeMeetingUrl(m.meetingUrl);
                  return (
                    <div
                      key={m.id}
                      style={{
                        padding: '10px 12px',
                        background: 'var(--c-bg-subtle)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '13px',
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {m.name || m.title}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {m.date} · {m.time} ({m.duration}m) · {getMeetingPlatformLabel(m.platform, joinUrl)}
                        </div>
                      </div>
                      {joinUrl ? (
                        <a
                          href={joinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cursis-brand-pill"
                          style={{ height: '28px', padding: '0 11px', fontSize: '11px', flexShrink: 0 }}
                        >
                          Join
                        </a>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            <div className="cursis-groove" />

            <div className="cursis-nest" style={{ marginTop: '10px' }}>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-tertiary)',
                  marginBottom: '8px',
                }}
              >
                Workspace Pulse
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activity.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
                    Recent workspace updates will appear here.
                  </div>
                ) : (
                  activity.slice(0, 4).map((act) => (
                    <div key={act.id} style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '12px' }}>
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '9999px',
                          background: 'var(--c-brand)',
                          flexShrink: 0,
                        }}
                      />
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          color: 'var(--text-primary)',
                          fontWeight: 500,
                        }}
                      >
                        {act.text}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                        {act.time}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Section 03: Active Projects Showcase (Hardware Tile Cards) */}
      <section>
        <div className="cursis-sec-header">
          <span className="cursis-sec-no">03</span>
          <h2 className="cursis-sec-title">Active projects</h2>
          <span className="cursis-sec-count">{projects.length}</span>
          <div className="cursis-sec-rule" />
          <button
            type="button"
            onClick={() => setCurrentPage('projects')}
            style={{
              fontSize: '11.5px',
              fontWeight: 600,
              padding: '4px 12px',
              borderRadius: '9999px',
              border: '1px solid var(--border-color)',
              background: 'var(--surface-card)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            All projects
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="cursis-nest-card" style={{ padding: '20px' }}>
            <EmptyState
              compact
              title="No active projects yet"
              description="Create a project to track milestones, completion rings, and deadlines."
              actionLabel={canAssignTasks ? '+ Create Project' : undefined}
              onAction={canAssignTasks ? () => openModal('project-modal') : undefined}
            />
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
              gap: '16px',
            }}
          >
            {projects.slice(0, 3).map((proj) => {
              const countdown = getDeadlineCountdown(proj.deadline);
              const projColor =
                proj.color && !['#000', '#000000', '#18181b'].includes(proj.color.toLowerCase())
                  ? proj.color
                  : 'var(--c-brand)';
              const statusVariant =
                proj.status === 'Completed' ? 'success' : proj.status === 'Planning' ? 'info' : 'brand';

              return (
                <article
                  key={proj.id}
                  className="cursis-nest-card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setCurrentPage('projects')}
                >
                  <div
                    style={{
                      padding: '18px 18px 14px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '12px',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          color: 'var(--text-tertiary)',
                          marginBottom: '4px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {proj.desc || 'Workspace initiative'}
                      </div>
                      <h3
                        style={{
                          fontSize: '16px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          margin: '0 0 8px 0',
                          letterSpacing: '-0.015em',
                        }}
                      >
                        {proj.name}
                      </h3>
                      <span className={`badge badge-${statusVariant}`} style={{ fontSize: '11px' }}>
                        ● {proj.status}
                      </span>
                    </div>

                    <CircularProgressRing percent={proj.progress || 0} color={projColor} />
                  </div>

                  <div className="cursis-groove" />

                  <div
                    className="cursis-nest"
                    style={{
                      marginTop: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div className={`cursis-count-tile ${countdown.isLate ? 'is-late' : ''}`}>
                        <span style={{ fontSize: '14px', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                          {countdown.value}
                        </span>
                        <span style={{ fontSize: '8.5px', fontWeight: 700, letterSpacing: '0.06em' }}>
                          {countdown.unit}
                        </span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          Due {formatDate(proj.deadline)}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                          {proj.completed || 0}/{proj.tasks || 0} tasks done
                        </div>
                      </div>
                    </div>

                    <span className="cursis-ink-pill" style={{ height: '30px', padding: '0 12px', fontSize: '11.5px', flexShrink: 0 }}>
                      Open <ArrowUpRight size={13} aria-hidden="true" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
