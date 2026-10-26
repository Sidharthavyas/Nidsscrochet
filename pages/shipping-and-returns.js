// pages/shipping-and-returns.js
// Shipping, returns and international orders. The policy values live in
// lib/policy.js so this page and the product JSON-LD can never disagree.
// Reuses the collection page styles so it matches the storefront.

import Head from 'next/head';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import { BRAND, CITY } from '../lib/seo';
import { DEFAULT_LEAD_MAX_DAYS } from '../lib/shipping';
import { WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';
import { safeJsonLd } from '../lib/jsonLd';
import { SITE_URL } from '../lib/slug';
import {
  DAMAGE_REPORT_HOURS,
  POLICY_URL,
  SHIPPING_RATES_SENTENCE,
  TRANSIT_DAYS,
} from '../lib/policy';

const TITLE = `Shipping, Returns & International Orders | ${BRAND}`;
const DESCRIPTION = `How ${BRAND} ships handmade crochet across India, what happens if a piece arrives damaged, and how to order from outside India on WhatsApp.`;

const DAMAGE_MESSAGE = 'Hi Nidhi, my order arrived damaged. Sharing my order details and unboxing photos/video.';
const INTERNATIONAL_MESSAGE = "Hi Nidhi! I'm outside India and would love to order. Could you share shipping options for my country?";

const FAQS = [
  {
    q: 'Can I return a crochet piece if I change my mind?',
    a: `No. Every piece is crocheted to order by hand, so change-of-mind returns and exchanges are not accepted. If you are unsure about a colour or size, message Nidhi on WhatsApp at ${WHATSAPP_DISPLAY} before you order.`,
  },
  {
    q: 'What if my order arrives damaged?',
    a: `Message Nidhi on WhatsApp within ${DAMAGE_REPORT_HOURS} hours of delivery with your order details and an unboxing photo or video showing the damage. Once it is confirmed, you get a replacement or a refund.`,
  },
  {
    q: 'How long does delivery take within India?',
    a: `Pieces are crocheted to order and usually dispatched from ${CITY} within ${DEFAULT_LEAD_MAX_DAYS} working days, then typically arrive ${TRANSIT_DAYS.min} to ${TRANSIT_DAYS.max} days after dispatch. The exact making time is shown on each product page.`,
  },
  {
    q: 'Do you ship outside India?',
    a: `Yes, international orders are arranged on WhatsApp. Message Nidhi at ${WHATSAPP_DISPLAY} with the piece you want and your country, and she will confirm the shipping cost before you pay. Website checkout currently delivers within India only.`,
  },
];

export default function ShippingAndReturns() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${POLICY_URL}#webpage`,
        url: POLICY_URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        breadcrumb: { '@id': `${POLICY_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${POLICY_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Shipping & returns', item: POLICY_URL },
        ],
      },
    ],
  };

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={POLICY_URL} />
        <meta name="robots" content="index, follow" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={POLICY_URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>Shipping &amp; returns</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>Good to know</p>
          <h1>Shipping, Returns &amp; International Orders</h1>
          <p className={styles.intro}>
            Every {BRAND} piece is crocheted to order by Nidhi Tripathi in {CITY}. Here is how your order
            reaches you, what happens if something arrives damaged, and how to order from outside India.
          </p>
        </header>

        <section className={styles.copySection}>
          <h2>Shipping within India</h2>
          <p>
            Pieces are made to order, so each one is usually dispatched from {CITY} within{' '}
            {DEFAULT_LEAD_MAX_DAYS} working days; the exact making time is shown on each product page.
            After dispatch, delivery typically takes {TRANSIT_DAYS.min} to {TRANSIT_DAYS.max} days
            depending on your city.
          </p>
          <p>{SHIPPING_RATES_SENTENCE}</p>
          <p>
            You can follow your order from <Link href="/orders">My orders</Link>. Need it by a particular
            date? Message Nidhi on WhatsApp before ordering so she can confirm the timeline.
          </p>

          <h2>Returns and damaged items</h2>
          <p>
            Because every piece is crocheted by hand specifically for you, change-of-mind returns and
            exchanges are not accepted. Small differences between two pieces of the same design are a
            normal part of handmade work.
          </p>
          <h3>If your order arrives damaged</h3>
          <p>
            Message Nidhi on WhatsApp at {WHATSAPP_DISPLAY} within {DAMAGE_REPORT_HOURS} hours of
            delivery, with your order details and an unboxing photo or video that shows the damage. Once
            it is confirmed, you will get a replacement or a refund. Refunds for online payments go back
            to the original payment method.
          </p>
          <p>
            Need to change something about an order? Message on WhatsApp as soon as possible after
            ordering.
          </p>

          <h2>Custom orders</h2>
          <p>
            Custom pieces are designed with you on WhatsApp. Nidhi confirms the design, price and
            timeline first, and an advance confirms the order before work begins.
          </p>

          <h2>Ordering from outside India</h2>
          <p>
            Website checkout currently delivers within India only, but international orders are welcome
            on WhatsApp. Send Nidhi the piece you would like and your country, and she will confirm the
            shipping cost and how to pay before anything is made.
          </p>

          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(INTERNATIONAL_MESSAGE)}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Ask about international shipping <MessageCircle size={16} />
            </a>
            <a
              href={whatsappUrl(DAMAGE_MESSAGE)}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.secondaryButton}
            >
              Report a damaged order
            </a>
          </div>

          <h2 style={{ marginTop: '3rem' }}>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
