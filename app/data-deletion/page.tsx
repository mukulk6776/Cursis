import Link from 'next/link';
import PolicyLayout from '@/components/landing/PolicyLayout';
import { privacyContact } from '@/lib/privacy/config';
import { marketingMetadata } from '@/lib/seo/marketing';
export const metadata = marketingMetadata('/data-deletion', 'Account and Data Deletion', 'Learn how to request Cursis account closure and personal data erasure, verify your identity, and understand deletion timelines and exceptions.');
export const dynamic = 'force-dynamic';
export default function DataDeletionPage() {
  return <PolicyLayout title="Account erasure" badge="Privacy rights" activeSlug="data-deletion" lastUpdated="6 December 2026"
    contactEmail={privacyContact.email} dpoEmail={privacyContact.email} summary={<p>Request closure and erasure through the privacy centre, or revoke connected integrations immediately.</p>}>
    <section><h2>Request account erasure</h2><p><Link href="/privacy/rights">Open Privacy Centre</Link> to export data, withdraw consent and request erasure. Accepted verified requests stop account access. Eligible active data, provider copies and backups have a 90-day cleanup target, subject to legal retention and customer-controlled records. Completion requires evidence review.</p></section>
    <section><h2>Disconnect Google Calendar &amp; OAuth tokens immediately</h2><p>To revoke Cursis’s Google Calendar permission without closing your Cursis account, click <strong>Disconnect</strong> under the Meeting Link field in the Schedule Meeting dialog (this immediately revokes the OAuth token with Google and deletes the stored connection record) or revoke Cursis access via your <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">Google Account Permissions</a>. Full account erasure also removes connected integration records.</p></section>
    <section><h2>If you cannot sign in</h2><p>Cannot sign in? Email <a href={`mailto:${privacyContact.email}`}>{privacyContact.email}</a> with your account email and request. Do not send passwords. Acknowledgment target: 72 hours; resolution target: 30 calendar days. See the <Link href="/privacy">Privacy Notice</Link> for exceptions and escalation.</p></section>
  </PolicyLayout>;
}
