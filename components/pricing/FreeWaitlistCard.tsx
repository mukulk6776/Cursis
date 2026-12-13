'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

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
  const [waitlistHref, setWaitlistHref] = useState<string>('/waitlist');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    const current = new URLSearchParams(window.location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const val = current.get(key);
      if (val) params.set(key, val);
    }
    if (defaultEmail && defaultEmail !== 'user@cursis.io') {
      params.set('email', defaultEmail);
    }
    if (source) {
      params.set('from', source);
    }
    const qs = params.toString();
    setWaitlistHref(qs ? `/waitlist?${qs}` : '/waitlist');
  }, [defaultEmail, source]);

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

  return (
    <Link
      href={waitlistHref}
      prefetch={false}
      style={{
        marginTop: compact ? '0' : '20px',
        marginBottom: compact ? '14px' : '0',
        padding: compact ? '14px 16px' : '20px 24px',
        borderRadius: compact ? '12px' : '16px',
        border: '1px solid var(--border-color, rgba(10, 10, 10, 0.12))',
        background: 'var(--surface-card, #FFFFFF)',
        color: 'var(--text-primary, #0A0A0A)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        flexWrap: 'wrap',
        textAlign: 'left',
        textDecoration: 'none',
        cursor: 'pointer',
        transition: 'border-color 0.18s ease',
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

      <span
        style={{
          height: compact ? '36px' : '40px',
          padding: '0 18px',
          borderRadius: '10px',
          border: '1px solid var(--border-color, rgba(10, 10, 10, 0.22))',
          background: 'transparent',
          color: 'var(--text-primary, #0A0A0A)',
          fontSize: '13.5px',
          fontWeight: 600,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {status.full ? `Waitlist Full (${status.limit}/${status.limit})` : 'Join Free Waitlist'}
        {!status.full && <ArrowRight size={14} aria-hidden="true" />}
      </span>
    </Link>
  );
}
