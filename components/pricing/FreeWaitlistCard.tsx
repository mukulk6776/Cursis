'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

interface FreeWaitlistCardProps {
  defaultEmail?: string;
  source?: 'pricing_section' | 'dashboard_popup';
  compact?: boolean;
}

interface WaitlistStatusState {
  count: number;
  remaining: number;
  limit: number;
  full: boolean;
}

export default function FreeWaitlistCard({
  defaultEmail = '',
  source = 'pricing_section',
  compact = false,
}: FreeWaitlistCardProps) {
  const [status, setStatus] = useState<WaitlistStatusState>({
    count: 0,
    remaining: 300,
    limit: 300,
    full: false,
  });
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [joinedInfo, setJoinedInfo] = useState<{
    email: string;
    position?: number;
    alreadyJoined?: boolean;
  } | null>(null);

  useEffect(() => {
    if (defaultEmail && defaultEmail !== 'user@cursis.io' && !email) {
      setEmail(defaultEmail);
    }
  }, [defaultEmail, email]);

  useEffect(() => {
    let active = true;
    fetch('/api/waitlist/free', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data.limit !== 'number') return;
        setStatus({
          count: Number(data.count || 0),
          remaining: Number(data.remaining ?? Math.max(0, data.limit - (data.count || 0))),
          limit: Number(data.limit || 300),
          full: Boolean(data.full),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/waitlist/free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, source }),
      });
      const data = await res.json().catch(() => ({}));

      if (typeof data.limit === 'number') {
        setStatus({
          count: Number(data.count || 0),
          remaining: Number(data.remaining ?? Math.max(0, data.limit - (data.count || 0))),
          limit: Number(data.limit || 300),
          full: Boolean(data.full),
        });
      }

      if (!res.ok) {
        throw new Error(data?.error || 'Could not join the waitlist.');
      }

      setJoinedInfo({
        email: clean,
        position: data.position,
        alreadyJoined: Boolean(data.alreadyJoined),
      });
      setExpanded(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not join the waitlist.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        marginTop: compact ? '0' : '20px',
        marginBottom: compact ? '14px' : '0',
        padding: compact ? '14px 16px' : '20px 24px',
        borderRadius: compact ? '12px' : '16px',
        border: '1px solid var(--border-color, rgba(10, 10, 10, 0.12))',
        background: 'var(--surface-card, #FFFFFF)',
        color: 'var(--text-primary, #0A0A0A)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        textAlign: 'left',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ minWidth: '220px', flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <span style={{ fontSize: compact ? '14.5px' : '16px', fontWeight: 700, letterSpacing: '-0.015em' }}>
              Free Plan
            </span>
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                padding: '2px 9px',
                borderRadius: '999px',
                background: status.full ? 'rgba(220, 38, 38, 0.10)' : 'rgba(255, 85, 0, 0.10)',
                color: status.full ? '#DC2626' : '#D9480F',
              }}
            >
              {status.full
                ? `Waitlist Full · ${status.limit}/${status.limit}`
                : `Waitlist · ${status.remaining} / ${status.limit} spots left`}
            </span>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: compact ? '12.5px' : '13.5px',
              lineHeight: 1.45,
              color: 'var(--text-secondary, #57534E)',
            }}
          >
            Up to 4 members, 3 projects, and 5 tasks per project (no Ordis AI). Limited to {status.limit} waitlist spots.
          </p>
        </div>

        {!joinedInfo && !expanded && (
          <button
            type="button"
            disabled={status.full}
            onClick={() => {
              setErrorMsg('');
              setExpanded(true);
            }}
            style={{
              height: compact ? '36px' : '40px',
              padding: '0 18px',
              borderRadius: '10px',
              border: '1px solid var(--border-color, rgba(10, 10, 10, 0.22))',
              background: 'transparent',
              color: 'var(--text-primary, #0A0A0A)',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: status.full ? 'not-allowed' : 'pointer',
              opacity: status.full ? 0.55 : 1,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {status.full ? 'Waitlist Full (300/300)' : 'Join Free Waitlist'}
          </button>
        )}
      </div>

      {expanded && !joinedInfo && (
        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <input
            type="email"
            required
            aria-label="Email address for Free plan waitlist"
            placeholder="you@gmail.com"
            value={email}
            disabled={submitting}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              flex: '1 1 220px',
              minWidth: 0,
              height: '38px',
              padding: '0 12px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, rgba(10, 10, 10, 0.2))',
              background: 'var(--c-bg, #FAF6EE)',
              color: 'var(--text-primary, #0A0A0A)',
              fontSize: '13.5px',
            }}
          />
          <button
            type="submit"
            disabled={submitting || status.full}
            style={{
              height: '38px',
              padding: '0 16px',
              borderRadius: '8px',
              border: 'none',
              background: '#FF5500',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600,
              cursor: submitting ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {submitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {submitting ? 'Joining…' : 'Reserve Spot'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setExpanded(false);
              setErrorMsg('');
            }}
            style={{
              height: '38px',
              padding: '0 10px',
              borderRadius: '8px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-secondary, #57534E)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </form>
      )}

      {joinedInfo && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            fontWeight: 600,
            color: '#15803D',
          }}
        >
          <Check size={15} aria-hidden="true" />
          <span>
            {joinedInfo.alreadyJoined
              ? `${joinedInfo.email} is already on the Free plan waitlist${joinedInfo.position ? ` (#${joinedInfo.position} of ${status.limit})` : ''}.`
              : `${joinedInfo.email} added to the Free plan waitlist${joinedInfo.position ? ` (#${joinedInfo.position} of ${status.limit})` : ''}.`}
          </span>
        </div>
      )}

      {errorMsg && (
        <p role="alert" style={{ margin: 0, fontSize: '12.5px', fontWeight: 600, color: '#DC2626' }}>
          {errorMsg}
        </p>
      )}
    </div>
  );
}
