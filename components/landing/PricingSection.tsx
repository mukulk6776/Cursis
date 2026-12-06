'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart2,
  Bot,
  Calendar,
  Check,
  CheckSquare,
  Target,
  Video,
} from 'lucide-react';
import { PLAN_CATALOG } from '@/lib/plans';

type BillingCurrency = 'USD' | 'INR';

interface PricingSectionProps {
  showHeader?: boolean;
}

const HUB_PILL_ITEMS = [
  { label: 'Tasks', Icon: CheckSquare },
  { label: 'Ordis AI', Icon: Bot },
  { label: 'Meet', Icon: Video },
  { label: 'Calendar', Icon: Calendar },
  { label: 'My Day', Icon: Target },
  { label: 'Reports', Icon: BarChart2 },
];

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
  const perMemberCost = isInr ? '₹170' : '$2';

  return (
    <section className="lp-section lp-pricing-section" id="pricing" aria-labelledby="pricing-section-heading">
      {showHeader && (
        <div className="lp-section-header lp-pricing-header">
          <p className="lp-section-label">Pricing</p>
          <h2 className="lp-section-title" id="pricing-section-heading">
            Simple pricing for the whole team.
          </h2>
          <p className="lp-section-subtitle">
            Flat workspace pricing — never per-seat multiplication. Start free or unlock Ordis AI and My Day.
          </p>
        </div>
      )}

      {/* Conversion Controls: Currency Switcher + Flat-Rate Reassurance */}
      <div className="lp-pricing-controls">
        <div className="lp-currency-toggle" role="group" aria-label="Display currency">
          <button
            type="button"
            className={`lp-currency-btn ${currency === 'USD' ? 'active' : ''}`}
            onClick={() => setCurrency('USD')}
          >
            USD ($)
          </button>
          <button
            type="button"
            className={`lp-currency-btn ${currency === 'INR' ? 'active' : ''}`}
            onClick={() => setCurrency('INR')}
          >
            INR (₹)
          </button>
        </div>
        <span className="lp-pricing-pill-note">
          Flat workspace rate · Cancel anytime · Launch rate locked while active
        </span>
      </div>

      {/* Notion-style Paired Two-Container Pricing Grid */}
      <div className="lp-pricing-groups">
        {/* LEFT GROUP: Essentials (Free + Starter) */}
        <div className="lp-pricing-group lp-pricing-group-essentials">
          <div className="lp-pricing-group-top">
            <h3 className="lp-pricing-group-title">Essentials for staying organized.</h3>
          </div>

          <div className="lp-pricing-cols">
            {/* Free */}
            <article className="lp-tier-col">
              <div className="lp-tier-head">
                <span className="lp-tier-name">Free</span>
              </div>
              <div className="lp-tier-price-row">
                <span className="lp-tier-price">{symbol}0</span>
                <span className="lp-tier-unit">per workspace / mo</span>
              </div>
              <p className="lp-tier-desc">
                For individuals and tiny crews up to 4 to organize daily work.
              </p>

              <Link
                prefetch={false}
                href="/signup"
                className="lp-tier-btn lp-tier-btn-subtle"
              >
                Sign up
              </Link>

              <p className="lp-tier-list-label">Includes:</p>
              <ul className="lp-tier-list">
                <li><Check size={14} aria-hidden="true" /><span>Up to 4 team members</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Up to 3 projects</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Up to 5 tasks per project</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Tasks, Calendar &amp; Meetings</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Documents &amp; Inbox</span></li>
              </ul>
            </article>

            {/* Starter */}
            <article className="lp-tier-col">
              <div className="lp-tier-head">
                <span className="lp-tier-name">Starter</span>
                <span className="lp-tier-save-chip">53% off launch</span>
              </div>
              <div className="lp-tier-price-row">
                <span className="lp-tier-price">{symbol}{starterPrice}</span>
                <span className="lp-tier-strike">{symbol}{starterOriginal}</span>
                <span className="lp-tier-unit">per workspace / mo</span>
              </div>
              <p className="lp-tier-desc">
                For small teams up to 6 coordinating projects and CRM together.
              </p>

              <Link
                prefetch={false}
                href={`/pay?plan=starter&currency=${currency}`}
                className="lp-tier-btn lp-tier-btn-subtle"
              >
                Get started
              </Link>

              <p className="lp-tier-list-label">Everything in Free, and:</p>
              <ul className="lp-tier-list">
                <li><Check size={14} aria-hidden="true" /><span>Up to 6 team members</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Up to 10 projects</span></li>
                <li><Check size={14} aria-hidden="true" /><span>5 tasks per project</span></li>
                <li><Check size={14} aria-hidden="true" /><span>CRM, Analytics &amp; Automations</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Integrations &amp; Google Meet</span></li>
              </ul>
            </article>
          </div>
        </div>

        {/* RIGHT GROUP: AI Workspace (Pro Recommended + Business) */}
        <div className="lp-pricing-group lp-pricing-group-ai">
          <div className="lp-pricing-group-top">
            <h3 className="lp-pricing-group-title">
              The AI workspace for work that matters.
            </h3>
            {/* Clean compact Notion-inspired line-art workspace badge */}
            <svg
              className="lp-pricing-doodle"
              viewBox="0 0 112 52"
              width="96"
              height="44"
              fill="none"
              aria-hidden="true"
            >
              <circle className="lp-doodle-chip-warm lp-doodle-stroke" cx="24" cy="28" r="16" strokeWidth="1.8" />
              <path className="lp-doodle-stroke" d="M24 19v6m-4 7h8m-6 4h4" strokeWidth="1.8" strokeLinecap="round" />
              <circle className="lp-doodle-face lp-doodle-stroke" cx="56" cy="24" r="19" strokeWidth="1.8" />
              <circle className="lp-doodle-ink" cx="50" cy="22" r="2.2" />
              <circle className="lp-doodle-ink" cx="62" cy="22" r="2.2" />
              <path className="lp-doodle-stroke" d="M49 30c3.5 3 10.5 3 14 0" strokeWidth="1.8" strokeLinecap="round" />
              <rect className="lp-doodle-chip-brand lp-doodle-stroke" x="74" y="14" width="26" height="24" rx="6" strokeWidth="1.8" />
              <path className="lp-doodle-stroke" d="M81 24h12M81 30h8" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>

          <div className="lp-pricing-cols">
            {/* Pro (Recommended) */}
            <article className="lp-tier-col">
              <div className="lp-tier-head">
                <span className="lp-tier-name">Pro</span>
                <span className="lp-tier-recommended">Recommended</span>
              </div>
              <div className="lp-tier-price-row">
                <span className="lp-tier-price">{symbol}{proPrice}</span>
                <span className="lp-tier-strike">{symbol}{proOriginal}</span>
                <span className="lp-tier-unit">per workspace / mo</span>
              </div>
              <p className="lp-tier-desc">
                For growing teams up to 10 ({perMemberCost}/person) with Ordis AI &amp; My Day.
              </p>

              <Link
                prefetch={false}
                href={`/pay?plan=pro&currency=${currency}`}
                className="lp-tier-btn lp-tier-btn-primary"
              >
                Get started
              </Link>

              <p className="lp-tier-list-label">Everything in Starter, and:</p>
              <ul className="lp-tier-list">
                <li><Check size={14} aria-hidden="true" /><span>Up to 10 team members</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Unlimited projects &amp; tasks</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Ordis AI delay &amp; risk alerts</span></li>
                <li className="lp-tier-stack-item">
                  <div className="lp-tier-stack-row">
                    <Check size={14} aria-hidden="true" />
                    <span>Unified Workspace Hub</span>
                  </div>
                  <div className="lp-tier-hub-strip" aria-label="Included workspace modules">
                    {HUB_PILL_ITEMS.map(({ label, Icon }) => (
                      <span key={label} className="lp-hub-icon" title={label}>
                        <Icon size={12} aria-hidden="true" />
                      </span>
                    ))}
                  </div>
                </li>
                <li><Check size={14} aria-hidden="true" /><span>My Day focus planner &amp; Team Pulse</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Full export &amp; progress reports</span></li>
              </ul>
            </article>

            {/* Business */}
            <article className="lp-tier-col">
              <div className="lp-tier-head">
                <span className="lp-tier-name">{business.name}</span>
              </div>
              <div className="lp-tier-price-row">
                <span className="lp-tier-price lp-tier-price-custom">Custom</span>
                <span className="lp-tier-unit">tailored deployment</span>
              </div>
              <p className="lp-tier-desc">
                For established companies needing custom AI agents &amp; scale.
              </p>

              <Link
                prefetch={false}
                href="/contact?plan=business"
                className="lp-tier-btn lp-tier-btn-outline"
              >
                Contact Sales
              </Link>

              <p className="lp-tier-list-label">Everything in Pro, and:</p>
              <ul className="lp-tier-list">
                <li><Check size={14} aria-hidden="true" /><span>Up to 100+ seats &amp; custom teams</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Custom AI agents &amp; workflows</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Dedicated Ordis configuration</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Custom dashboards &amp; analytics</span></li>
                <li><Check size={14} aria-hidden="true" /><span>Dedicated onboarding &amp; support</span></li>
              </ul>
            </article>
          </div>
        </div>
      </div>

      {/* Trust & Conversion Strip */}
      <div className="lp-pricing-trust-bar">
        <span>Instant online activation</span>
        <span aria-hidden="true">·</span>
        <span>Save 50%+ vs per-seat tools</span>
        <span aria-hidden="true">·</span>
        <span>Cancel anytime, no lock-in</span>
        <span aria-hidden="true">·</span>
        <Link prefetch={false} href="/compare" className="lp-pricing-compare-link">
          Compare vs. ClickUp, Notion &amp; Asana <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
