import Link from 'next/link';
import MarketingPage from '@/components/landing/MarketingPage';
import PricingSection from '@/components/landing/PricingSection';
import { marketingMetadata } from '@/lib/seo/marketing';

export const metadata = marketingMetadata(
  '/pricing',
  'Pricing',
  'Flat workspace pricing for Cursis: Starter ($9/mo), Pro ($20/mo Recommended with Ordis AI & My Day), or Custom Business.'
);

const pricingFaqs = [
  {
    question: 'What is the difference between Cursis Starter and Pro?',
    answer:
      'Starter ($9/mo launch rate, regular $19) includes up to 6 members, 10 projects, 5 tasks per project, and 5 Ordis AI prompts per month. Pro ($20/mo launch rate, regular $39) expands capacity to 10 members, unlimited projects and tasks, unlimited Ordis AI usage, and My Day.',
  },
  {
    question: 'Does Starter include Ordis AI or My Day?',
    answer:
      'Starter includes up to 5 Ordis AI prompts per month so your team can try AI workflows, while My Day focus planning is exclusive to Pro. Upgrade to Pro ($20/mo) for unlimited Ordis AI usage and My Day.',
  },
  {
    question: 'Who should choose Cursis Business?',
    answer:
      'Teams needing 100+ seats, custom AI agents and workflows, dedicated Ordis configuration, custom dashboards, or dedicated onboarding can request a tailored quote via Contact Sales.',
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
      intro="Flat workspace rates in USD or INR. Choose a plan for your team."
      nextStep="Ready to activate your workspace?"
    >
      <PricingSection showHeader={false} />

      <div className="lp-min-policies">
        Payments are processed via Razorpay ·{' '}
        <Link href="/refund-policy">Refund Policy</Link> ·{' '}
        <Link href="/shipping-policy">Digital Delivery</Link> ·{' '}
        <Link href="/terms">Terms</Link>
      </div>

      <section className="lp-min-faq" aria-labelledby="pricing-faq-heading">
        <h2 id="pricing-faq-heading" className="lp-min-faq-heading">
          Frequently asked questions
        </h2>
        <div className="lp-min-faq-list">
          {pricingFaqs.map((item) => (
            <details key={item.question} className="lp-min-faq-item">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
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
