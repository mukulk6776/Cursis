import Link from 'next/link';
import MarketingPage from '@/components/landing/MarketingPage';
import PricingSection from '@/components/landing/PricingSection';
import { marketingMetadata } from '@/lib/seo/marketing';

export const metadata = marketingMetadata(
  '/pricing',
  'Pricing',
  'Simple flat workspace pricing for Cursis: Free ($0), Starter ($9/mo), Pro ($20/mo Recommended with Ordis AI & My Day), or Custom Business.'
);

const pricingFaqs = [
  {
    question: 'What is the difference between Cursis Starter and Pro pricing?',
    answer:
      'Starter ($9/mo launch price, regular $19) includes up to 6 team members, 10 projects, and 5 tasks per project. Pro ($20/mo launch price, regular $39) expands capacity to 10 members, unlimited projects and tasks, and unlocks both Ordis AI and the My Day focus planner.',
  },
  {
    question: 'Does Starter include Ordis AI or My Day?',
    answer:
      'No. Ordis AI Copilot, My Day daily focus planning, and live Team Pulse are included starting on the Pro tier ($20/mo) and custom Business deployments.',
  },
  {
    question: 'Who should choose Cursis Business?',
    answer:
      'Organizations needing custom team setup (100+ seats), bespoke AI agents and workflows, dedicated Ordis AI configuration, custom dashboards, or dedicated onboarding can request a tailored quote via Contact Sales.',
  },
];

const pricingSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      name: 'CURSIS',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: 'https://cursis.in/pricing',
      offers: [
        {
          '@type': 'Offer',
          name: 'Starter Plan',
          price: '9',
          priceCurrency: 'USD',
          description: '6 team members, 10 projects, 5 tasks per project.',
          url: 'https://cursis.in/pay?plan=starter',
        },
        {
          '@type': 'Offer',
          name: 'Pro Plan',
          price: '20',
          priceCurrency: 'USD',
          description: '10 team members, unlimited projects and tasks, Ordis AI, and My Day.',
          url: 'https://cursis.in/pay?plan=pro',
        },
        {
          '@type': 'Offer',
          name: 'Business Plan',
          description: 'Custom enterprise AI agents, dashboards, and dedicated onboarding.',
          url: 'https://cursis.in/contact?plan=business',
        },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: pricingFaqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ],
};

export default function Pricing() {
  return (
    <MarketingPage
      title="Simple, transparent pricing."
      intro="Launch rates in USD or INR. Start free or upgrade anytime as your team grows."
      nextStep="Ready to get started?"
    >
      <PricingSection showHeader={false} />

      <div className="marketing-card" style={{ marginTop: '20px', padding: '18px 22px' }}>
        <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.6 }}>
          Payments are processed securely via Razorpay. Cancel anytime —{' '}
          <Link href="/refund-policy">read our Cancellation &amp; Refund Policy</Link>,{' '}
          <Link href="/shipping-policy">Digital Delivery Policy</Link>, and{' '}
          <Link href="/terms">Terms of Service</Link>.
        </p>
      </div>

      <section className="marketing-card" aria-labelledby="pricing-faq-heading" style={{ marginTop: '16px', padding: '20px 22px' }}>
        <h2 id="pricing-faq-heading" style={{ margin: '0 0 12px', fontSize: '17px' }}>
          Common questions about Cursis pricing
        </h2>
        <div style={{ display: 'grid', gap: '12px' }}>
          {pricingFaqs.map((item) => (
            <div key={item.question}>
              <h3 style={{ margin: '0 0 4px', fontSize: '14.5px' }}>{item.question}</h3>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary, #575652)', lineHeight: 1.55 }}>{item.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingSchema).replace(/</g, '\\u003c') }}
      />
    </MarketingPage>
  );
}
