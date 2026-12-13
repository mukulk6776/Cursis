'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Calendar, Check, Loader2 } from 'lucide-react';

interface WaitlistStatusState {
  count: number;
  remaining: number;
  limit: number;
  full: boolean;
}

const LAUNCH_DATE_LABEL = process.env.NEXT_PUBLIC_WAITLIST_LAUNCH_DATE || 'January 2027';

export default function WaitlistPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [status, setStatus] = useState<WaitlistStatusState>({
    count: 0,
    remaining: 300,
    limit: 300,
    full: false,
  });
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const prefillEmail = searchParams.get('email');
    if (prefillEmail && prefillEmail !== 'user@cursis.io') {
      setEmail(prefillEmail);
    }
    try {
      const utmSource = searchParams.get('utm_source');
      if (utmSource) {
        sessionStorage.setItem('cursis_waitlist_utm_source', utmSource);
      }
      const utmMedium = searchParams.get('utm_medium');
      if (utmMedium) {
        sessionStorage.setItem('cursis_waitlist_utm_medium', utmMedium);
      }
      const utmCampaign = searchParams.get('utm_campaign');
      if (utmCampaign) {
        sessionStorage.setItem('cursis_waitlist_utm_campaign', utmCampaign);
      }
    } catch {}
  }, [searchParams]);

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
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    let utmSource = searchParams.get('utm_source') || '';
    let utmMedium = searchParams.get('utm_medium') || '';
    let utmCampaign = searchParams.get('utm_campaign') || '';
    try {
      utmSource = utmSource || sessionStorage.getItem('cursis_waitlist_utm_source') || '';
      utmMedium = utmMedium || sessionStorage.getItem('cursis_waitlist_utm_medium') || '';
      utmCampaign = utmCampaign || sessionStorage.getItem('cursis_waitlist_utm_campaign') || '';
    } catch {}

    const fromSource = searchParams.get('from') || 'waitlist_page';

    try {
      const res = await fetch('/api/waitlist/free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          source: fromSource,
          ...(utmSource ? { utmSource } : {}),
          ...(utmMedium ? { utmMedium } : {}),
          ...(utmCampaign ? { utmCampaign } : {}),
        }),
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
        throw new Error(data?.error || 'Could not reserve your waitlist spot.');
      }

      const nextParams = new URLSearchParams();
      if (typeof data.position === 'number') {
        nextParams.set('pos', String(data.position));
      }
      if (data.alreadyJoined) {
        nextParams.set('already', '1');
      }
      if (utmSource) {
        nextParams.set('utm_source', utmSource);
      }

      router.push(`/waitlist/joined?${nextParams.toString()}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not reserve your waitlist spot.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      style={{
        maxWidth: '620px',
        margin: '0 auto',
        width: '100%',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 600,
            padding: '4px 12px',
            borderRadius: '999px',
            background: status.full ? 'rgba(220, 38, 38, 0.10)' : 'rgba(255, 85, 0, 0.10)',
            color: status.full ? '#DC2626' : '#D9480F',
            marginBottom: '16px',
          }}
        >
          {status.full
            ? `Free Plan Waitlist Full · ${status.limit}/${status.limit} claimed`
            : `Free Plan Waitlist · ${status.remaining} of ${status.limit} spots left`}
        </span>

        <h1
          className="lp-section-title"
          style={{ margin: '0 0 14px', fontSize: 'clamp(32px, 5vw, 46px)', lineHeight: 1.12 }}
        >
          Manage your team, <em style={{ fontStyle: 'italic' }}>not your templates</em>
        </h1>

        <p
          className="lp-section-subtitle"
          style={{ margin: '0 auto', maxWidth: '520px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}
        >
          <Calendar size={15} aria-hidden="true" />
          <span>
            Free plan cohort opens <strong>{LAUNCH_DATE_LABEL}</strong> · Limited to the first {status.limit} teams.
          </span>
        </p>
      </div>

      <div
        style={{
          background: 'var(--surface-card, #FFFFFF)',
          border: '1px solid var(--border-color, rgba(10, 10, 10, 0.14))',
          borderRadius: '16px',
          padding: '28px 24px',
          color: 'var(--text-primary, #0A0A0A)',
        }}
      >
        <ul
          style={{
            listStyle: 'none',
            padding: 0,
            margin: '0 0 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            fontSize: '14.5px',
            lineHeight: 1.5,
            color: 'var(--text-secondary, #44403C)',
          }}
        >
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Check size={16} style={{ marginTop: '3px', color: '#FF5500', flexShrink: 0 }} aria-hidden="true" />
            <span>Up to 4 team members and 3 projects with 5 tasks per project—zero setup templates required.</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Check size={16} style={{ marginTop: '3px', color: '#FF5500', flexShrink: 0 }} aria-hidden="true" />
            <span>Includes Tasks, Calendar, Meetings, Inbox, Documents, and CRM in one clean workspace (no Ordis AI).</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Check size={16} style={{ marginTop: '3px', color: '#FF5500', flexShrink: 0 }} aria-hidden="true" />
            <span>Capped at {status.limit} waitlist spots—your invite goes out in order of signup.</span>
          </li>
        </ul>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label
            htmlFor="waitlist-email-input"
            style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary, #0A0A0A)' }}
          >
            Work or personal email
          </label>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              id="waitlist-email-input"
              type="email"
              required
              disabled={submitting || status.full}
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                flex: '1 1 240px',
                minWidth: 0,
                height: '44px',
                padding: '0 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, rgba(10, 10, 10, 0.22))',
                background: 'var(--c-bg, #FAF6EE)',
                color: 'var(--text-primary, #0A0A0A)',
                fontSize: '14.5px',
              }}
            />
            <button
              type="submit"
              disabled={submitting || status.full}
              style={{
                height: '44px',
                padding: '0 22px',
                borderRadius: '10px',
                border: 'none',
                background: status.full ? '#78716C' : '#FF5500',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: 700,
                cursor: status.full ? 'not-allowed' : submitting ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                whiteSpace: 'nowrap',
              }}
            >
              {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              {status.full
                ? 'Waitlist Full (300/300)'
                : submitting
                  ? 'Reserving…'
                  : 'Join Free Waitlist'}
              {!status.full && !submitting && <ArrowRight size={15} aria-hidden="true" />}
            </button>
          </div>

          {errorMsg && (
            <p role="alert" style={{ margin: '4px 0 0', fontSize: '13px', fontWeight: 600, color: '#DC2626' }}>
              {errorMsg}
            </p>
          )}
        </form>

        <div
          style={{
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-color, rgba(10, 10, 10, 0.1))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            fontSize: '13px',
            color: 'var(--text-secondary, #57534E)',
          }}
        >
          <span>Want instant access today?</span>
          <Link href="/pricing" style={{ color: '#FF5500', fontWeight: 600, textDecoration: 'none' }}>
            View Starter ($9/mo) &amp; Pro ($20/mo) →
          </Link>
        </div>
      </div>
    </section>
  );
}
