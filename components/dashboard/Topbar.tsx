'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Plus, Calendar, CheckSquare, FolderKanban, UserPlus, Sparkles } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import ActivePlanBadge from './ActivePlanBadge';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function Topbar() {
  const {
    openCommandPalette,
    toggleNotifications,
    notifications,
    tasks,
    meetings,
    openModal,
    openProfilePanel,
    user,
    workspaces,
    activeWorkspace,
    switchWorkspace,
    setMobileSidebarOpen,
    setCurrentPage,
    signOut,
    pricingModalOpen,
  } = useDashboard();

  const [workspaceDropdownOpen, setWorkspaceDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  const [quickNewOpen, setQuickNewOpen] = useState(false);
  const quickNewRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeTaskCount = tasks.filter((t) => t.status !== 'completed').length;
  const upcomingSyncCount = meetings.filter((m) => m.status !== 'completed').length;
  const canAssignTasks = ['owner', 'admin'].includes(user.workspaceRole || 'member');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setWorkspaceDropdownOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (quickNewRef.current && !quickNewRef.current.contains(e.target as Node)) {
        setQuickNewOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    if (pricingModalOpen) {
      setUserDropdownOpen(false);
      setWorkspaceDropdownOpen(false);
      setQuickNewOpen(false);
    }
  }, [pricingModalOpen]);

  return (
    <header className="topbar">
      {/* Mobile Hamburger */}
      <button
        className="sidebar-collapse-btn topbar-mobile-toggle"
        style={{ marginRight: 'var(--sp-2)' }}
        onClick={() => setMobileSidebarOpen((prev) => !prev)}
        aria-label="Toggle navigation menu"
        title="Toggle Menu"
        type="button"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      {/* Live Workspace Pulse Pill */}
      <button
        type="button"
        className="cursis-pulse-pill"
        onClick={() => setCurrentPage(activeTaskCount > 0 ? 'tasks' : 'meetings')}
        title="Jump to active operational items"
      >
        <span className="cursis-pulse-dot" aria-hidden="true" />
        <span>
          {activeTaskCount} active · {upcomingSyncCount} {upcomingSyncCount === 1 ? 'sync' : 'syncs'}
        </span>
      </button>

      {/* Topbar Actions */}
      <div className="topbar-actions">
        {/* Search Trigger */}
        <div className="topbar-search">
          <button
            className="topbar-search-btn"
            id="topbar-search-btn"
            onClick={openCommandPalette}
            type="button"
            aria-label="Search tasks, documents, projects, and team (Command K)"
          >
            <span className="search-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <span className="search-text">Search...</span>
            <span className="search-shortcut">⌘K</span>
          </button>
        </div>

        {/* High-Contrast Quick Create Pill */}
        <div ref={quickNewRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="cursis-new-pill"
            aria-haspopup="menu"
            aria-expanded={quickNewOpen}
            onClick={(e) => {
              e.stopPropagation();
              setQuickNewOpen((prev) => !prev);
            }}
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            <span>New</span>
          </button>

          {quickNewOpen && (
            <div
              className="workspace-dropdown-menu open"
              role="menu"
              aria-label="Quick create"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: 0,
                minWidth: '200px',
                padding: '6px',
                zIndex: 120,
              }}
            >
              {canAssignTasks && (
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', gap: '8px', padding: '7px 10px' }}
                  onClick={() => {
                    setQuickNewOpen(false);
                    openModal('task-modal');
                  }}
                >
                  <CheckSquare size={14} aria-hidden="true" />
                  New Task
                </button>
              )}
              {canAssignTasks && (
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', gap: '8px', padding: '7px 10px' }}
                  onClick={() => {
                    setQuickNewOpen(false);
                    openModal('project-modal');
                  }}
                >
                  <FolderKanban size={14} aria-hidden="true" />
                  New Project
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', justifyContent: 'flex-start', gap: '8px', padding: '7px 10px' }}
                onClick={() => {
                  setQuickNewOpen(false);
                  openModal('meeting-modal');
                }}
              >
                <Calendar size={14} aria-hidden="true" />
                Schedule Sync
              </button>
              {canAssignTasks && (
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', gap: '8px', padding: '7px 10px' }}
                  onClick={() => {
                    setQuickNewOpen(false);
                    openModal('invite-modal');
                  }}
                >
                  <UserPlus size={14} aria-hidden="true" />
                  Invite Teammate
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', justifyContent: 'flex-start', gap: '8px', padding: '7px 10px', color: 'var(--c-brand)' }}
                onClick={() => {
                  setQuickNewOpen(false);
                  setCurrentPage('ordis');
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                Open Ordis Console
              </button>
            </div>
          )}
        </div>

        <ThemeToggle className="topbar-action-btn" size={16} />

        {/* Inbox */}
        <button
          className="topbar-action-btn"
          onClick={toggleNotifications}
          aria-label={unreadCount > 0 ? `Inbox (${unreadCount} unread)` : 'Inbox'}
          title="Inbox"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          {unreadCount > 0 && <span className="notif-dot" />}
        </button>

        {/* Multi-Workspace Switcher Dropdown */}
        <div
          className="topbar-workspace"
          ref={dropdownRef}
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={workspaceDropdownOpen}
          aria-label={`Current workspace: ${user.name.split(' ')[0]}. Switch workspace.`}
          title="Switch between Public and Custom Client Workspaces"
          onClick={(e) => {
            e.stopPropagation();
            setWorkspaceDropdownOpen((prev) => !prev);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setWorkspaceDropdownOpen((prev) => !prev);
            }
          }}
          style={{ position: 'relative', cursor: 'pointer' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M9 3v18" />
          </svg>
          <span className="topbar-workspace-name">{user.name.split(' ')[0]}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>

          {/* Dropdown Menu */}
          {workspaceDropdownOpen && (
            <div
              className="workspace-dropdown-menu open"
              id="workspace-dropdown"
              role="menu"
              aria-label="Workspaces"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="workspace-dropdown-header">
                <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 'var(--fw-bold)', color: 'var(--text-tertiary)', letterSpacing: 'var(--ls-wide)' }}>
                  SWITCH WORKSPACE
                </div>
              </div>
              <div className="workspace-dropdown-list">
                {workspaces.map((w) => {
                  const isActive = w.id === activeWorkspace.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="menuitem"
                      aria-current={isActive ? 'true' : undefined}
                      className={`workspace-dropdown-item ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        switchWorkspace(w.id);
                        setWorkspaceDropdownOpen(false);
                      }}
                      style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', font: 'inherit', cursor: 'pointer' }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                          <span style={{ fontWeight: 'var(--fw-bold)', fontSize: 'var(--fs-sm)' }}>{w.name}</span>
                          <span className={`badge ${w.isCustomClient ? 'badge-brand' : 'badge-neutral'}`} style={{ fontSize: '10px', padding: '1px 5px' }}>
                            {w.badge}
                          </span>
                        </div>
                        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                          {w.tagline}
                        </div>
                      </div>
                      {isActive && (
                        <span style={{ color: 'var(--c-brand)', fontWeight: 'var(--fw-bold)', marginLeft: 'var(--sp-2)' }}>
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Active Plan Badge (strictly rendered only for active purchased/admin-assigned plan) */}
        <ActivePlanBadge activePlan={user.activePlan} />

        {/* User Profile Trigger & Dropdown */}
        <div
          className="topbar-user"
          ref={userDropdownRef}
          style={{ position: 'relative' }}
        >
          <button
            type="button"
            data-allow-unpaid="true"
            aria-haspopup="menu"
            aria-expanded={userDropdownOpen}
            aria-label={`${user.name} - Account Options`}
            title={`${user.name} - Account Options`}
            onClick={(e) => {
              e.stopPropagation();
              setUserDropdownOpen((prev) => !prev);
            }}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {user.photoURL || user.avatar ? (
              <img
                src={(user.photoURL || user.avatar)!}
                alt={user.name}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1.5px solid var(--border-color)',
                  display: 'block',
                }}
              />
            ) : (
              <div className="topbar-avatar">{user.initials}</div>
            )}
          </button>

          {userDropdownOpen && (
            <div
              role="menu"
              aria-label="User account options"
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '8px',
                background: 'var(--surface-modal, var(--surface-card))',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-lg, 0 10px 25px -5px rgba(0,0,0,0.3))',
                borderRadius: '8px',
                padding: '6px',
                zIndex: 100,
                minWidth: '220px',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', marginBottom: '4px' }}>
                <div style={{ fontWeight: 800, fontSize: '13px', color: 'var(--text-primary)' }}>{user.name}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.email}
                </div>
                <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="badge badge-brand" style={{ fontSize: '9px', padding: '1px 5px' }}>
                    {user.role}
                  </span>
                  <ActivePlanBadge activePlan={user.activePlan} />
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px', gap: '8px', padding: '6px 10px' }}
                onClick={() => {
                  setUserDropdownOpen(false);
                  openProfilePanel(user.id);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                Profile Drawer
              </button>

              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px', gap: '8px', padding: '6px 10px' }}
                onClick={() => {
                  setUserDropdownOpen(false);
                  setCurrentPage('settings');
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Workspace Settings
              </button>

              {user.platformRole === 'admin' && (
                <Link
                  data-allow-unpaid="true"
                  href="/admin"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px', gap: '8px', padding: '6px 10px', color: 'var(--text-primary)', fontWeight: 600, textDecoration: 'none' }}
                  onClick={() => setUserDropdownOpen(false)}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Admin Console
                </Link>
              )}

              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />

              <button
                data-allow-unpaid="true"
                type="button"
                role="menuitem"
                id="topbar-sign-out-btn"
                className="btn btn-ghost btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'flex-start',
                  fontSize: '12px',
                  gap: '8px',
                  padding: '6px 10px',
                  color: 'var(--c-error)',
                  fontWeight: 700,
                }}
                onClick={() => {
                  setUserDropdownOpen(false);
                  signOut();
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
