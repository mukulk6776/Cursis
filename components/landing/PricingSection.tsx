'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PLAN_CATALOG } from '@/lib/plans';
import FreeWaitlistCard from '@/components/pricing/FreeWaitlistCard';

type BillingCurrency = 'USD' | 'INR';

interface PricingSectionProps {
  showHeader?: boolean;
}

export default function PricingSection({ showHeader = true }: PricingSectionProps) {
  const [currency, setCurrency] = useState<BillingCurrency>('USD');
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
    <section className="lp-section lp-pricing-section" id="pricing" aria-labelledby="pricing-section-heading">
      {showHeader && (
        <div className="lp-section-header lp-pricing-header">
          <p className="lp-section-label">Pricing</p>
          <h2 className="lp-section-title" id="pricing-section-heading">
            Simple workspace pricing.
          </h2>
          <p className="lp-section-subtitle">
            Flat monthly plans for your whole team. Cancel anytime.
          </p>
        </div>
      )}

      {/* Minimal Currency Switcher */}
      <div className="lp-min-controls">
        <div className="lp-min-currency" role="group" aria-label="Display currency">
          <button
            type="button"
            className={`lp-min-currency-btn ${currency === 'USD' ? 'active' : ''}`}
            onClick={() => setCurrency('USD')}
          >
            USD ($)
          </button>
          <button
            type="button"
            className={`lp-min-currency-btn ${currency === 'INR' ? 'active' : ''}`}
            onClick={() => setCurrency('INR')}
          >
            INR (₹)
          </button>
        </div>
      </div>

      {/* Minimal 3-Column Plan Grid */}
      <div className="lp-min-grid">
        {/* Starter */}
        <article className="lp-min-card">
          <div className="lp-min-head">
            <h3 className="lp-min-name">Starter</h3>
          </div>
          <div className="lp-min-price-row">
            <span className="lp-min-price">{symbol}{starterPrice}</span>
            <span className="lp-min-unit">/ mo</span>
            <span className="lp-min-strike">{symbol}{starterOriginal}</span>
          </div>
          <p className="lp-min-desc">
            Up to 6 teammates coordinating core projects and tasks.
          </p>
          <Link
            prefetch={false}
            href={`/pay?plan=starter&currency=${currency}`}
            className="lp-min-btn lp-min-btn-outline"
          >
            Choose Starter
          </Link>
          <div className="lp-min-divider" />
          <ul className="lp-min-list">
            <li><Check size={14} aria-hidden="true" /><span>6 team members</span></li>
            <li><Check size={14} aria-hidden="true" /><span>10 projects · 5 tasks per project</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Ordis in your workspace</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Tasks, Calendar &amp; Meetings</span></li>
            <li><Check size={14} aria-hidden="true" /><span>CRM, Analytics &amp; Google Meet</span></li>
          </ul>
        </article>

        {/* Pro (Recommended) */}
        <article className="lp-min-card lp-min-card-featured">
          <div className="lp-min-head">
            <h3 className="lp-min-name">Pro</h3>
            <span className="lp-min-badge">Recommended</span>
          </div>
          <div className="lp-min-price-row">
            <span className="lp-min-price">{symbol}{proPrice}</span>
            <span className="lp-min-unit">/ mo</span>
            <span className="lp-min-strike">{symbol}{proOriginal}</span>
          </div>
          <p className="lp-min-desc">
            Up to 10 teammates with Ordis AI and My Day focus planning.
          </p>
          <Link
            prefetch={false}
            href={`/pay?plan=pro&currency=${currency}`}
            className="lp-min-btn lp-min-btn-primary"
          >
            Choose Pro
          </Link>
          <div className="lp-min-divider" />
          <ul className="lp-min-list">
            <li><Check size={14} aria-hidden="true" /><span>10 team members</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Unlimited projects &amp; tasks</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Unlimited Ordis AI usage</span></li>
            <li><Check size={14} aria-hidden="true" /><span>My Day focus planner &amp; Team Pulse</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Full export &amp; progress reports</span></li>
          </ul>
        </article>

        {/* Business */}
        <article className="lp-min-card">
          <div className="lp-min-head">
            <h3 className="lp-min-name">{business.name}</h3>
          </div>
          <div className="lp-min-price-row">
            <span className="lp-min-price lp-min-price-custom">Custom</span>
            <span className="lp-min-unit">tailored deployment</span>
          </div>
          <p className="lp-min-desc">
            100+ seats, custom AI workflows, and dedicated onboarding.
          </p>
          <Link
            prefetch={false}
            href="/contact?plan=business"
            className="lp-min-btn lp-min-btn-outline"
          >
            Contact Sales
          </Link>
          <div className="lp-min-divider" />
          <ul className="lp-min-list">
            <li><Check size={14} aria-hidden="true" /><span>100+ seats &amp; custom teams</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Custom AI agents &amp; workflows</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Dedicated Ordis configuration</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Custom dashboards &amp; analytics</span></li>
            <li><Check size={14} aria-hidden="true" /><span>Dedicated onboarding &amp; support</span></li>
          </ul>
        </article>
      </div>

      {/* Free Plan Waitlist (300 spots) */}
      <FreeWaitlistCard source="pricing_section" />

      {/* Subtle Single-Line Footnote */}
      <p className="lp-min-note">
        Flat per-workspace pricing · Cancel anytime ·{' '}
        <Link prefetch={false} href="/compare" className="lp-min-compare-link">
          Compare vs. ClickUp, Notion &amp; Asana <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}
