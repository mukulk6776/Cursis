'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { PLAN_CATALOG } from '@/lib/plans';
import FreeWaitlistCard from '@/components/pricing/FreeWaitlistCard';

type BillingCurrency = 'USD' | 'INR';

export default function PricingPopupModal() {
  const { pricingModalOpen, closePricingModal, user, signOut } = useDashboard();
  const [currency, setCurrency] = useState<BillingCurrency>('USD');

  useEffect(() => {
    if (!pricingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePricingModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pricingModalOpen, closePricingModal]);

  if (!pricingModalOpen) return null;

  const starter = PLAN_CATALOG.starter;
  const pro = PLAN_CATALOG.pro;
  const business = PLAN_CATALOG.business;

  const isInr = currency === 'INR';
  const symbol = isInr ? '₹' : '$';
  const starterPrice = isInr ? (starter.priceInr ?? 749) : (starter.priceUsd ?? 9);
  const starterOriginal = isInr ? (starter.originalPriceInr ?? 1599) : (starter.originalPriceUsd ?? 19);
  const proPrice = isInr ? (pro.priceInr ?? 1699) : (pro.priceUsd ?? 20);
  const proOriginal = isInr ? (pro.originalPriceInr ?? 3299) : (pro.originalPriceUsd ?? 39);

  return (
    <div
      className="modal-overlay active"
      style={{ zIndex: 1300 }}
      onClick={closePricingModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-popup-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '920px',
          maxHeight: 'calc(100dvh - 48px)',
          margin: 'auto',
          overflowY: 'auto',
          background: 'var(--surface-card, #FFFFFF)',
          color: 'var(--text-primary, #0A0A0A)',
          border: '1px solid var(--border-color, #E5E7EB)',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 24px 48px -12px rgba(0, 0, 0, 0.28)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '18px',
          }}
        >
          <div>
            <h2
              id="pricing-popup-title"
              style={{
                fontSize: '20px',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                margin: '0 0 4px',
              }}
            >
              Choose a plan to use your workspace
            </h2>
            <p
              style={{
                fontSize: '13.5px',
                color: 'var(--text-secondary, #57534E)',
                margin: 0,
              }}
            >
              Activate Starter, Pro, or Business to unlock tasks, projects, team tools, and Ordis AI.
            </p>
          </div>
          <button
            type="button"
            onClick={closePricingModal}
            aria-label="Close pricing popup"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #E5E7EB)',
              background: 'transparent',
              color: 'var(--text-primary, #0A0A0A)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Currency Switcher */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '18px' }}>
          <div
            role="group"
            aria-label="Display currency"
            style={{
              display: 'inline-flex',
              padding: '3px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #E5E7EB)',
              background: 'var(--surface-hover, rgba(120, 113, 108, 0.08))',
            }}
          >
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              style={{
                padding: '6px 12px',
                fontSize: '12.5px',
                fontWeight: 700,
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: currency === 'USD' ? 'var(--surface-card, #FFFFFF)' : 'transparent',
                color: currency === 'USD' ? 'var(--text-primary, #0A0A0A)' : 'var(--text-secondary, #57534E)',
              }}
            >
              USD ($)
            </button>
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              style={{
                padding: '6px 12px',
                fontSize: '12.5px',
                fontWeight: 700,
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: currency === 'INR' ? 'var(--surface-card, #FFFFFF)' : 'transparent',
                color: currency === 'INR' ? 'var(--text-primary, #0A0A0A)' : 'var(--text-secondary, #57534E)',
              }}
            >
              INR (₹)
            </button>
          </div>
          <span style={{ fontSize: '12.5px', color: 'var(--text-secondary, #57534E)' }}>
            Flat per-workspace pricing · Cancel anytime
          </span>
        </div>

        {/* 3-Column Plan Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '14px',
            marginBottom: '18px',
          }}
        >
          {/* Starter */}
          <article
            style={{
              border: '1px solid var(--border-color, #E5E7EB)',
              borderRadius: '12px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 8px' }}>Starter</h3>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                {symbol}{starterPrice}
              </span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary, #57534E)' }}>/ mo</span>
              <span style={{ fontSize: '13px', color: 'var(--text-tertiary, #78716C)', textDecoration: 'line-through' }}>
                {symbol}{starterOriginal}
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary, #57534E)', margin: '0 0 14px', lineHeight: 1.45 }}>
              Up to 6 teammates coordinating core projects and tasks.
            </p>
            <Link
              href={`/pay?plan=starter&currency=${currency}`}
              className="btn btn-secondary btn-sm"
              style={{ width: '100%', justifyContent: 'center', marginBottom: '14px' }}
            >
              Choose Starter
            </Link>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '12.5px', color: 'var(--text-secondary, #57534E)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>6 team members</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>10 projects · 5 tasks per project</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Ordis in your workspace</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Tasks, Calendar &amp; Meetings</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>CRM, Analytics &amp; Google Meet</span></li>
            </ul>
          </article>

          {/* Pro */}
          <article
            style={{
              border: '1.5px solid #FF5500',
              borderRadius: '12px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Pro</h3>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#FF5500',
                  background: 'rgba(255, 85, 0, 0.1)',
                  padding: '2px 8px',
                  borderRadius: '999px',
                }}
              >
                Recommended
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                {symbol}{proPrice}
              </span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary, #57534E)' }}>/ mo</span>
              <span style={{ fontSize: '13px', color: 'var(--text-tertiary, #78716C)', textDecoration: 'line-through' }}>
                {symbol}{proOriginal}
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary, #57534E)', margin: '0 0 14px', lineHeight: 1.45 }}>
              Up to 10 teammates with Ordis AI and My Day focus planning.
            </p>
            <Link
              href={`/pay?plan=pro&currency=${currency}`}
              className="btn btn-primary btn-sm"
              style={{ width: '100%', justifyContent: 'center', marginBottom: '14px' }}
            >
              Choose Pro
            </Link>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '12.5px', color: 'var(--text-secondary, #57534E)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>10 team members</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Unlimited projects &amp; tasks</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Ordis AI delay &amp; risk alerts</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>My Day focus planner &amp; Team Pulse</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Full export &amp; progress reports</span></li>
            </ul>
          </article>

          {/* Business */}
          <article
            style={{
              border: '1px solid var(--border-color, #E5E7EB)',
              borderRadius: '12px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 8px' }}>{business.name}</h3>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' }}>
              <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em' }}>Custom</span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary, #57534E)' }}>tailored deployment</span>
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary, #57534E)', margin: '0 0 14px', lineHeight: 1.45 }}>
              100+ seats, custom AI workflows, and dedicated onboarding.
            </p>
            <Link
              href="/contact?plan=business"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%', justifyContent: 'center', marginBottom: '14px' }}
            >
              Contact Sales
            </Link>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '12.5px', color: 'var(--text-secondary, #57534E)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>100+ seats &amp; custom teams</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Custom AI agents &amp; workflows</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Dedicated Ordis configuration</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Custom dashboards &amp; analytics</span></li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><Check size={14} aria-hidden="true" /><span>Dedicated onboarding &amp; support</span></li>
            </ul>
          </article>
        </div>

        {/* Free Plan Waitlist (300 spots) */}
        <FreeWaitlistCard
          compact
          source="dashboard_popup"
          defaultEmail={user?.email && user.email !== 'user@cursis.io' ? user.email : ''}
        />

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-color, #E5E7EB)',
            fontSize: '12.5px',
            color: 'var(--text-secondary, #57534E)',
          }}
        >
          <span>
            {user?.email && user.email !== 'user@cursis.io' ? (
              <>Signed in as <strong>{user.email}</strong></>
            ) : (
              'Select a plan above to activate your workspace'
            )}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link href="/pricing" style={{ color: 'inherit', textDecoration: 'underline' }}>
              Compare plan details
            </Link>
            <button
              type="button"
              onClick={() => {
                closePricingModal();
                signOut();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: 0,
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--c-error, #ef4444)',
                cursor: 'pointer',
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
