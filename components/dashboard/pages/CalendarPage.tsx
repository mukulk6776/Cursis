'use client';

import React, { useState, useEffect } from 'react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { Meeting } from '@/lib/dashboard/types';
import { generateInstantMeetingUrl, normalizeMeetingUrl } from '@/lib/meetings/links';
import {
  fetchGoogleCalendarStatus,
  requestGoogleMeetLink,
  type GoogleCalendarClientStatus,
} from '@/lib/meetings/google-client';

export default function CalendarPage() {
  const {
    meetings,
    addMeeting,
    tasks,
    projects,
    employees,
    orgSettings,
    openModal,
    activeModal,
    activeWorkspaceId,
    showToast,
    addAuditEntry,
    hasPaidAccess,
    openPricingModal,
  } = useDashboard();

  const [currentView, setCurrentView] = useState<'month' | 'week' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [filterType, setFilterType] = useState<'all' | 'events' | 'meetings' | 'tasks' | 'milestones'>('all');
  const [showSmartScheduler, setShowSmartScheduler] = useState(false);
  const [schedTopic, setSchedTopic] = useState('Technical Architecture Sync');
  const [selectedMeetingDetail, setSelectedMeetingDetail] = useState<Meeting | null>(null);
  const [savedEvents, setSavedEvents] = useState<any[]>([]);
  const [smartSlots, setSmartSlots] = useState<any[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedAttendeeIds, setSelectedAttendeeIds] = useState<string[]>([]);
  const [gcalStatus, setGcalStatus] = useState<GoogleCalendarClientStatus>({
    configured: false,
    connected: false,
    googleEmail: null,
  });

  useEffect(() => {
    if (!showSmartScheduler) return;
    let cancelled = false;
    fetchGoogleCalendarStatus(activeWorkspaceId).then((status) => {
      if (!cancelled) setGcalStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [showSmartScheduler, activeWorkspaceId]);

  useEffect(() => {
    if (selectedAttendeeIds.length === 0 && employees.length > 0) {
      setSelectedAttendeeIds(employees.slice(0, 3).map((e) => e.id));
    }
  }, [employees]);

  useEffect(() => {
    if (!showSmartScheduler) return;
    let cancelled = false;
    setLoadingSlots(true);
    const dateStr = currentDate.toISOString().split('T')[0];
    const attendeesParam = selectedAttendeeIds.length > 0 ? `&attendees=${encodeURIComponent(selectedAttendeeIds.join(','))}` : '';
    fetch(`/api/calendar/smart-slots?workspaceId=${encodeURIComponent(activeWorkspaceId || '')}&date=${dateStr}&duration=30${attendeesParam}`, {
      credentials: 'include',
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          if (Array.isArray(data.slots)) {
            setSmartSlots(data.slots);
          } else {
            setSmartSlots([]);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSmartSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showSmartScheduler, activeWorkspaceId, currentDate, selectedAttendeeIds]);

  useEffect(() => {
    let cancelled = false;
    setSavedEvents([]);
    const fetchEvents = async () => {
      try {
        const wsId = activeWorkspaceId || '';
        const res = await fetch(`/api/calendar/events?workspaceId=${encodeURIComponent(wsId)}`, {
          credentials: 'include',
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data.events)) {
            setSavedEvents(data.events);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Calendar events load error:', err);
        }
      }
    };
    fetchEvents();

    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId, activeModal]);

 const months = [
 'January', 'February', 'March', 'April', 'May', 'June',
 'July', 'August', 'September', 'October', 'November', 'December'
 ];

 const navigateDate = (direction: number) => {
 const next = new Date(currentDate);
 if (currentView === 'month') {
 next.setDate(1);
 next.setMonth(next.getMonth() + direction);
 } else if (currentView === 'week') {
 next.setDate(next.getDate() + direction * 7);
 } else {
 next.setDate(next.getDate() + direction);
 }
 setCurrentDate(next);
 };

 const goToToday = () => {
 setCurrentDate(new Date());
 };

 const getHeadingTitle = () => {
 if (currentView === 'month') {
 return `${months[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
 } else if (currentView === 'week') {
 const day = currentDate.getDay();
 const start = new Date(currentDate);
 start.setDate(start.getDate() - day);
 const end = new Date(start);
 end.setDate(end.getDate() + 6);
 return `${months[start.getMonth()]} ${start.getDate()} - ${months[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
 } else {
 return `${months[currentDate.getMonth()]} ${currentDate.getDate()}, ${currentDate.getFullYear()}`;
 }
 };

  // Compile Unified Events
  interface CalendarEvent {
    id: string;
    name: string;
    date: string;
    time?: string;
    type: 'meeting' | 'task' | 'milestone' | 'event';
    color: string;
    raw?: any;
  }

  const formatTimeInTimezone = (isoString?: string, defaultTime = '10:00') => {
    if (!isoString) return defaultTime;
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return defaultTime;
      return new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: orgSettings?.timezone || 'UTC',
      }).format(d);
    } catch {
      return defaultTime;
    }
  };

  const allEvents: CalendarEvent[] = [];

  if (filterType === 'all' || filterType === 'events' || filterType === 'milestones') {
    savedEvents.forEach((ev) => {
      const isMilestone = ev.category === 'milestone';
      if (filterType === 'milestones' && !isMilestone) return;
      if (filterType === 'events' && isMilestone) return;
      allEvents.push({
        id: ev.id,
        name: ev.title || 'Event',
        date: ev.startTime ? ev.startTime.split('T')[0] : (ev.date || ''),
        time: formatTimeInTimezone(ev.startTime, ev.time || '10:00'),
        type: isMilestone ? 'milestone' : 'event',
        color: 'var(--text-primary)',
        raw: ev,
      });
    });
  }

  if (filterType === 'all' || filterType === 'meetings') {
    meetings.forEach((m) => {
      allEvents.push({
        id: m.id,
        name: m.name,
        date: m.date,
        time: m.time,
        type: 'meeting',
        color: 'var(--c-brand, #FF5500)',
        raw: m,
      });
    });
  }

  if (filterType === 'all' || filterType === 'tasks') {
    tasks.forEach((t) => {
      if (t.deadline) {
        allEvents.push({
          id: t.id,
          name: t.name,
          date: t.deadline,
          time: '23:59',
          type: 'task',
          color: 'var(--c-warning)',
          raw: t,
        });
      }
    });
  }

  if (filterType === 'all' || filterType === 'milestones') {
    projects.forEach((p) => {
      if (p.milestones) {
        p.milestones.forEach((ms, idx) => {
          allEvents.push({
            id: `ms_${p.id}_${idx}`,
            name: `${p.name}: ${ms.name}`,
            date: ms.date,
            type: 'milestone',
            color: 'var(--c-purple)',
            raw: ms,
          });
        });
      }
    });
  }

  const bookSlot = async (slot: any) => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    const timeStr = typeof slot === 'string'
      ? (slot.includes('15:30') ? '15:30' : '11:00')
      : (slot.time || '11:00');
    const dateStr = typeof slot === 'string'
      ? (slot.includes('Tomorrow') ? new Date(Date.now() + 86400000).toISOString().split('T')[0] : new Date().toISOString().split('T')[0])
      : (slot.date || currentDate.toISOString().split('T')[0]);
    const duration = typeof slot === 'object' && slot.duration ? slot.duration : 30;
    const topic = schedTopic || 'AI Scheduled Meeting';
    const agenda = `Optimal slot booked via ORDIS AI Smart Scheduler for "${topic}".`;

    let resolvedPlatform: Meeting['platform'] = 'other';
    let resolvedUrl = '';
    if (gcalStatus.connected) {
      const gcalRes = await requestGoogleMeetLink({
        title: topic,
        date: dateStr,
        time: timeStr,
        durationMinutes: duration,
        agenda,
        workspaceId: activeWorkspaceId,
      });
      if (gcalRes.ok && gcalRes.meetingUrl) {
        resolvedPlatform = 'google_meet';
        resolvedUrl = gcalRes.meetingUrl;
      }
    }

    if (!resolvedUrl) {
      resolvedUrl = generateInstantMeetingUrl(topic);
    }

    const newM: Meeting = {
      id: 'm_' + Date.now(),
      name: topic,
      date: dateStr,
      time: timeStr,
      duration,
      durationMinutes: duration,
      participants: selectedAttendeeIds.length > 0 ? selectedAttendeeIds : employees.slice(0, 3).map((e) => e.id),
      project: projects[0]?.id || null,
      status: 'scheduled',
      platform: resolvedPlatform,
      meetingUrl: resolvedUrl,
      agenda,
      aiSummary: null,
      notes: '',
    };

 addMeeting(newM);
 addAuditEntry('ordis', 'meeting.auto_scheduled', schedTopic, `Scheduled for ${dateStr} at ${timeStr}`);
 showToast(`Slot booked! Meeting "${newM.name}" scheduled for ${dateStr} at ${timeStr}`);
 setShowSmartScheduler(false);
 };

 const displayedEvents = React.useMemo(() => {
 if (currentView === 'day') {
 const dayStr = currentDate.toISOString().split('T')[0];
 return allEvents.filter((ev) => ev.date === dayStr);
 }
 if (currentView === 'week') {
 const day = currentDate.getDay();
 const start = new Date(currentDate);
 start.setDate(start.getDate() - day);
 start.setHours(0, 0, 0, 0);
 const end = new Date(start);
 end.setDate(end.getDate() + 6);
 end.setHours(23, 59, 59, 999);
 const startStr = start.toISOString().split('T')[0];
 const endStr = end.toISOString().split('T')[0];
 return allEvents.filter((ev) => ev.date >= startStr && ev.date <= endStr);
 }
 return allEvents;
 }, [allEvents, currentView, currentDate]);

 // Month View Calculations
 const year = currentDate.getFullYear();
 const month = currentDate.getMonth();
 const firstDayOfWeek = new Date(year, month, 1).getDay();
 const daysInMonth = new Date(year, month + 1, 0).getDate();
 const prevDaysInMonth = new Date(year, month, 0).getDate();

 const calendarDays: Array<{ day: number; isCurrentMonth: boolean; dateStr: string }> = [];

 for (let i = firstDayOfWeek - 1; i >= 0; i--) {
 const d = prevDaysInMonth - i;
 const prevDate = new Date(year, month - 1, d);
 calendarDays.push({
 day: d,
 isCurrentMonth: false,
 dateStr: prevDate.toISOString().split('T')[0],
 });
 }

 for (let i = 1; i <= daysInMonth; i++) {
 const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
 calendarDays.push({
 day: i,
 isCurrentMonth: true,
 dateStr,
 });
 }

 const remainingCells = 35 - calendarDays.length > 0 ? 35 - calendarDays.length : 42 - calendarDays.length;
 for (let i = 1; i <= remainingCells; i++) {
 const nextDate = new Date(year, month + 1, i);
 calendarDays.push({
 day: i,
 isCurrentMonth: false,
 dateStr: nextDate.toISOString().split('T')[0],
 });
 }

 return (
 <div className="page active" id="page-calendar" style={{ display: 'block' }}>
 {/* Header */}
 <div className="page-header" style={{ marginBottom: 'var(--sp-4)' }}>
 <div>
 <h1 className="page-title">Calendar &amp; Scheduling</h1>
 </div>
        <div className="page-actions" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowSmartScheduler(true)}>
            AI Smart Schedule
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => openModal('meeting-modal')}>
            + Schedule Meeting
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => openModal('event-modal')}>
            + New Event
          </button>
        </div>
      </div>

      {/* Calendar Controls Bar */}
      <div
        className="card"
        style={{
          padding: 'var(--sp-3) var(--sp-4)',
          marginBottom: 'var(--sp-4)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--sp-3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigateDate(-1)}>
            ‹
          </button>
          <button className="btn btn-secondary btn-sm" onClick={goToToday}>
            Today
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => navigateDate(1)}>
            ›
          </button>
          <span style={{ fontSize: 'var(--fs-md)', fontWeight: 'var(--fw-bold)', marginLeft: 'var(--sp-2)' }}>
            {getHeadingTitle()}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
          {/* Filter by Type */}
          <div style={{ display: 'flex', gap: 'var(--sp-1)' }}>
            {(['all', 'events', 'meetings', 'tasks', 'milestones'] as const).map((f) => (
              <button
                key={f}
                className={`btn ${filterType === f ? 'btn-primary' : 'btn-ghost'} btn-sm`}
                style={{ fontSize: 'var(--fs-xs)', padding: '3px 8px', textTransform: 'capitalize' }}
                onClick={() => setFilterType(f)}
              >
                {f}
              </button>
            ))}
          </div>

 {/* View Switcher */}
 <div style={{ display: 'flex', gap: 'var(--sp-1)', borderLeft: '1px solid var(--c-gray-300)', paddingLeft: 'var(--sp-3)' }}>
 {(['month', 'week', 'day'] as const).map((v) => (
 <button
 key={v}
 className={`btn ${currentView === v ? 'btn-secondary' : 'btn-ghost'} btn-sm`}
 style={{
 fontSize: 'var(--fs-xs)',
 padding: '3px 10px',
 fontWeight: currentView === v ? 'var(--fw-bold)' : 'normal',
 textTransform: 'capitalize',
 }}
 onClick={() => setCurrentView(v)}
 >
 {v}
 </button>
 ))}
 </div>
 </div>
 </div>

 {/* Sync Status Pill & Legend */}
 <div
 style={{
 display: 'flex',
 alignItems: 'center',
 justifyContent: 'space-between',
 marginBottom: 'var(--sp-3)',
 fontSize: 'var(--fs-xs)',
 color: 'var(--text-tertiary)',
 flexWrap: 'wrap',
 gap: 'var(--sp-2)',
 }}
 >
 <div style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'center', flexWrap: 'wrap' }}>
 <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
 <span style={{ width: '8px', height: '8px', background: 'var(--c-brand)', display: 'inline-block' }} /> Meeting
 </span>
 <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
 <span style={{ width: '8px', height: '8px', background: 'var(--c-warning)', display: 'inline-block' }} /> Task Deadline
 </span>
 <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
 <span style={{ width: '8px', height: '8px', background: 'var(--c-purple)', display: 'inline-block' }} /> Milestone
 </span>
 <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
 <span className="badge badge-neutral" style={{ fontSize: '9px', padding: '0 4px' }}>
 GC
 </span>{' '}
 Google Calendar (Connect in Integrations)
 </span>
 </div>
 <div>All times in {orgSettings.timezone}</div>
 </div>

 {/* MONTH VIEW */}
 {currentView === 'month' && (
 <div
 className="calendar-grid"
 style={{
 display: 'grid',
 gridTemplateColumns: 'repeat(7, 1fr)',
 border: 'var(--border-width) solid var(--border-color)',
 background: 'var(--c-border)',
 gap: '1px',
 }}
 >
 {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
 <div
 key={d}
 style={{
 background: 'var(--c-surface)',
 padding: 'var(--sp-2)',
 textAlign: 'center',
 fontWeight: 'var(--fw-bold)',
 fontSize: 'var(--fs-xs)',
 }}
 >
 {d}
 </div>
 ))}

 {calendarDays.map((cd, idx) => {
 const dayEvents = allEvents.filter((ev) => ev.date === cd.dateStr);
 const isToday = cd.dateStr === new Date().toISOString().split('T')[0];

 return (
 <div
 key={idx}
 style={{
 background: cd.isCurrentMonth ? 'var(--surface-card)' : 'var(--surface-secondary)',
 minHeight: '105px',
 padding: '6px',
 display: 'flex',
 flexDirection: 'column',
 gap: '4px',
 opacity: cd.isCurrentMonth ? 1 : 0.45,
 }}
 >
 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
 <span
 style={{
 fontSize: '11px',
 fontWeight: isToday ? 'var(--fw-black)' : 'normal',
 color: isToday ? 'var(--c-brand)' : 'inherit',
 background: isToday ? 'var(--c-brand-bg)' : 'transparent',
 padding: isToday ? '1px 5px' : '0',
 }}
 >
 {cd.day}
 </span>
 {dayEvents.length > 0 && (
 <span style={{ fontSize: '9px', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
 {dayEvents.length}
 </span>
 )}
 </div>

 <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', overflowY: 'auto' }}>
 {dayEvents.slice(0, 3).map((ev) => (
 <div
 key={ev.id}
 style={{
 fontSize: '9px',
 fontWeight: 'var(--fw-bold)',
 padding: '2px 4px',
 background: `${ev.color}15`,
 borderLeft: `2px solid ${ev.color}`,
 whiteSpace: 'nowrap',
 overflow: 'hidden',
 textOverflow: 'ellipsis',
 cursor: 'pointer',
 }}
 onClick={() => {
 if (ev.type === 'meeting') {
 setSelectedMeetingDetail(ev.raw);
 } else {
 showToast(`${ev.type.toUpperCase()}: ${ev.name}`);
 }
 }}
 >
 {ev.time ? `${ev.time} ` : ''}
 {ev.name}
 </div>
 ))}
 {dayEvents.length > 3 && (
   <button
     type="button"
     style={{
       fontSize: '8px',
       color: 'var(--c-brand, #FF5500)',
       background: 'transparent',
       border: 'none',
       cursor: 'pointer',
       padding: '0',
       textAlign: 'left',
       fontWeight: 'bold',
     }}
     onClick={() => {
       setCurrentDate(new Date(cd.dateStr + 'T12:00:00'));
       setCurrentView('day');
     }}
     aria-label={`View ${dayEvents.length - 3} more events for ${cd.dateStr}`}
   >
     +{dayEvents.length - 3} more
   </button>
 )}
 </div>
 </div>
 );
 })}
 </div>
 )}

 {/* WEEK & DAY VIEWS */}
 {(currentView === 'week' || currentView === 'day') && (
 <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--sp-4)' }}>
 {/* Timetable */}
 <div className="card" style={{ padding: 'var(--sp-4)' }}>
 <h4 style={{ marginBottom: 'var(--sp-3)' }}>Schedule Timetable</h4>
 <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
 {displayedEvents.length === 0 ? (
 <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--fs-xs)', padding: 'var(--sp-2)' }}>
 No events scheduled for this {currentView}.
 </div>
 ) : (
 displayedEvents.map((ev) => (
 <div
 key={ev.id}
 style={{
 display: 'flex',
 alignItems: 'center',
 justifyContent: 'space-between',
 padding: 'var(--sp-2) var(--sp-3)',
 border: 'var(--border-width) solid var(--border-color)',
 background: 'var(--c-surface)',
 }}
 >
 <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
 <span style={{ width: '8px', height: '8px', background: ev.color, display: 'inline-block' }} />
 <span style={{ fontWeight: 'var(--fw-bold)', fontSize: 'var(--fs-sm)' }}>{ev.name}</span>
 <span className="badge badge-neutral" style={{ fontSize: '9px' }}>
 {ev.type}
 </span>
 </div>
 <div style={{ fontSize: 'var(--fs-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)' }}>
 {ev.date} {ev.time || ''}
 </div>
 </div>
 ))
 )}
 </div>
 </div>

 {/* Team Member Availability Panel */}
 <div className="card" style={{ padding: 'var(--sp-4)' }}>
 <h4 style={{ marginBottom: 'var(--sp-3)' }}>Team Live Availability</h4>
 <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
 {employees.slice(0, 6).map((e) => (
 <div
 key={e.id}
 style={{
 display: 'flex',
 alignItems: 'center',
 justifyContent: 'space-between',
 padding: 'var(--sp-2)',
 borderBottom: '1px solid var(--c-gray-100)',
 }}
 >
 <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
 <div className="avatar avatar-xs" style={{ background: e.color, fontSize: '9px' }}>
 {e.initials}
 </div>
 <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 'var(--fw-bold)' }}>{e.name}</span>
 </div>
 <span
 className={`badge badge-${
 e.status === 'online' ? 'success' : e.status === 'busy' ? 'warning' : 'neutral'
 }`}
 style={{ fontSize: '9px' }}
 >
 {e.status === 'online' ? 'Free' : e.status === 'busy' ? 'In Meeting' : 'Offline'}
 </span>
 </div>
 ))}
 </div>
 <button
 className="btn btn-secondary btn-sm"
 style={{ width: '100%', marginTop: 'var(--sp-3)', fontSize: 'var(--fs-xs)' }}
 onClick={() => setShowSmartScheduler(true)}
 >
 Find Common Free Slot
 </button>
 </div>
 </div>
 )}

 {/* AI Smart Scheduler Modal */}
 {showSmartScheduler && (
 <div
 className="modal-overlay active"
 id="smart-scheduler-modal"
 onClick={(e) => {
 if (e.target === e.currentTarget) setShowSmartScheduler(false);
 }}
 >
 <div className="modal" style={{ maxWidth: '620px' }}>
 <div className="modal-header">
 <div>
 <span className="modal-title">ORDIS AI Smart Scheduler</span>
 <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)', marginTop: '2px' }}>
 Finds optimal collision-free slots across participant calendars
 </div>
 </div>
 <button className="modal-close" onClick={() => setShowSmartScheduler(false)}>
 
 </button>
 </div>

 <div className="modal-body">
 <div className="input-group">
 <label className="input-label">Meeting Topic / Purpose</label>
 <input
 className="input"
 value={schedTopic}
 onChange={(e) => setSchedTopic(e.target.value)}
 placeholder="e.g. Technical Architecture Sync"
 />
 </div>

 <div className="input-group">
 <label className="input-label">Selected Participants</label>
 <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', marginTop: '4px' }}>
 {employees.slice(0, 8).map((e) => (
 <label
 key={e.id}
 style={{
 display: 'flex',
 alignItems: 'center',
 gap: '4px',
 background: 'var(--c-surface)',
 border: '1px solid var(--border-color)',
 padding: '2px 8px',
 fontSize: 'var(--fs-xs)',
 cursor: 'pointer',
 }}
 >
 <input
   type="checkbox"
   checked={selectedAttendeeIds.includes(e.id)}
   onChange={(ev) => {
     if (ev.target.checked) {
       setSelectedAttendeeIds((prev) => [...prev, e.id]);
     } else {
       setSelectedAttendeeIds((prev) => prev.filter((id) => id !== e.id));
     }
   }}
   style={{ width: '14px', height: '14px' }}
 />
 <span>{e.name.split(' ')[0]}</span>
 </label>
 ))}
 </div>
 </div>

 <div style={{ marginTop: 'var(--sp-4)' }}>
 <div
 style={{
 fontWeight: 'var(--fw-bold)',
 fontSize: 'var(--fs-xs)',
 color: 'var(--text-tertiary)',
 letterSpacing: 'var(--ls-wide)',
 marginBottom: 'var(--sp-2)',
 }}
 >
 AI RECOMMENDED TIME SLOTS
 </div>
 <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
 {loadingSlots ? (
 <div style={{ padding: 'var(--sp-3)', fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>
 Scanning participant schedules for real collision-free availability...
 </div>
 ) : smartSlots.length > 0 ? (
 smartSlots.map((slot, idx) => (
 <div
 key={idx}
 className="card"
 style={{
 padding: 'var(--sp-3)',
 background: idx === 0 ? 'var(--c-brand-bg)' : 'var(--c-surface)',
 border: `var(--border-width) solid ${idx === 0 ? 'var(--c-brand)' : 'var(--border-color)'}`,
 cursor: 'pointer',
 }}
 onClick={() => bookSlot(slot)}
 >
 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
 <span style={{ fontWeight: 'var(--fw-bold)', fontSize: 'var(--fs-sm)', color: idx === 0 ? 'var(--c-brand)' : 'var(--text-primary)' }}>
 {slot.label || `Slot ${idx + 1}: ${slot.date || ''} at ${slot.time || ''} (${slot.duration || 30} min)`}
 </span>
 <span className={`badge ${idx === 0 ? 'badge-success' : 'badge-neutral'}`} style={{ fontSize: '10px' }}>
 {slot.freePercent ? `${slot.freePercent}% Free` : 'Verified Free'}
 </span>
 </div>
 <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: '2px' }}>
 {slot.note || 'Zero schedule conflicts detected across active participants.'}
 </div>
 </div>
 ))
 ) : (
 <div style={{ padding: 'var(--sp-3)', fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)' }}>
 No open collision-free slots found for this date. Select another date or duration.
 </div>
 )}
 </div>
 </div>
 </div>

 <div className="modal-footer">
 <button className="btn btn-secondary" onClick={() => setShowSmartScheduler(false)}>
 Cancel
 </button>
 </div>
 </div>
 </div>
 )}

 {/* Meeting Detail Modal */}
 {selectedMeetingDetail && (
 <div
 className="modal-overlay active"
 onClick={(e) => {
 if (e.target === e.currentTarget) setSelectedMeetingDetail(null);
 }}
 >
 <div className="modal" style={{ maxWidth: '520px' }}>
 <div className="modal-header">
 <span className="modal-title">{selectedMeetingDetail.name}</span>
 <button className="modal-close" onClick={() => setSelectedMeetingDetail(null)} aria-label="Close"></button>
 </div>
 <div className="modal-body">
 <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', fontSize: 'var(--fs-sm)' }}>
 <div>
 <strong>Time:</strong> {selectedMeetingDetail.date} at {selectedMeetingDetail.time} ({selectedMeetingDetail.duration} min)
 </div>
 <div>
 <strong>Agenda:</strong> {selectedMeetingDetail.agenda || 'No agenda'}
 </div>
 <div>
 <strong>Participants:</strong>{' '}
 {selectedMeetingDetail.participants
 .map((id) => employees.find((e) => e.id === id)?.name)
 .filter(Boolean)
 .join(', ')}
 </div>
 {(() => {
   const detailUrl = normalizeMeetingUrl(selectedMeetingDetail.meetingUrl);
   if (!detailUrl) return null;
   return (
     <div style={{ marginTop: 'var(--sp-2)', paddingTop: 'var(--sp-2)', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
       <a
         href={detailUrl}
         target="_blank"
         rel="noopener noreferrer"
         style={{ color: 'var(--c-brand)', fontWeight: 600, fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '300px' }}
       >
         {detailUrl}
       </a>
       <div style={{ display: 'flex', gap: '6px' }}>
         <button
           type="button"
           className="btn btn-secondary btn-sm"
           onClick={() => {
             navigator.clipboard?.writeText(detailUrl);
             showToast('Meeting link copied to clipboard');
           }}
         >
           Copy Link
         </button>
         <a
           href={detailUrl}
           target="_blank"
           rel="noopener noreferrer"
           className="btn btn-primary btn-sm"
           style={{ textDecoration: 'none' }}
         >
           Join Call
         </a>
       </div>
     </div>
   );
 })()}
 </div>
 </div>
 <div className="modal-footer">
 <button className="btn btn-secondary" onClick={() => setSelectedMeetingDetail(null)}>
 Close
 </button>
 </div>
 </div>
 </div>
 )}
 </div>
 );
}
