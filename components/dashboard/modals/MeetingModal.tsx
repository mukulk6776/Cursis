'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Copy, Sparkles } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { MeetingPlatform } from '@/lib/dashboard/types';
import {
  detectMeetingPlatform,
  generateInstantMeetingUrl,
  isGoogleMeetUrl,
  normalizeMeetingUrl,
} from '@/lib/meetings/links';
import {
  buildGoogleCalendarRedirectUrl,
  disconnectGoogleCalendar,
  fetchGoogleCalendarStatus,
  generateOrConnectGoogleMeetLink,
  type GoogleCalendarClientStatus,
} from '@/lib/meetings/google-client';

const PROVIDER_CREATE_LINKS: Partial<Record<MeetingPlatform, { label: string; href: string }>> = {
  google_meet: { label: 'Open Google Meet to create a link', href: 'https://meet.google.com/new' },
  zoom: { label: 'Open Zoom to create a link', href: 'https://zoom.us/start/videomeeting' },
  teams: { label: 'Open Teams to create a link', href: 'https://teams.microsoft.com/l/meetup-join/instant' },
};

export default function MeetingModal() {
  const { activeModal, activeWorkspaceId, closeModal, addMeeting, projects, employees, meetingCalendarSettings, user, showToast } = useDashboard();

  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<MeetingPlatform>(meetingCalendarSettings?.defaultPlatform || 'google_meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('11:00');
  const [duration, setDuration] = useState<number>(meetingCalendarSettings?.defaultDuration || 30);
  const [project, setProject] = useState(projects[0]?.id || '');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>(user?.id ? [user.id] : []);
  const [agenda, setAgenda] = useState('');
  const [notes, setNotes] = useState('');
  const [gcalStatus, setGcalStatus] = useState<GoogleCalendarClientStatus>({
    configured: false,
    connected: false,
    googleEmail: null,
  });
  const [generatingMeetLink, setGeneratingMeetLink] = useState(false);
  const [allowDirectConnect, setAllowDirectConnect] = useState(false);

  useEffect(() => {
    if (activeModal !== 'meeting-modal') return;
    setName('');
    setPlatform(meetingCalendarSettings?.defaultPlatform || 'google_meet');
    setMeetingUrl('');
    setUrlError('');
    setDate(new Date().toISOString().split('T')[0]);
    setTime('11:00');
    setDuration(meetingCalendarSettings?.defaultDuration || 30);
    setProject(projects[0]?.id || '');
    setSelectedParticipants(user?.id ? [user.id] : []);
    setAgenda('');
    setNotes('');
    setGeneratingMeetLink(false);
    setAllowDirectConnect(false);

    let cancelled = false;
    fetchGoogleCalendarStatus(activeWorkspaceId).then((status) => {
      if (!cancelled) setGcalStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [activeModal, activeWorkspaceId]);

  if (activeModal !== 'meeting-modal') return null;

  // Never overwrite a user-pasted link when switching the platform dropdown.
  const handlePlatformChange = (newPlatform: MeetingPlatform) => {
    setPlatform(newPlatform);
  };

  const handleMeetingUrlChange = (value: string) => {
    setMeetingUrl(value);
    if (urlError) setUrlError('');
    const detected = detectMeetingPlatform(value);
    if (detected && detected !== 'other') {
      setPlatform(detected);
    }
  };

  const handleGenerateLink = async () => {
    if (platform === 'other') {
      const generated = generateInstantMeetingUrl(name);
      setMeetingUrl(generated);
      setPlatform('other');
      setUrlError('');
      showToast('Generated instant video room link');
      return;
    }

    if (platform !== 'google_meet') return;

    setGeneratingMeetLink(true);
    setUrlError('');
    try {
      const res = await generateOrConnectGoogleMeetLink({
        title: name.trim() || 'Cursis Team Sync',
        date,
        time,
        durationMinutes: Number(duration) || 30,
        agenda: agenda.trim(),
        workspaceId: activeWorkspaceId,
        currentStatus: gcalStatus,
      });

      if (res.status) {
        setGcalStatus(res.status);
      }

      if (!res.ok || !res.meetingUrl) {
        const errMsg = res.error || 'Could not generate Google Meet link.';
        setAllowDirectConnect(
          res.code === 'POPUP_BLOCKED' ||
          res.code === 'POPUP_NAVIGATION_FAILED' ||
          res.code === 'OAUTH_CANCELED' ||
          res.code === 'OAUTH_TIMEOUT'
        );
        setUrlError(errMsg);
        showToast(errMsg);
        return;
      }

      setAllowDirectConnect(false);
      setMeetingUrl(res.meetingUrl);
      setPlatform('google_meet');
      setUrlError('');
      showToast('Generated Google Meet link');
    } finally {
      setGeneratingMeetLink(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    const ok = await disconnectGoogleCalendar(activeWorkspaceId);
    if (ok) {
      setGcalStatus((prev) => ({ ...prev, connected: false, googleEmail: null }));
      showToast('Disconnected Google Calendar');
    }
  };

  const handleCopyLink = async () => {
    const normalized = normalizeMeetingUrl(meetingUrl);
    if (!normalized) return;
    try {
      await navigator.clipboard?.writeText(normalized);
      showToast('Meeting link copied to clipboard');
    } catch {
      showToast('Could not copy meeting link');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const rawUrl = meetingUrl.trim();
    if (!rawUrl) {
      setUrlError('Paste a meeting link or click Generate Link.');
      showToast('Please paste a meeting link or click Generate Link');
      return;
    }

    const normalizedUrl = normalizeMeetingUrl(rawUrl);
    if (!normalizedUrl) {
      setUrlError('Enter a valid meeting URL (for example, https://meet.google.com/abc-defg-hij).');
      showToast('Please enter a valid meeting link');
      return;
    }

    const detectedPlatform = detectMeetingPlatform(normalizedUrl);
    const resolvedPlatform =
      detectedPlatform && detectedPlatform !== 'other'
        ? detectedPlatform
        : (normalizedUrl.includes('meet.jit.si') ? 'other' : platform);

    addMeeting({
      name: name.trim(),
      platform: resolvedPlatform,
      meetingUrl: normalizedUrl,
      date,
      time,
      duration: Number(duration),
      durationMinutes: Number(duration),
      project: project || null,
      participants: selectedParticipants.length > 0 ? selectedParticipants : (user?.id ? [user.id] : []),
      hostId: user?.id,
      hostName: user?.name,
      agenda: agenda.trim(),
      notes: notes.trim(),
    });

    closeModal();
  };

  const providerHelper = PROVIDER_CREATE_LINKS[platform];
  const normalizedPreview = normalizeMeetingUrl(meetingUrl);

  return (
    <div
      className="modal-overlay active"
      id="meeting-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meeting-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="modal" style={{ maxWidth: '560px' }}>
        <div className="modal-header">
          <span className="modal-title" id="meeting-modal-title">Schedule Meeting</span>
          <button type="button" className="modal-close" onClick={closeModal} aria-label="Close modal">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Meeting Title */}
            <div className="input-group">
              <label className="input-label" htmlFor="meeting-title">Meeting Title</label>
              <input
                id="meeting-title"
                className="input"
                placeholder="e.g. Sprint Architecture Sync"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            {/* Platform */}
            <div className="input-group">
              <label className="input-label" htmlFor="meeting-platform">Platform</label>
              <select
                id="meeting-platform"
                className="input select"
                value={platform}
                onChange={(e) => handlePlatformChange(e.target.value as MeetingPlatform)}
              >
                <option value="google_meet">Google Meet</option>
                <option value="zoom">Zoom</option>
                <option value="teams">Microsoft Teams</option>
                <option value="other">Instant Video Room (Jitsi)</option>
              </select>
            </div>

            {/* Meeting Link (Paste or Generate) */}
            <div className="input-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                <label className="input-label" htmlFor="meeting-url" style={{ marginBottom: 0 }}>
                  Meeting Link
                </label>
                {(platform === 'google_meet' || platform === 'other') && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleGenerateLink}
                    disabled={generatingMeetLink}
                    style={{
                      fontSize: '12px',
                      padding: '4px 10px',
                      height: '28px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontWeight: 700,
                    }}
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    {platform === 'google_meet'
                      ? generatingMeetLink
                        ? 'Generating...'
                        : gcalStatus.configured && !gcalStatus.connected
                        ? 'Connect & Generate Meet Link'
                        : isGoogleMeetUrl(meetingUrl)
                        ? 'Regenerate Meet Link'
                        : 'Generate Meet Link'
                      : meetingUrl.includes('meet.jit.si')
                      ? 'Regenerate Room'
                      : 'Generate Room'}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  id="meeting-url"
                  className="input"
                  type="text"
                  inputMode="url"
                  placeholder="Paste Google Meet, Zoom, Teams link, or click Generate Link"
                  value={meetingUrl}
                  onChange={(e) => handleMeetingUrlChange(e.target.value)}
                  onBlur={() => {
                    const normalized = normalizeMeetingUrl(meetingUrl);
                    if (normalized && normalized !== meetingUrl.trim()) {
                      setMeetingUrl(normalized);
                    }
                  }}
                  aria-invalid={Boolean(urlError)}
                  style={{ flex: 1 }}
                />
                {normalizedPreview && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleCopyLink}
                    title="Copy meeting link"
                    aria-label="Copy meeting link"
                    style={{ height: '38px', padding: '0 10px', flexShrink: 0 }}
                  >
                    <Copy size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
              {urlError ? (
                <div style={{ fontSize: '12px', color: 'var(--c-error)', marginTop: '6px', fontWeight: 600 }}>
                  {urlError}
                  {platform === 'google_meet' && (allowDirectConnect || gcalStatus.configured) && (
                    <div style={{ marginTop: '6px', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {allowDirectConnect && (
                        <a
                          href={buildGoogleCalendarRedirectUrl(activeWorkspaceId)}
                          style={{ color: 'var(--text-primary)', fontWeight: 700, textDecoration: 'underline', fontSize: '11.5px' }}
                        >
                          Connect Google Calendar in this tab instead →
                        </a>
                      )}
                      {providerHelper && (
                        <a
                          href={providerHelper.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--c-brand-text)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px', textDecoration: 'underline', fontSize: '11.5px' }}
                        >
                          {providerHelper.label} <ArrowUpRight size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                  {platform !== 'google_meet' && providerHelper && (
                    <div style={{ marginTop: '4px' }}>
                      <a
                        href={providerHelper.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--c-brand-text)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px', textDecoration: 'underline', fontSize: '11.5px' }}
                      >
                        {providerHelper.label} <ArrowUpRight size={12} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                  <span>
                    {platform === 'google_meet' && gcalStatus.connected ? (
                      <>
                        Google Calendar connected{gcalStatus.googleEmail ? ` (${gcalStatus.googleEmail})` : ''} ·{' '}
                        <button
                          type="button"
                          onClick={handleDisconnectGoogle}
                          style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-secondary)', textDecoration: 'underline', cursor: 'pointer', fontSize: 'inherit' }}
                        >
                          Disconnect
                        </button>
                      </>
                    ) : platform === 'google_meet' && gcalStatus.configured ? (
                      'Allow Google Calendar once on your active Google account — no extra sign-in needed later.'
                    ) : (
                      'Your pasted link is preserved exactly.'
                    )}
                  </span>
                  {providerHelper && (
                    <a
                      href={providerHelper.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--c-brand-text)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px', textDecoration: 'underline' }}
                    >
                      {providerHelper.label} <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-4)' }}>
              {/* Date */}
              <div className="input-group">
                <label className="input-label" htmlFor="meeting-date">Date</label>
                <input
                  id="meeting-date"
                  className="input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              {/* Time */}
              <div className="input-group">
                <label className="input-label" htmlFor="meeting-time">Time</label>
                <input
                  id="meeting-time"
                  className="input"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                />
              </div>

              {/* Duration */}
              <div className="input-group">
                <label className="input-label" htmlFor="meeting-duration">Duration</label>
                <select
                  id="meeting-duration"
                  className="input select"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                >
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={90}>90 minutes</option>
                </select>
              </div>
            </div>

            {/* Project */}
            <div className="input-group">
              <label className="input-label" htmlFor="meeting-project">Linked Project</label>
              <select
                id="meeting-project"
                className="input select"
                value={project}
                onChange={(e) => setProject(e.target.value)}
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon} {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Participants */}
            <div className="input-group">
              <label className="input-label">Participants &amp; Attendees</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                {employees.map((emp) => {
                  const isSelected = selectedParticipants.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      className="tag"
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'var(--c-brand)' : 'var(--c-gray-200)',
                        color: isSelected ? 'white' : 'var(--text-secondary)',
                      }}
                      onClick={() => {
                        setSelectedParticipants((prev) =>
                          isSelected ? prev.filter((id) => id !== emp.id) : [...prev, emp.id]
                        );
                      }}
                    >
                      {emp.name} {isSelected ? '' : '+'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Agenda */}
            <div className="input-group">
              <label className="input-label" htmlFor="meeting-agenda">Agenda &amp; Discussion Points</label>
              <textarea
                id="meeting-agenda"
                className="input textarea"
                placeholder="Key items to discuss and align on..."
                rows={2}
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
              />
            </div>

            {/* Preparation Notes */}
            <div className="input-group">
              <label className="input-label" htmlFor="meeting-notes">Preparation Notes / Documents Link (Optional)</label>
              <textarea
                id="meeting-notes"
                className="input textarea"
                placeholder="Add links to specs, tickets, or reference docs..."
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={closeModal}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Schedule Meeting
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
