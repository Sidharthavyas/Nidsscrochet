// pages/international.js
// International orders landing page: how customers outside India order, pay
// and receive handmade crochet. Targets searches such as "handmade crochet
// gifts from India", "crochet gifts Dubai / UAE / USA" and gifts for family in
// India from abroad. Facts confirmed by the owner (Dec 2026): orders are taken
// on WhatsApp only (never through website checkout); payment by bank transfer
// in the customer's currency, card link only once INTERNATIONAL_CARD_LINK_LIVE
// is true; shipping is quoted per order before payment (a single plushie to
// the USA by economy post cost about ₹1,100 and took about a month). Courier and transit time are
// confirmed per order, so no fixed courier or delivery days are promised here.

import Head from 'next/head';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import guideStyles from '../styles/Guide.module.css';
import { BRAND, CITY } from '../lib/seo';
import { WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';
import { safeJsonLd } from '../lib/jsonLd';
import { SITE_URL } from '../lib/slug';
import { FREE_SHIPPING_FROM } from '../lib/shipping';
import {
  INTERNATIONAL_CARD_LINK_LIVE,
  INTERNATIONAL_COUNTRIES,
  INTERNATIONAL_PATH,
  INTERNATIONAL_PAYMENT_SENTENCE,
  INTERNATIONAL_TRANSFER_CURRENCIES,
} from '../lib/policy';
import { INTERNATIONAL_MARKETS } from '../lib/internationalMarkets';

const MARKET_BY_CODE = Object.fromEntries(INTERNATIONAL_MARKETS.map((m) => [m.code, m]));

const PAGE_URL = `${SITE_URL}${INTERNATIONAL_PATH}`;
const TITLE = `Handmade Crochet Gifts from India, Shipped Worldwide | ${BRAND}`;
const DESCRIPTION = `Handmade crochet bouquets, plushies and keychains from ${CITY}, shipped to the UAE, USA, Canada, Australia and more. Shipping is quoted before you pay.`;
const ORDER_MESSAGE = "Hi Nidsscrochet! I'm outside India and would love to order. My country and city: ";

const STEPS = [
  { title: 'Choose your pieces', text: 'Browse the collections on this website, or ask for our photo catalogue on WhatsApp. Custom colours and designs are welcome.' },
  { title: 'Message us with your country', text: `Send the pieces you like and your country and city on WhatsApp (${WHATSAPP_DISPLAY}).` },
  { title: 'Get your quote', text: 'We confirm the making time, the courier, the shipping cost to your address and the total before you pay anything.' },
  { title: 'Pay securely', text: INTERNATIONAL_PAYMENT_SENTENCE },
  { title: 'Handmade and shipped', text: 'Your order is crocheted by hand, packed carefully and shipped with tracking, which we share with you.' },
];

const FAQS = [
  {
    q: 'Do you ship crochet gifts outside India?',
    a: `Yes. ${BRAND} ships handmade crochet bouquets, plushies, keychains and custom gifts from ${CITY}, India to countries including ${INTERNATIONAL_COUNTRIES.map((c) => c.name).join(', ')}, and to other countries on request.`,
  },
  {
    q: 'How do I pay from outside India?',
    a: `${INTERNATIONAL_PAYMENT_SENTENCE} We never ask for card details on WhatsApp.`,
  },
  {
    q: 'How much does international shipping cost?',
    a: 'It depends on the weight of the order and your country, so we quote it before you pay. As an example, a single plushie to the USA by economy post has cost about ₹1,100; express courier costs more but arrives far faster. Several pieces in one parcel usually work out cheaper per piece.',
  },
  {
    q: 'How long will my order take to arrive?',
    a: 'Each piece is made to order, which usually takes 7 to 14 days. After dispatch, express courier usually delivers within about a week to most countries; economy post is cheaper but can take several weeks. We tell you the expected time before you pay, and share tracking once it ships.',
  },
  {
    q: 'Will I have to pay customs duty?',
    a: 'Some countries charge import duty or taxes on parcels, collected from the receiver by the courier or postal service. This depends on your country and the value of the order, so check your local rules for gift and small parcels. We include a clear invoice with every international parcel.',
  },
  {
    q: 'Can I send a gift to my family in India from abroad?',
    a: `Yes. Message us on WhatsApp with the pieces and the Indian delivery address, pay from abroad with the payment details we send, and we deliver within India. Delivery within India is free on orders of ₹${FREE_SHIPPING_FROM.toLocaleString('en-IN')} or more.`,
  },
];

export default function International() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        about: { '@id': `${SITE_URL}#organization` },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'International orders', item: PAGE_URL },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${PAGE_URL}#faq`,
        mainEntity: FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={PAGE_URL} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={PAGE_URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:image" content={`${SITE_URL}/og-image.jpg`} />
        <meta name="twitter:card" content="summary_large_image" />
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
          <span className={styles.breadcrumbCurrent}>International orders</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>Worldwide shipping</p>
          <h1>Handmade Crochet Gifts from India, Shipped to You</h1>
          <p className={styles.intro}>
            Every {BRAND} piece is crocheted by hand in India. Customers abroad, and families
            sending gifts home, order with us on WhatsApp, pay securely online, and receive their
            bouquets, plushies and keychains by tracked courier.
          </p>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(ORDER_MESSAGE)}
              data-cta="international_hero_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Order on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>Browse collections</Link>
          </div>
        </header>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>How international orders work</h2>
          <ol className={guideStyles.list}>
            {STEPS.map((step) => (
              <li key={step.title}><strong>{step.title}.</strong> {step.text}</li>
            ))}
          </ol>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Where we ship</h2>
          <p>We regularly ship to these countries, and to most other countries on request.</p>
          <ul className={guideStyles.cards}>
            {INTERNATIONAL_COUNTRIES.map((country) => (
              <li key={country.code}>
                <div className={guideStyles.card}>
                  <strong>
                    {MARKET_BY_CODE[country.code] ? (
                      <Link href={`${INTERNATIONAL_PATH}/${MARKET_BY_CODE[country.code].slug}`}>{country.name}</Link>
                    ) : country.name}
                  </strong>
                  <span>{country.note}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Paying from abroad</h2>
          <div className={guideStyles.tableWrap} role="region" aria-label="Ways to pay from abroad" tabIndex={0}>
            <table className={guideStyles.table}>
              <thead>
                <tr><th scope="col">Method</th><th scope="col">Best for</th><th scope="col">How it works</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Bank transfer in your currency</th><td>All orders</td><td>Pay in {INTERNATIONAL_TRANSFER_CURRENCIES.join(', ')} and more from your own bank, much like a local transfer; we send the details with your quote</td></tr>
                {INTERNATIONAL_CARD_LINK_LIVE && (
                  <tr><th scope="row">International card</th><td>Quick, smaller orders</td><td>Pay with Visa or Mastercard through a secure payment link</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p>Prices on this website are in Indian rupees (₹). Your quote shows the total, including shipping, before you pay. Orders from abroad are placed on WhatsApp; website checkout delivers within India only.</p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>What travels best</h2>
          <p>
            Keychains, plushies and single forever flowers are light and pack small, so they are the
            most economical to ship. Bouquets travel well too: they are packed in a sturdy box so the
            flowers keep their shape. Crochet pieces never wilt, so they arrive looking exactly as
            they left our studio.
          </p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Sending a gift to family in India?</h2>
          <p>
            Living abroad and want to surprise someone at home? Choose a piece, send us the Indian
            delivery address on WhatsApp, and pay from abroad. We deliver anywhere
            in India, and delivery is free on orders of ₹{FREE_SHIPPING_FROM.toLocaleString('en-IN')} or more.
            See <Link href="/send-gifts-to-india">sending a gift to India from abroad</Link>.
          </p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Why you can order from us with confidence</h2>
          <ul className={guideStyles.list}>
            <li><strong>A real, registered studio.</strong> {BRAND} is a Udyam-registered small business in {CITY}, India, and holds an Import Export Code for shipping abroad.</li>
            <li><strong>See your piece before it ships.</strong> Ask, and we send photos or a short video of your finished piece before dispatch.</li>
            <li><strong>Everything in writing first.</strong> Price, shipping, expected delivery and any import charges are in your quote before you pay.</li>
            <li><strong>Safe payment.</strong> We never ask for card numbers, passwords or one-time codes on WhatsApp.</li>
            <li><strong>Tracked delivery and damage cover.</strong> You get tracking once it ships, and transit damage is covered under our <Link href="/shipping-and-returns">shipping and returns policy</Link>.</li>
            <li><strong>Read what customers say</strong> on our <Link href="/reviews">reviews page</Link>, and our <Link href="/guides/buying-handmade-crochet-from-india-abroad">guide for buyers abroad</Link>.</li>
          </ul>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Shops and businesses abroad</h2>
          <p>
            Gift shops, cafés and companies outside India can order in bulk at wholesale prices. See{' '}
            <Link href="/bulk-orders/wholesale">wholesale crochet for shops</Link> and{' '}
            <Link href="/bulk-orders">bulk and corporate orders</Link>.
          </p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(ORDER_MESSAGE)}
              data-cta="international_footer_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Get a quote on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href="/shipping-and-returns" className={styles.secondaryButton}>Shipping &amp; returns</Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
