'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { Meeting, MeetingPlatform } from '@/lib/dashboard/types';
import { formatDate } from '@/lib/dashboard/data';
import EmptyState from '@/components/dashboard/EmptyState';
import {
  generateInstantMeetingUrl,
  getMeetingPlatformLabel,
  normalizeMeetingUrl,
} from '@/lib/meetings/links';
import {
  fetchGoogleCalendarStatus,
  generateOrConnectGoogleMeetLink,
  type GoogleCalendarClientStatus,
} from '@/lib/meetings/google-client';

export default function MeetingsPage() {
  const {
    meetings,
    employees,
    projects,
    activeWorkspaceId,
    openModal,
    openMeetingNotes,
    updateMeeting,
    deleteMeeting,
    showToast,
    hasPaidAccess,
    openPricingModal,
  } = useDashboard();

  const [currentTab, setCurrentTab] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [generatingCardId, setGeneratingCardId] = useState<string | null>(null);
  const [gcalStatus, setGcalStatus] = useState<GoogleCalendarClientStatus>({
    configured: false,
    connected: false,
    googleEmail: null,
  });

  useEffect(() => {
    let cancelled = false;
    fetchGoogleCalendarStatus(activeWorkspaceId).then((status) => {
      if (!cancelled) setGcalStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId]);

  const filteredMeetings = meetings.filter((m) => {
    const isCompleted = m.status === 'completed';
    if (currentTab === 'upcoming' && isCompleted) return false;
    if (currentTab === 'completed' && !isCompleted) return false;

    if (platformFilter !== 'all' && (m.platform || 'google_meet') !== platformFilter) {
      return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const title = (m.name || m.title || '').toLowerCase();
    const agenda = (m.agenda || '').toLowerCase();
    const notes = (m.notes || '').toLowerCase();
    return title.includes(q) || agenda.includes(q) || notes.includes(q);
  });

  const getEmployee = (id: string) => employees.find((e) => e.id === id);
  const getProject = (id?: string | null) => (id ? projects.find((p) => p.id === id) : null);

  const copyMeetingLink = (url: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      showToast('Meeting link copied to clipboard');
    }
  };

  const toggleComplete = (m: Meeting) => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    const nextStatus = m.status === 'completed' ? 'scheduled' : 'completed';
    void updateMeeting(m.id, { status: nextStatus });
  };

  const getPlatformMeta = (platform?: MeetingPlatform, url?: string) => ({
    label: getMeetingPlatformLabel(platform, url),
  });

  return (
    <div className="page active" id="page-meetings" style={{ maxWidth: '1080px', margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 'var(--sp-4)',
          gap: 'var(--sp-3)',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              Meetings
            </h1>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '4px',
                background: 'var(--c-surface)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                textTransform: 'uppercase',
              }}
            >
              {meetings.length} syncs
            </span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
            Coordinate video conferences, 1:1 syncs, and team planning sessions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            style={{ fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            Open Meet <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openModal('meeting-modal')}
            style={{ fontWeight: 700 }}
          >
            + Schedule Meeting
          </button>
        </div>
      </div>

      {/* Control Bar: Tabs, Search, and Platform Filter */}
      <div
        className="card"
        style={{
          padding: '12px 16px',
          marginBottom: 'var(--sp-4)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          background: 'var(--surface-card)',
        }}
      >
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${currentTab === 'upcoming' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            style={{ fontSize: '12px', padding: '4px 12px', height: '30px', fontWeight: currentTab === 'upcoming' ? 600 : 500 }}
            onClick={() => setCurrentTab('upcoming')}
          >
            Upcoming ({meetings.filter((m) => m.status !== 'completed').length})
          </button>
          <button
            type="button"
            className={`btn ${currentTab === 'completed' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            style={{ fontSize: '12px', padding: '4px 12px', height: '30px', fontWeight: currentTab === 'completed' ? 600 : 500 }}
            onClick={() => setCurrentTab('completed')}
          >
            Completed ({meetings.filter((m) => m.status === 'completed').length})
          </button>
          <button
            type="button"
            className={`btn ${currentTab === 'all' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            style={{ fontSize: '12px', padding: '4px 12px', height: '30px', fontWeight: currentTab === 'all' ? 600 : 500 }}
            onClick={() => setCurrentTab('all')}
          >
            All ({meetings.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            className="input select"
            style={{ height: '32px', fontSize: '12px', padding: '0 8px', border: '1px solid var(--border-color)', borderRadius: '6px' }}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
          >
            <option value="all">All Platforms</option>
            <option value="google_meet">Google Meet</option>
            <option value="zoom">Zoom</option>
            <option value="teams">Microsoft Teams</option>
            <option value="other">Instant Room / Other</option>
          </select>

          <input
            type="text"
            className="input"
            placeholder="Search meetings..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '180px', height: '32px', fontSize: '12px', padding: '0 10px', border: '1px solid var(--border-color)', borderRadius: '6px' }}
          />
        </div>
      </div>

      {/* Meetings Grid / List */}
      {filteredMeetings.length === 0 ? (
        <EmptyState
          title={meetings.length === 0 ? 'No meetings scheduled' : 'No matching meetings found'}
          description={
            meetings.length === 0
              ? 'Schedule a conference call or 1:1 sync with Google Meet, Zoom, or Teams to collaborate with team members.'
              : 'No meetings match your search query or filter. Try clearing filters.'
          }
          actionLabel={meetings.length === 0 ? '+ Schedule Meeting' : 'Clear Filters'}
          onAction={
            meetings.length === 0
              ? () => openModal('meeting-modal')
              : () => { setSearchQuery(''); setPlatformFilter('all'); setCurrentTab('all'); }
          }
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '12px' }}>
          {filteredMeetings.map((m) => {
            const meetingUrl = normalizeMeetingUrl(m.meetingUrl);
            const platformMeta = getPlatformMeta(m.platform, meetingUrl);
            const linkedProject = getProject(m.project || m.projectId);
            const isCompleted = m.status === 'completed';

            return (
              <div
                key={m.id}
                className="card"
                style={{
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: isCompleted ? 0.75 : 1,
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  background: 'var(--surface-card)',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: 'rgba(255, 85, 0, 0.08)',
                        color: 'var(--c-brand-text)',
                        border: '1px solid rgba(255, 85, 0, 0.2)',
                        textTransform: 'uppercase',
                      }}
                    >
                      {platformMeta.label}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {formatDate(m.date)} · {m.time} ({m.duration} min)
                    </span>
                  </div>

                  <h3 style={{ margin: '0 0 6px 0', fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {m.name || m.title}
                  </h3>

                  {linkedProject && (
                    <div style={{ marginBottom: '6px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          color: 'var(--text-secondary)',
                          background: 'var(--c-surface)',
                          border: '1px solid var(--border-color)',
                          padding: '1px 6px',
                          borderRadius: '4px',
                        }}
                      >
                        {linkedProject.name}
                      </span>
                    </div>
                  )}

                  {m.agenda && (
                    <p
                      style={{
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        margin: '0 0 10px 0',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {m.agenda}
                    </p>
                  )}

                  {/* Attendees */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {(m.participants || m.attendees || ['u1']).map((pId) => {
                      const emp = getEmployee(pId);
                      return (
                        <div
                          key={pId}
                          className="avatar avatar-xs"
                          style={{ background: emp?.color || '#FF5500', fontSize: '9px', width: '20px', height: '20px' }}
                          title={emp?.name || pId}
                        >
                          {emp?.initials || 'U'}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bottom Row: Actions */}
                <div
                  style={{
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {meetingUrl ? (
                      <>
                        <a
                          href={meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-sm"
                          style={{
                            flex: 1,
                            textDecoration: 'none',
                            textAlign: 'center',
                            fontWeight: 700,
                            fontSize: '12px',
                            height: '30px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                          }}
                          title={meetingUrl}
                        >
                          Join Meeting <ArrowUpRight size={13} aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '11px', padding: '0 8px', height: '30px' }}
                          onClick={() => copyMeetingLink(meetingUrl)}
                        >
                          Copy Link
                        </button>
                      </>
                    ) : m.platform === 'other' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{
                          flex: 1,
                          fontWeight: 700,
                          fontSize: '12px',
                          height: '30px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                        onClick={() => {
                          if (!hasPaidAccess) {
                            openPricingModal();
                            return;
                          }
                          const generated = generateInstantMeetingUrl(m.name || m.title);
                          void updateMeeting(m.id, { meetingUrl: generated, platform: 'other' });
                        }}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        Generate Room
                      </button>
                    ) : (m.platform || 'google_meet') === 'google_meet' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={generatingCardId === m.id}
                        style={{
                          flex: 1,
                          fontWeight: 700,
                          fontSize: '12px',
                          height: '30px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                        onClick={async () => {
                          if (!hasPaidAccess) {
                            openPricingModal();
                            return;
                          }
                          setGeneratingCardId(m.id);
                          try {
                            const res = await generateOrConnectGoogleMeetLink({
                              title: m.name || m.title,
                              date: m.date,
                              time: m.time,
                              durationMinutes: m.duration || m.durationMinutes || 30,
                              agenda: m.agenda,
                              workspaceId: activeWorkspaceId,
                              currentStatus: gcalStatus,
                            });
                            if (res.status) setGcalStatus(res.status);
                            if (!res.ok || !res.meetingUrl) {
                              showToast(res.error || 'Could not generate Google Meet link.');
                              return;
                            }
                            void updateMeeting(m.id, { meetingUrl: res.meetingUrl, platform: 'google_meet' });
                          } finally {
                            setGeneratingCardId(null);
                          }
                        }}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        {generatingCardId === m.id
                          ? 'Generating...'
                          : gcalStatus.configured && !gcalStatus.connected
                          ? 'Connect & Generate Meet Link'
                          : 'Generate Meet Link'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{
                          flex: 1,
                          fontWeight: 700,
                          fontSize: '12px',
                          height: '30px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                        onClick={() => openMeetingNotes(m)}
                      >
                        No meeting link set — View Details
                      </button>
                    )}
                  </div>
                  {meetingUrl && (
                    <div
                      style={{
                        fontSize: '11px',
                        color: 'var(--text-tertiary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={meetingUrl}
                    >
                      {meetingUrl}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}>
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--c-brand-text)',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0,
                      }}
                      onClick={() => openMeetingNotes(m)}
                    >
                      Notes &amp; Details →
                    </button>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        style={{
                          height: '26px',
                          padding: '2px 10px',
                          fontSize: '11px',
                          fontWeight: 600,
                          borderRadius: '6px',
                          cursor: 'pointer',
                          background: isCompleted ? 'var(--surface-tertiary)' : 'var(--c-success-bg)',
                          color: isCompleted ? 'var(--text-secondary)' : 'var(--c-success)',
                          border: `1px solid ${isCompleted ? 'var(--border-color)' : 'var(--c-success)'}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s ease',
                        }}
                        onClick={() => toggleComplete(m)}
                      >
                        {isCompleted ? '↺ Reopen' : '✓ Mark Completed'}
                      </button>
                      <button
                        type="button"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--c-error)',
                          cursor: 'pointer',
                          fontWeight: 600,
                          padding: 0,
                        }}
                        onClick={() => {
                          if (!hasPaidAccess) {
                            openPricingModal();
                            return;
                          }
                          if (confirm(`Delete meeting "${m.name || m.title}"?`)) {
                            void deleteMeeting(m.id);
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
