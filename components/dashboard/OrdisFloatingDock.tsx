'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowUp,
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronUp,
  Command,
  FolderKanban,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';

const QUICK_PROMPTS = [
  'Workspace status report',
  'Show sprint bottlenecks',
  'Summarize upcoming syncs',
  'Team workload check',
];

export default function OrdisFloatingDock() {
  const {
    currentPage,
    setCurrentPage,
    openModal,
    openCommandPalette,
    sendOrdisMessage,
    hasPaidAccess,
    planLimits,
    ordisQuota,
    openPricingModal,
    user,
  } = useDashboard();

  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const canAssignTasks = ['owner', 'admin'].includes(user.workspaceRole || 'member');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setDrawerOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [drawerOpen]);

  const handleSubmit = (overridePrompt?: string) => {
    const text = (overridePrompt ?? query).trim();
    if (!hasPaidAccess || !planLimits.hasOrdisAi || ordisQuota.limitReached) {
      openPricingModal();
      return;
    }
    if (!text) {
      setDrawerOpen((prev) => !prev);
      return;
    }
    setDrawerOpen(false);
    setQuery('');
    sendOrdisMessage(text);
    setCurrentPage('ordis');
  };

  return (
    <>
      {/* Right-Edge Vertical Quick Tools Rail (Desktop >= 1180px) */}
      <nav className="cursis-quick-rail" aria-label="Quick navigation tools">
        <button
          type="button"
          className={`cursis-quick-rail-btn ${currentPage === 'tasks' ? 'is-active' : ''}`}
          onClick={() => setCurrentPage('tasks')}
          title="Tasks"
          aria-label="Tasks"
        >
          <CheckSquare size={17} strokeWidth={2} />
        </button>
        <button
          type="button"
          className={`cursis-quick-rail-btn ${currentPage === 'meetings' ? 'is-active' : ''}`}
          onClick={() => setCurrentPage('meetings')}
          title="Meetings"
          aria-label="Meetings"
        >
          <Video size={17} strokeWidth={2} />
        </button>
        <button
          type="button"
          className={`cursis-quick-rail-btn ${currentPage === 'calendar' ? 'is-active' : ''}`}
          onClick={() => setCurrentPage('calendar')}
          title="Calendar"
          aria-label="Calendar"
        >
          <Calendar size={17} strokeWidth={2} />
        </button>
        <button
          type="button"
          className={`cursis-quick-rail-btn ${currentPage === 'analytics' ? 'is-active' : ''}`}
          onClick={() => setCurrentPage('analytics')}
          title="Analytics"
          aria-label="Analytics"
        >
          <BarChart3 size={17} strokeWidth={2} />
        </button>
      </nav>

      {/* Bottom-Center Floating "Ask Ordis" Frosted Bar */}
      <div className="cursis-ordis-dock-wrap" ref={wrapRef}>
        {drawerOpen && (
          <div className="cursis-ordis-popover" role="dialog" aria-label="Ordis quick actions">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: '12px', fontWeight: 700, padding: '3px 8px', color: 'var(--c-brand)' }}
                onClick={() => {
                  setDrawerOpen(false);
                  setCurrentPage('ordis');
                }}
              >
                <Sparkles size={13} />
                Open Full Console
              </button>
              <button
                type="button"
                aria-label="Close Ordis quick drawer"
                className="cursis-onboarding-close"
                style={{ width: '26px', height: '26px' }}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={13} />
              </button>
            </div>

            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-tertiary)',
                marginBottom: '6px',
              }}
            >
              Quick Actions
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '6px',
                marginBottom: '12px',
              }}
            >
              {canAssignTasks && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ justifyContent: 'flex-start', borderRadius: '10px', background: 'var(--c-bg-subtle)' }}
                  onClick={() => {
                    setDrawerOpen(false);
                    openModal('task-modal');
                  }}
                >
                  <CheckSquare size={13} /> New Task
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start', borderRadius: '10px', background: 'var(--c-bg-subtle)' }}
                onClick={() => {
                  setDrawerOpen(false);
                  openModal('meeting-modal');
                }}
              >
                <Calendar size={13} /> Schedule Sync
              </button>
              {canAssignTasks && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ justifyContent: 'flex-start', borderRadius: '10px', background: 'var(--c-bg-subtle)' }}
                  onClick={() => {
                    setDrawerOpen(false);
                    openModal('project-modal');
                  }}
                >
                  <FolderKanban size={13} /> New Project
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start', borderRadius: '10px', background: 'var(--c-bg-subtle)' }}
                onClick={() => {
                  setDrawerOpen(false);
                  openCommandPalette();
                }}
              >
                <Command size={13} /> Search ⌘K
              </button>
            </div>

            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--text-tertiary)',
                marginBottom: '6px',
              }}
            >
              Ask Ordis
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSubmit(p)}
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    padding: '5px 11px',
                    borderRadius: '9999px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--surface-card)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          className="cursis-ordis-dock"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Toggle Ordis quick drawer"
            aria-expanded={drawerOpen}
            title="Ask Ordis (Alt+O)"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--cursis-brand-gradient)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
              boxShadow: 'var(--cursis-brand-glow)',
            }}
          >
            <Sparkles size={15} strokeWidth={2.2} />
          </button>

          <input
            ref={inputRef}
            id="cursis-floating-ordis-input"
            name="ordisPrompt"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask Ordis or find a command..."
            aria-label="Ask Ordis"
          />

          <kbd
            style={{
              fontSize: '10px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 600,
              color: 'var(--text-tertiary)',
              background: 'var(--c-bg-subtle)',
              border: '1px solid var(--border-color)',
              borderRadius: '9999px',
              padding: '3px 7px',
              flexShrink: 0,
              userSelect: 'none',
            }}
          >
            Alt O
          </kbd>

          <button
            type="submit"
            aria-label="Send prompt to Ordis"
            title="Send to Ordis"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '9999px',
              border: 'none',
              background: query.trim() ? 'var(--c-brand)' : 'var(--cursis-ink-pill-bg)',
              color: query.trim() ? '#ffffff' : 'var(--cursis-ink-pill-fg)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
              opacity: query.trim() ? 1 : 0.85,
              transition: 'background-color 0.16s ease, transform 0.14s ease',
            }}
          >
            <ArrowUp size={15} strokeWidth={2.5} />
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label={drawerOpen ? 'Collapse Ordis drawer' : 'Expand Ordis drawer'}
            title="Quick Actions"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '9999px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-tertiary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
              transform: drawerOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s ease',
            }}
          >
            <ChevronUp size={15} />
          </button>
        </form>
      </div>
    </>
  );
}
