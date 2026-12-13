'use client';
import RecordSignupSource from './RecordSignupSource';
import MyDayTray, { FocusStatus } from './work/MyDayTray';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { motion, AnimatePresence } from 'motion/react';

// Core layout components
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import CommandPalette from './CommandPalette';
import NotificationPanel from './NotificationPanel';
import ProfilePanel from './ProfilePanel';
import ToastContainer from './ToastContainer';

import TaskModal from './modals/TaskModal';
import ProjectModal from './modals/ProjectModal';
import MeetingModal from './modals/MeetingModal';
import EventModal from './modals/EventModal';
import MemberModal from './modals/MemberModal';
import MeetingNotesModal from './modals/MeetingNotesModal';
import InviteModal from './modals/InviteModal';
import GenericModal from './modals/GenericModal';
import RedeemCodeModal from './modals/RedeemCodeModal';
import WorkspaceSetupModal from './modals/WorkspaceSetupModal';
import PricingPopupModal from './modals/PricingPopupModal';

interface DashboardShellProps {
  children?: React.ReactNode;
}

export default function DashboardShell({ children }: DashboardShellProps) {
  const { mobileSidebarOpen, setMobileSidebarOpen, openModal, planLimits, hasPaidAccess, openPricingModal } = useDashboard();
  const pathname = usePathname();
  const isOrdisPage = pathname === '/dashboard/ordis' || pathname?.startsWith('/dashboard/ordis');

  // Trigger workspace setup options screen when a paid user logs in or hasn't completed onboarding
  useEffect(() => {
    if (typeof window === 'undefined' || !hasPaidAccess) return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const isSetupParam = urlParams.get('setup') === 'true' || urlParams.get('onboarding') === 'true';
      const showFromLogin =
        sessionStorage.getItem('cursis_show_workspace_setup') === 'true' ||
        localStorage.getItem('cursis_show_workspace_setup') === 'true';
      const notCompleted = !localStorage.getItem('cursis_workspace_setup_completed');

      if (isSetupParam || showFromLogin || notCompleted) {
        // Small timeout to allow context hydration
        const timer = setTimeout(() => {
          openModal('workspace-setup-modal');
        }, 350);
        return () => clearTimeout(timer);
      }
    } catch { }
  }, [hasPaidAccess, openModal]);

  const isAllowedForUnpaid = (target: EventTarget | null): boolean => {
    return target instanceof Element && Boolean(target.closest('[data-allow-unpaid="true"]'));
  };

  const INTERACTIVE_SELECTOR = [
    'button',
    'a[href]',
    'input',
    'textarea',
    'select',
    'label',
    '[contenteditable="true"]',
    '[role="button"]',
    '[role="link"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="checkbox"]',
    '[role="switch"]',
    '[role="option"]',
    '.stat-card',
    '.sidebar-item',
    '.sidebar-workspace-btn',
    '.topbar-action-btn',
    '.topbar-search-btn',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  const isInteractiveTarget = (target: EventTarget | null, boundary: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    if (target.closest(INTERACTIVE_SELECTOR)) return true;
    let el: Element | null = target;
    while (el && el !== boundary) {
      if (window.getComputedStyle(el).cursor === 'pointer') {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  };

  const handleUnpaidClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (hasPaidAccess || isAllowedForUnpaid(e.target)) return;
    if (!isInteractiveTarget(e.target, e.currentTarget)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.target instanceof HTMLElement) {
      e.target.blur();
    }
    openPricingModal();
  };

  const handleUnpaidSubmitCapture = (e: React.FormEvent<HTMLDivElement>) => {
    if (hasPaidAccess || isAllowedForUnpaid(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    openPricingModal();
  };

  const handleUnpaidKeyDownCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasPaidAccess || isAllowedForUnpaid(e.target)) return;
    const isShortcut = (e.metaKey || e.ctrlKey) && ['k', 'j'].includes(e.key.toLowerCase());
    if (!isShortcut && !isInteractiveTarget(e.target, e.currentTarget)) return;
    const ignoredKeys = new Set([
      'Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Home', 'End', 'PageUp', 'PageDown',
    ]);
    if (ignoredKeys.has(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    openPricingModal();
  };

  return (
    <div className="cursis-dashboard-root">
      <RecordSignupSource />
      <div
        className="app"
        onClickCapture={handleUnpaidClickCapture}
        onSubmitCapture={handleUnpaidSubmitCapture}
        onKeyDownCapture={handleUnpaidKeyDownCapture}
      >
        {/* Sidebar */}
        <Sidebar />

        {/* Mobile Sidebar Backdrop Overlay */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sidebar-backdrop"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close sidebar"
            />
          )}
        </AnimatePresence>

        {/* Main Section */}
        <div className="main-wrapper">
          <Topbar />
          {planLimits.hasMyDay && <FocusStatus />}
          <motion.main
            key={pathname || 'main'}
            initial={{ opacity: 0.96 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
            className={`main-content ${isOrdisPage ? 'main-content-ordis' : ''}`}
          >
            {children}
          </motion.main>
        </div>
      </div>

      {/* Slide-over Drawers & Overlays */}
      <NotificationPanel />
      <ProfilePanel />
      <CommandPalette />

      {/* Dialog Modals */}
      <TaskModal />
      <ProjectModal />
      <MeetingModal />
      <EventModal />
      <MemberModal />
      <MeetingNotesModal />
      <InviteModal />
      <GenericModal />
      <RedeemCodeModal />
      <WorkspaceSetupModal />
      <PricingPopupModal />

      {/* Toast Notifications */}
      <ToastContainer />
      {planLimits.hasMyDay && <MyDayTray />}
    </div>
  );
}
