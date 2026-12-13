import React, { Suspense } from 'react';
import LandingNav from '@/components/landing/LandingNav';
import Footer from '@/components/landing/Footer';
import WaitlistJoinedClient from '@/components/pricing/WaitlistJoinedClient';
import { marketingMetadata } from '@/lib/seo/marketing';
import '@/styles/landing.css';

export const metadata = marketingMetadata(
  '/waitlist/joined',
  "You're In — Free Plan Waitlist — Cursis",
  'Your Free Cursis plan waitlist spot is confirmed.'
);

export default function WaitlistJoinedPage() {
  return (
    <div className="lp-body">
      <LandingNav />
      <main id="main-content" className="marketing-main" tabIndex={-1}>
        <Suspense
          fallback={
            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary)' }}>
              Loading confirmation…
            </div>
          }
        >
          <WaitlistJoinedClient />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
