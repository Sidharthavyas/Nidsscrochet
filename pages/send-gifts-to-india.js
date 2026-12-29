// pages/send-gifts-to-india.js
// For people living abroad (NRIs and friends of Indian families) who want a
// handmade gift delivered to someone in India. Targets searches such as
// "send gifts to India from USA", "Rakhi gift delivery India from abroad" and
// "send gift to Mumbai from Dubai".
//
// Only claims what the studio actually does (Dec 2026): orders on WhatsApp,
// payment from abroad by bank transfer in the buyer's currency, made to order
// in 7 to 14 days, delivered anywhere in India by courier in about 3 to 7
// days, free delivery from ₹1,600. No same-day delivery is promised.

import Head from 'next/head';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import guideStyles from '../styles/Guide.module.css';
import { BRAND, CITY } from '../lib/seo';
import { whatsappUrl } from '../lib/contact';
import { safeJsonLd } from '../lib/jsonLd';
import { SITE_URL } from '../lib/slug';
import { FREE_SHIPPING_FROM } from '../lib/shipping';
import { INTERNATIONAL_PATH, INTERNATIONAL_PAYMENT_SENTENCE, TRANSIT_DAYS } from '../lib/policy';

const PATH = '/send-gifts-to-india';
const PAGE_URL = `${SITE_URL}${PATH}`;
const TITLE = `Send Handmade Gifts to India from Abroad | Crochet Gifts | ${BRAND}`;
const H1 = 'Send a Handmade Gift to India from Anywhere in the World';
const DESCRIPTION = `Living abroad? Send handmade crochet bouquets and plushies to family anywhere in India. Order on WhatsApp and pay from abroad in your own currency.`;
const ORDER_MESSAGE = "Hi Nidsscrochet! I live abroad and want to send a gift to someone in India. I'm in (country): ";
const FREE_FROM = `₹${FREE_SHIPPING_FROM.toLocaleString('en-IN')}`;

const OCCASIONS = [
  ['Raksha Bandhan', 'A crochet rakhi-day gift for your sibling that lasts far longer than sweets. Order about three weeks before Rakhi.'],
  ['Diwali', 'Forever-flower bouquets and plushies for the family at home, made and delivered in time for the festival.'],
  ['Birthdays and anniversaries', 'A bouquet that never wilts, or a custom plushie of a pet or favourite character.'],
  ["Mother's Day and parents' anniversaries", 'Roses, tulips or sunflowers in the colours your mother loves.'],
  ['New babies and baby showers', 'Soft plushies, with stitched features for little ones when you ask.'],
  ["Valentine's Day", 'Crochet roses and couple keychains for someone special in India.'],
];

const FAQS = [
  {
    q: 'Can I send a gift to India if I live abroad?',
    a: `Yes. Message us on WhatsApp from any country with the piece you like and the delivery address in India. We confirm the price, delivery charge and dates, you pay from abroad, and we deliver anywhere in India from our studio in ${CITY}.`,
  },
  {
    q: 'How do I pay from outside India?',
    a: `${INTERNATIONAL_PAYMENT_SENTENCE} You can pay before the order is made, and we never ask for card details on WhatsApp.`,
  },
  {
    q: 'How long does delivery in India take?',
    a: `Each piece is made to order, usually in 7 to 14 days, then delivered by courier in about ${TRANSIT_DAYS.min} to ${TRANSIT_DAYS.max} days. For a festival or birthday, order about three weeks ahead. We do not offer same-day delivery.`,
  },
  {
    q: 'How much is delivery within India?',
    a: `Delivery anywhere in India is free on orders of ${FREE_FROM} or more; below that a small delivery charge applies, which we include in your quote.`,
  },
  {
    q: 'Can the gift be a surprise?',
    a: "Yes. Tell us it's a surprise and share the receiver's phone number only for the courier. We send you the tracking details so you can follow the parcel from abroad.",
  },
  {
    q: 'Which cities do you deliver to?',
    a: 'Anywhere in India that our courier partners reach, including Mumbai, Delhi, Bengaluru, Hyderabad, Pune, Chennai, Kolkata, Ahmedabad and smaller towns.',
  },
];

export default function SendGiftsToIndia() {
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
        '@type': 'Service',
        '@id': `${PAGE_URL}#service`,
        name: 'Handmade crochet gifts delivered in India, ordered from abroad',
        serviceType: 'Gift delivery in India for customers living abroad',
        provider: { '@id': `${SITE_URL}#organization` },
        areaServed: { '@type': 'Country', name: 'India', identifier: 'IN' },
        url: PAGE_URL,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'International orders', item: `${SITE_URL}${INTERNATIONAL_PATH}` },
          { '@type': 'ListItem', position: 3, name: 'Send gifts to India', item: PAGE_URL },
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href={INTERNATIONAL_PATH}>International orders</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>Send gifts to India</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>For family and friends abroad</p>
          <h1>{H1}</h1>
          <p className={styles.intro}>
            Miss a birthday, Rakhi or Diwali at home? Choose a handmade crochet bouquet, plushie or
            keychain, pay from wherever you live, and we deliver it to your loved one anywhere in India.
            Delivery in India is free from {FREE_FROM}.
          </p>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(ORDER_MESSAGE)}
              data-cta="send_gifts_india_hero_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Send a gift on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>Browse gifts</Link>
          </div>
        </header>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>How it works</h2>
          <ol className={guideStyles.list}>
            <li><strong>Pick a gift.</strong> Browse the collections, or ask us for something custom.</li>
            <li><strong>Message us on WhatsApp</strong> with the piece, the delivery address in India and the date you have in mind.</li>
            <li><strong>Get your quote.</strong> We confirm the price, delivery charge and dates before you pay.</li>
            <li><strong>Pay from abroad.</strong> {INTERNATIONAL_PAYMENT_SENTENCE}</li>
            <li><strong>We make and deliver it.</strong> Your gift is crocheted by hand in India, packed and sent by courier, and we share the tracking with you.</li>
          </ol>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Gifts for every occasion at home</h2>
          <ul className={guideStyles.cards}>
            {OCCASIONS.map(([name, text]) => (
              <li key={name}>
                <div className={guideStyles.card}>
                  <strong>{name}</strong>
                  <span>{text}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className={guideStyles.linkList}>
            <Link href="/collections/bouquet">Crochet bouquets</Link>
            <Link href="/collections/plushies">Crochet plushies</Link>
            <Link href="/collections/keychains">Keychains</Link>
            <Link href="/collections/custom">Custom gifts</Link>
            <Link href="/gifts">Gifts by person &amp; occasion</Link>
          </div>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Why a crochet gift travels better than flowers or sweets</h2>
          <p>
            Fresh flowers sent from abroad wilt within a week, and sweets are gone in a day. A crochet
            bouquet or plushie stays on a shelf for years, needs no water and causes no pollen
            allergies, so the person at home keeps something that reminds them of you. See our{' '}
            <Link href="/guides/crochet-flowers-vs-real-flowers">crochet vs real flowers guide</Link>.
          </p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Plan ahead</h2>
          <p>
            Everything is made by hand to order: allow 7 to 14 days to make your gift and about{' '}
            {TRANSIT_DAYS.min} to {TRANSIT_DAYS.max} days for delivery in India. For Rakhi, Diwali or a
            birthday, message us about three weeks before. We do not offer same-day delivery.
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
              data-cta="send_gifts_india_footer_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Start your gift on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href={INTERNATIONAL_PATH} className={styles.secondaryButton}>Ordering for abroad instead?</Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
