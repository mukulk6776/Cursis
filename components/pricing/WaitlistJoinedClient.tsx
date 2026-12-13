'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, CheckCircle2, Copy, Share2 } from 'lucide-react';
import { SITE_URL } from '@/lib/site';

export default function WaitlistJoinedClient() {
  const searchParams = useSearchParams();
  const rawPos = searchParams.get('pos');
  const position = rawPos && /^\d+$/.test(rawPos) ? Number(rawPos) : null;
  const alreadyJoined = searchParams.get('already') === '1';
  const utmSource = searchParams.get('utm_source') || '';

  const [copied, setCopied] = useState(false);

  const buildShareUrl = () => {
    const base = typeof window !== 'undefined' ? window.location.origin : SITE_URL;
    const url = new URL('/waitlist', base);
    if (utmSource) {
      url.searchParams.set('utm_source', utmSource);
    }
    return url.toString();
  };

  const copyShareLink = async (shareUrl: string) => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {}
  };

  const handleShare = async () => {
    const shareUrl = buildShareUrl();
    const shareData = {
      title: 'Cursis Free Plan Waitlist',
      text: 'I just joined the Free Cursis plan waitlist — Manage your team, not your templates.',
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    await copyShareLink(shareUrl);
  };

  return (
    <section
      style={{
        maxWidth: '560px',
        margin: '0 auto',
        width: '100%',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          background: 'var(--surface-card, #FFFFFF)',
          border: '1px solid var(--border-color, rgba(10, 10, 10, 0.14))',
          borderRadius: '16px',
          padding: '36px 28px',
          color: 'var(--text-primary, #0A0A0A)',
        }}
      >
        <div
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '50%',
            background: 'rgba(21, 128, 61, 0.12)',
            color: '#15803D',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
          }}
        >
          <CheckCircle2 size={26} aria-hidden="true" />
        </div>

        <h1 className="lp-section-title" style={{ margin: '0 0 10px', fontSize: 'clamp(28px, 4vw, 38px)' }}>
          You&apos;re in!
        </h1>

        <p
          style={{
            margin: '0 0 22px',
            fontSize: '15px',
            lineHeight: 1.6,
            color: 'var(--text-secondary, #57534E)',
          }}
        >
          {alreadyJoined
            ? `You're already on the Free Cursis plan waitlist${position ? ` at spot #${position} of 300` : ''}.`
            : `Your spot${position ? ` (#${position} of 300)` : ''} on the Free Cursis plan waitlist is reserved. We'll email you when your cohort opens.`}
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '22px' }}>
          <button
            type="button"
            onClick={() => void handleShare()}
            style={{
              height: '42px',
              padding: '0 20px',
              borderRadius: '10px',
              border: 'none',
              background: '#FF5500',
              color: '#FFFFFF',
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Share2 size={15} aria-hidden="true" />
            Share waitlist
          </button>

          <button
            type="button"
            onClick={() => void copyShareLink(buildShareUrl())}
            style={{
              height: '42px',
              padding: '0 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-color, rgba(10, 10, 10, 0.22))',
              background: 'transparent',
              color: 'var(--text-primary, #0A0A0A)',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? 'Link copied!' : 'Copy link'}
          </button>
        </div>

        <div
          style={{
            paddingTop: '16px',
            borderTop: '1px solid var(--border-color, rgba(10, 10, 10, 0.1))',
            display: 'flex',
            justifyContent: 'center',
            gap: '18px',
            flexWrap: 'wrap',
            fontSize: '13.5px',
          }}
        >
          <Link href="/" style={{ color: 'var(--text-secondary, #57534E)', textDecoration: 'underline' }}>
            Back to home
          </Link>
          <Link href="/pricing" style={{ color: '#FF5500', fontWeight: 600, textDecoration: 'none' }}>
            Compare paid plans →
          </Link>
        </div>
      </div>
    </section>
  );
}
