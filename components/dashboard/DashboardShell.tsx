'use client';
import RecordSignupSource from './RecordSignupSource';
import MyDayTray, { FocusStatus } from './work/MyDayTray';

import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { motion, AnimatePresence } from 'motion/react';

// Core layout components
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ToastContainer from './ToastContainer';

const CommandPalette = dynamic(() => import('./CommandPalette'), { ssr: false });
const NotificationPanel = dynamic(() => import('./NotificationPanel'), { ssr: false });
const ProfilePanel = dynamic(() => import('./ProfilePanel'), { ssr: false });
const TaskModal = dynamic(() => import('./modals/TaskModal'), { ssr: false });
const ProjectModal = dynamic(() => import('./modals/ProjectModal'), { ssr: false });
const MeetingModal = dynamic(() => import('./modals/MeetingModal'), { ssr: false });
const EventModal = dynamic(() => import('./modals/EventModal'), { ssr: false });
const MemberModal = dynamic(() => import('./modals/MemberModal'), { ssr: false });
const MeetingNotesModal = dynamic(() => import('./modals/MeetingNotesModal'), { ssr: false });
const InviteModal = dynamic(() => import('./modals/InviteModal'), { ssr: false });
const GenericModal = dynamic(() => import('./modals/GenericModal'), { ssr: false });
const RedeemCodeModal = dynamic(() => import('./modals/RedeemCodeModal'), { ssr: false });
const WorkspaceSetupModal = dynamic(() => import('./modals/WorkspaceSetupModal'), { ssr: false });
const PricingPopupModal = dynamic(() => import('./modals/PricingPopupModal'), { ssr: false });
const OrdisFloatingDock = dynamic(() => import('./OrdisFloatingDock'), { ssr: false });

interface DashboardShellProps {
  children?: React.ReactNode;
}

export default function DashboardShell({ children }: DashboardShellProps) {
  const {
    mobileSidebarOpen,
    setMobileSidebarOpen,
    openModal,
    activeModal,
    planLimits,
    hasPaidAccess,
    pricingModalOpen,
    notificationsOpen,
    profilePanelEmployeeId,
    genericModal,
  } = useDashboard();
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

  return (
    <div className="cursis-dashboard-root">
      <RecordSignupSource />
      <div className="app">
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
      {notificationsOpen && <NotificationPanel />}
      {profilePanelEmployeeId && <ProfilePanel />}
      <CommandPalette />

      {/* Dialog Modals (lazy-loaded on demand) */}
      {activeModal === 'task-modal' && <TaskModal />}
      {activeModal === 'project-modal' && <ProjectModal />}
      {activeModal === 'meeting-modal' && <MeetingModal />}
      {activeModal === 'event-modal' && <EventModal />}
      {activeModal === 'member-modal' && <MemberModal />}
      {activeModal === 'meeting-notes-modal' && <MeetingNotesModal />}
      {activeModal === 'invite-modal' && <InviteModal />}
      {Boolean(genericModal) && <GenericModal />}
      {activeModal === 'redeem-code-modal' && <RedeemCodeModal />}
      {activeModal === 'workspace-setup-modal' && <WorkspaceSetupModal />}
      {pricingModalOpen && <PricingPopupModal />}

      {/* Toast Notifications */}
      <ToastContainer />
      {!isOrdisPage && <OrdisFloatingDock />}
      {planLimits.hasMyDay && <MyDayTray />}
    </div>
  );
}
