// pages/terms.js
// Terms of Sale. Written to match how the shop actually works (lib/policy.js,
// lib/shipping.js, the checkout code). Required in substance by the Consumer
// Protection (E-Commerce) Rules 2020: seller identity and address, terms of
// the contract, payment, delivery, cancellation, returns and grievance contact.
// Have a lawyer review before relying on it.

import Head from 'next/head';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import { BRAND, CITY } from '../lib/seo';
import { DEFAULT_LEAD_MAX_DAYS } from '../lib/shipping';
import {
  BUSINESS_ADDRESS,
  BUSINESS_EMAIL,
  BUSINESS_OWNER,
  BUSINESS_TEAM,
  BUSINESS_UDYAM,
  WHATSAPP_DISPLAY,
} from '../lib/contact';
import { safeJsonLd } from '../lib/jsonLd';
import { SITE_URL } from '../lib/slug';
import { DAMAGE_REPORT_HOURS, INTERNATIONAL_ORDER_SENTENCE } from '../lib/policy';

const LAST_UPDATED = '14 December 2026';
const URL = `${SITE_URL}/terms`;
const TITLE = `Terms of Sale | ${BRAND}`;
const DESCRIPTION = `The terms for buying handmade crochet from ${BRAND}: orders, payment, made-to-order timelines, delivery, changes, damaged items and how to raise a complaint.`;

export default function Terms() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${URL}#webpage`,
        url: URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Terms of Sale', item: URL },
        ],
      },
    ],
  };

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={URL} />
        <meta name="robots" content="index, follow" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:image" content={`${SITE_URL}/og-image.jpg`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:site_name" content={BRAND} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>Terms of Sale</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>Last updated {LAST_UPDATED}</p>
          <h1>Terms of Sale</h1>
          <p className={styles.intro}>
            These terms apply when you buy from {BRAND} on www.nidsscrochet.in or by WhatsApp. Please
            read them with our <Link href="/shipping-and-returns">Shipping &amp; Returns</Link> page and
            our <Link href="/privacy-policy">Privacy Policy</Link>.
          </p>
        </header>

        <section className={styles.copySection}>
          <h2>1. Who we are</h2>
          <p>
            {BRAND} is a handmade crochet studio run by {BUSINESS_TEAM}. The business is registered as a
            sole proprietorship of {BUSINESS_OWNER} (Udyam Registration {BUSINESS_UDYAM}), {BUSINESS_ADDRESS}.
            Contact: {BUSINESS_EMAIL} · WhatsApp and phone {WHATSAPP_DISPLAY}.
          </p>

          <h2>2. Handmade pieces</h2>
          <p>
            Every piece is crocheted by hand in India. Small differences in size, colour placement and
            stitch tension between two pieces of the same design are a normal part of handmade work and
            are not defects. Photos show the design; colours can look slightly different on different
            screens.
          </p>

          <h2>3. Prices and payment</h2>
          <p>
            Prices are shown in Indian rupees (₹). Shipping charges are shown at checkout before you pay.
            Online payments are processed by Razorpay (UPI, cards, netbanking and wallets); {BRAND} never
            sees or stores your card details. Cash on Delivery is available only on pieces marked for it.
          </p>

          <h2>4. Your order</h2>
          <p>
            An online order is confirmed once Razorpay confirms the payment, and a Cash on Delivery order
            once it is placed; you receive a confirmation email either way. If we cannot fulfil an order —
            for example because a piece sold out at the same moment — we tell you and refund any payment
            to the original payment method.
          </p>

          <h2>5. Making and delivery</h2>
          <p>
            Pieces are made to order and are usually dispatched within {DEFAULT_LEAD_MAX_DAYS} working
            days; the making time for each piece is shown on its product page. Delivery times and charges
            are on the <Link href="/shipping-and-returns">Shipping &amp; Returns</Link> page. Website
            checkout delivers within India.
          </p>

          <h2>6. Changes and cancellations</h2>
          <p>
            Need to change or cancel an order? Message us on WhatsApp at {WHATSAPP_DISPLAY} as soon as
            possible after ordering. Because each piece is made for you, we can&apos;t promise a change or
            cancellation once making has started, but we will always tell you what is possible.
          </p>

          <h2>7. Returns and damaged items</h2>
          <p>
            Change-of-mind returns and exchanges are not accepted, because every piece is made to order.
            If a piece arrives damaged, message us on WhatsApp within {DAMAGE_REPORT_HOURS} hours of
            delivery with an unboxing photo or video; once confirmed, you receive a replacement or a
            refund. Full details are on the <Link href="/shipping-and-returns">Shipping &amp; Returns</Link>{' '}
            page.
          </p>

          <h2>8. Custom orders</h2>
          <p>
            Custom pieces are agreed with you on WhatsApp or Instagram. The design, price and timeline
            are confirmed before work begins, and an advance payment confirms the order.
          </p>
          <p>
            Custom pieces are made to your own design, colours or name, specially for you. Because they
            are personalised, a custom order cannot be cancelled or returned once we start making it,
            unless it arrives damaged (see section 7). We tell you this in writing before you pay. This
            applies to customers in every country, including where local consumer law gives a right to
            cancel online purchases, because that right does not cover goods made to the buyer&apos;s
            specifications or clearly personalised.
          </p>

          <h2>9. Orders from outside India</h2>
          <p>{INTERNATIONAL_ORDER_SENTENCE}</p>
          <p>
            International orders are agreed on WhatsApp, Instagram or email. Import duty and taxes charged
            by your country are paid by the receiver unless your quote says otherwise. If you live outside
            India, nothing in these terms takes away any consumer right the law of your country gives you
            that cannot be excluded by agreement. How we handle your data for international orders is set
            out in our <Link href="/privacy-policy#outside-india">Privacy Policy</Link>.
          </p>

          <h2>10. Reviews you submit</h2>
          <p>
            If you send a review or photo, you allow us to show it on this website. You can ask us to
            remove it at any time.
          </p>

          <h2>11. Complaints</h2>
          <p>
            Our Grievance Officer is {BUSINESS_OWNER} ({BUSINESS_EMAIL}, {WHATSAPP_DISPLAY}). Complaints
            are acknowledged within 48 hours and resolved within 30 days. You can also contact the National
            Consumer Helpline on 1800-11-4000 or at consumerhelpline.gov.in.
          </p>

          <h2>12. Governing law</h2>
          <p>
            These terms are governed by the laws of India, and the courts in {CITY}, Maharashtra have
            jurisdiction. Nothing in these terms limits any right you have under consumer protection law.
          </p>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
