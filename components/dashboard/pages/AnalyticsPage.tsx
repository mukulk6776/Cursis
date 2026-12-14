'use client';

import React, { useState } from 'react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';

export default function AnalyticsPage() {
  const { tasks, projects, employees, customCrm, showToast, hasPaidAccess, openPricingModal } = useDashboard();
  const [metricGroup, setMetricGroup] = useState('Task Completion Rate');
  const [timeHorizon, setTimeHorizon] = useState('Last 30 Days (Sprint Cycle)');
  const [deptScope, setDeptScope] = useState('All Organization');

  const [generatedReport, setGeneratedReport] = useState<string | null>(null);

  const completed = tasks.filter((t) => t.status === 'completed').length;


  const exportCsv = () => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    try {
      const rows = [
        ['Metric', 'Value', 'Scope', 'Time Horizon'],
        ['Total Tasks', String(tasks.length), deptScope, timeHorizon],
        ['Completed Tasks', String(completed), deptScope, timeHorizon],
        ['Overdue Tasks', String(overdue), deptScope, timeHorizon],
        ['Active Projects', String(projects.length), deptScope, timeHorizon],
        ['Average Progress', `${avgProgress}%`, deptScope, timeHorizon],
        ['Pipeline Value', `$${pipelineValue.toLocaleString()}`, deptScope, timeHorizon],
        [],
        ['Task Name', 'Status', 'Assignee', 'Deadline', 'Project'],
        ...tasks.map((t) => [
          `"${(t.name || '').replace(/"/g, '""')}"`,
          t.status,
          employees.find((e) => e.id === t.assignee)?.name || t.assignee || 'Unassigned',
          t.deadline || '',
          projects.find((p) => p.id === t.project)?.name || t.project || '',
        ]),
      ];
      const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `cursis_analytics_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Analytics CSV report downloaded');
    } catch {
      showToast('Failed to export CSV');
    }
  };

  const exportPdf = () => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const savePreset = () => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    const preset = { metricGroup, timeHorizon, deptScope, savedAt: new Date().toISOString() };
    try {
      const existingRaw = localStorage.getItem('cursis_analytics_presets');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      existing.push(preset);
      localStorage.setItem('cursis_analytics_presets', JSON.stringify(existing));
    } catch {}
    showToast(`Preset saved for ${metricGroup}`);
  };

  const generateReport = () => {
    if (!hasPaidAccess) {
      openPricingModal();
      return;
    }
    const summary = `${metricGroup} analysis over ${timeHorizon} for ${deptScope}: ${completed} tasks completed out of ${tasks.length} tracked. Pipeline value at $${pipelineValue.toLocaleString()}.`;
    setGeneratedReport(summary);
    showToast(`Report generated for ${metricGroup}`);
  };
  const overdue = tasks.filter(
    (t) => t.status !== 'completed' && t.deadline && new Date(t.deadline).getTime() < Date.now()
  ).length;
  const avgProgress =
    projects.length > 0
      ? Math.round(projects.reduce((a, p) => a + p.progress, 0) / projects.length)
      : 0;

  const deals = customCrm.deals || [];
  const pipelineValue = deals.reduce(
    (sum: number, d: any) => sum + parseInt(String(d?.value || '0').replace(/[^0-9]/g, '') || '0', 10),
    0
  );

  const workload = employees.slice(0, 8).map((emp) => ({
    name: emp.name.split(' ')[0],
    tasks: tasks.filter((t) => t.assignee === emp.id && t.status !== 'completed').length,
    color: emp.color,
  }));
  const maxTasks = Math.max(...workload.map((w) => w.tasks), 1);

  return (
    <div className="page active" id="page-analytics" style={{ maxWidth: '1080px', margin: '0 auto' }}>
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
              Analytics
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
              Live Telemetry
            </span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
            Sprint velocity, workload capacity, and project progress metrics.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={exportPdf}
            style={{ fontWeight: 600 }}
          >
            Export PDF
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={exportCsv}
            style={{ fontWeight: 600 }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Top 3 Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div
          className="card"
          style={{
            padding: '16px 18px',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--surface-card)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
            Completion Rate
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, margin: '4px 0', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            {tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0}%
          </div>
          <div style={{ fontSize: '12px', color: 'var(--c-success)', fontWeight: 600 }}>
            {completed} tasks completed
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '16px 18px',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--surface-card)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
            Overdue Tasks
          </div>
          <div
            style={{
              fontSize: '24px',
              fontWeight: 800,
              margin: '4px 0',
              color: overdue > 0 ? '#dc2626' : 'var(--text-primary)',
              letterSpacing: '-0.02em',
            }}
          >
            {overdue}
          </div>
          <div
            style={{
              fontSize: '12px',
              color: overdue > 0 ? '#dc2626' : 'var(--text-secondary)',
              fontWeight: 600,
            }}
          >
            {overdue > 0 ? 'Requires attention' : 'Zero overdue items'}
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '16px 18px',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            background: 'var(--surface-card)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
            Project Progress
          </div>
          <div style={{ fontSize: '24px', fontWeight: 800, margin: '4px 0', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            {avgProgress}%
          </div>
          <div style={{ fontSize: '12px', color: 'var(--c-brand-text)', fontWeight: 600 }}>
            {projects.filter((p) => p.status === 'In Progress').length} active projects
          </div>
        </div>
      </div>

      {/* Charts & Reports Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '16px',
        }}
      >
        {/* Executive Brief Card */}
        <div
          className="card"
          style={{
            gridColumn: '1 / -1',
            padding: '16px 20px',
            background: 'var(--surface-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '4px',
                  background: 'rgba(255, 85, 0, 0.08)',
                  color: 'var(--c-brand-text)',
                  border: '1px solid rgba(255, 85, 0, 0.2)',
                  textTransform: 'uppercase',
                }}
              >
                Performance Synthesis
              </span>
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                Operational Summary
              </span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              {projects.length > 0
                ? `${tasks.length} sprint items tracked across ${projects.length} active project${projects.length > 1 ? 's' : ''}. ${completed} completed (${tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0}% delivery rate).`
                : 'Workspace telemetry is active. Add tasks and projects to track real-time delivery and team workload.'}
            </div>
          </div>
        </div>

        {/* Chart 1: Team Workload */}
        <div className="card" style={{ padding: '18px 20px', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--surface-card)' }}>
          <div
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}
          >
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              Team Task Allocation
            </span>
            <span
              style={{
                fontSize: '10px',
                padding: '2px 6px',
                borderRadius: '4px',
                background: 'var(--c-surface)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              Active tasks
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              paddingBottom: '24px',
              minHeight: '160px',
              position: 'relative',
              gap: '8px',
            }}
          >
            {workload.map((w, idx) => (
              <div
                key={idx}
                style={{
                  height: `${Math.max((w.tasks / maxTasks) * 100, 15)}%`,
                  background: w.color || '#FF5500',
                  borderRadius: '4px 4px 0 0',
                  flex: 1,
                  position: 'relative',
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '-18px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  {w.tasks}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    bottom: '-20px',
                    fontSize: '11px',
                    whiteSpace: 'nowrap',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {w.name}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Project Delivery */}
        <div className="card" style={{ padding: '18px 20px', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--surface-card)' }}>
          <div
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}
          >
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              Project Completion
            </span>
            <span
              style={{
                fontSize: '10px',
                padding: '2px 6px',
                borderRadius: '4px',
                background: 'var(--c-surface)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              % Progress
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {projects.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: '12px', padding: '16px 0', textAlign: 'center' }}>No projects currently active.</div>
            ) : (
              projects.map((p) => (
                <div key={p.id}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '12px',
                      marginBottom: '4px',
                    }}
                  >
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</span>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{p.progress}%</span>
                  </div>
                  <div style={{ height: '6px', background: 'var(--c-surface)', border: '1px solid var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', background: p.color || '#10B981', width: `${p.progress}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Custom Report Builder Panel */}
        <div className="card" style={{ gridColumn: '1 / -1', padding: '18px 20px', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--surface-card)' }}>
          <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>Custom Report Builder</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 16px 0' }}>
            Configure analytical views across projects, categories, and timelines.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
            }}
          >
            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Metric Focus</label>
              <select
                className="input select"
                value={metricGroup}
                onChange={(e) => setMetricGroup(e.target.value)}
                style={{ width: '100%', height: '32px', fontSize: '12px', border: '1px solid var(--border-color)', borderRadius: '6px' }}
              >
                <option>Task Completion Rate</option>
                <option>Meeting Frequency &amp; Hours</option>
                <option>Client Pipeline Volume</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Time Horizon</label>
              <select
                className="input select"
                value={timeHorizon}
                onChange={(e) => setTimeHorizon(e.target.value)}
                style={{ width: '100%', height: '32px', fontSize: '12px', border: '1px solid var(--border-color)', borderRadius: '6px' }}
              >
                <option>Last 30 Days (Sprint Cycle)</option>
                <option>Last 7 Days</option>
                <option>Quarter to Date</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>Project Scope</label>
              <select
                className="input select"
                value={deptScope}
                onChange={(e) => setDeptScope(e.target.value)}
                style={{ width: '100%', height: '32px', fontSize: '12px', border: '1px solid var(--border-color)', borderRadius: '6px' }}
              >
                <option>All Projects</option>
                <option>Active Deliverables</option>
                <option>Completed Work</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={savePreset}
            >
              Save Preset
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={generateReport}
              style={{ fontWeight: 700 }}
            >
              Generate Report
            </button>
          </div>

          {generatedReport && (
            <div
              style={{
                marginTop: '16px',
                padding: '12px 16px',
                borderRadius: '6px',
                background: 'var(--c-brand-bg, #FFF3EB)',
                border: '1px solid var(--c-brand, #FF5500)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                lineHeight: 1.5,
              }}
            >
              <strong>Generated Report:</strong> {generatedReport}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
