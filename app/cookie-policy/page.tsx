import { marketingMetadata } from '@/lib/seo/marketing';
import React from 'react';
import PolicyLayout from '@/components/landing/PolicyLayout';

export const metadata = { ...marketingMetadata('/cookie-policy', 'Cookie Policy', 'Learn about essential storage and optional consent-based analytics at Cursis.') };

import CookiePreferenceButton from '@/components/CookiePreferenceButton';

export default function CookiePolicyPage() {
  return (
    <PolicyLayout
      title="Cookie Policy"
      badge="Data Collection & Tracking"
      badgeColor="#D97706"
      lastUpdated="Last Updated: December 6, 2026 • Version 2.1"
      activeSlug="cookie-policy"
      contactEmail="official@cursis.in"
      dpoEmail="official@cursis.in"
      summary={
        <p style={{ margin: 0 }}>
          This Cookie Policy explains how Cursis (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) uses cookies and similar tracking technologies. By accessing our platform, you consent to our use of essential cookies as described in this policy. We do not use advertising or surveillance trackers.
        </p>
      }
    >
      {/* Section 1 */}
      <section>
        <h2>
          1. What Are Cookies?
        </h2>
        <p style={{ margin: 0 }}>
          Cookies are small, cryptographically secure text files stored on your device when you visit a website. They enable web applications to preserve your authenticated session, remember workspace preferences, and ensure tenant isolation across browser tabs.
        </p>
      </section>

      {/* Section 2 */}
      <section>
        <h2>
          2. Types of Cookies We Use
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
          <div style={{ padding: '16px', background: 'var(--c-bg-subtle, #F5F5F0)', borderRadius: '8px', border: '1px solid var(--border-color, #E5E0D8)' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary, #0A0A0A)', margin: '0 0 6px 0' }}>
              Essential Cookies (Always Active)
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary, #525252)', margin: '0 0 8px 0' }}>
              These cookies are strictly necessary for the platform to function and cannot be deactivated in our systems.
            </p>
            <ul style={{ fontSize: '13px', color: 'var(--text-primary, #262626)', paddingLeft: '18px', margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li><strong>Authentication:</strong> Keeps you logged into your secure workspace session.</li>
              <li><strong>Security &amp; CSRF Defense:</strong> Protects against Cross-Site Request Forgery attacks.</li>
              <li><strong>Load Balancing:</strong> Routes client traffic to the closest low-latency region server.</li>
            </ul>
          </div>

          <div style={{ padding: '16px', background: 'var(--c-bg-subtle, #F5F5F0)', borderRadius: '8px', border: '1px solid var(--border-color, #E5E0D8)' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary, #0A0A0A)', margin: '0 0 6px 0' }}>
              Functional Cookies (Preferences)
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary, #525252)', margin: '0 0 8px 0' }}>
              These cookies remember your interface customization preferences.
            </p>
            <ul style={{ fontSize: '13px', color: 'var(--text-primary, #262626)', paddingLeft: '18px', margin: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li><strong>Workspace State &amp; Speed Cache:</strong> Stores active workspace selection, compact UI/session hints, and non-sensitive workspace snapshot cache locally in your browser for instant loading and OAuth popup coordination.</li>
              <li><strong>Theme Settings:</strong> Remembers your display preferences and accessibility settings.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 3 */}
      <section>
        <h2>
          3. Advertising and optional analytics
        </h2>
        <p style={{ margin: 0 }}>
          Cursis does not use third-party behavioral advertising cookies, ad retargeting pixels, or surveillance scripts. Optional aggregate site measurement via Google Analytics (GA4) operates under Google Consent Mode with analytics cookie storage denied by default unless you accept analytics preferences (and always respects Do Not Track and Global Privacy Control). Your workspace content is never shared with advertising brokers or data aggregators.
        </p>
      </section>

      {/* Section 4 */}
      <section>
        <h2>
          4. Managing Cookie Settings
        </h2>
        <p style={{ margin: '0 0 12px 0' }}>
          You can adjust your browser settings to block or notify you about cookies, or modify your preferences on Cursis directly. Please note: disabling essential cookies may impact authentication and prevent workspace features from functioning properly.
        </p>
        <div style={{ padding: '14px', background: 'var(--c-warning-bg, #FEF3C7)', border: '1.5px solid var(--c-warning, #D97706)', borderRadius: '8px', fontSize: '13px', color: 'var(--c-warning-text, #92400E)', lineHeight: 1.6, marginBottom: '16px' }}>
          <strong>Note:</strong> Cursis fully respects the <em>Do Not Track (DNT)</em> and <em>Global Privacy Control (GPC)</em> browser signals by default.
        </div>
        <CookiePreferenceButton className="policy-cookie-button" />
      </section>
    </PolicyLayout>
  );
}
