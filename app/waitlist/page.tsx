import React, { Suspense } from 'react';
import LandingNav from '@/components/landing/LandingNav';
import Footer from '@/components/landing/Footer';
import WaitlistPageClient from '@/components/pricing/WaitlistPageClient';
import { marketingMetadata } from '@/lib/seo/marketing';
import '@/styles/landing.css';

export const metadata = marketingMetadata(
  '/waitlist',
  'Free Plan Waitlist — Cursis',
  'Join the 300-spot waitlist for the Free Cursis workspace plan. Manage your team, not your templates.'
);

export default function WaitlistPage() {
  return (
    <div className="lp-body">
      <LandingNav />
      <main id="main-content" className="marketing-main" tabIndex={-1}>
        <Suspense
          fallback={
            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary)' }}>
              Loading waitlist…
            </div>
          }
        >
          <WaitlistPageClient />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
