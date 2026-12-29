// pages/international/[country].js
// One landing page per main overseas market (/international/usa, /uae, ...),
// built from lib/internationalMarkets.js. Each page targets searches such as
// "handmade crochet gifts USA" or "crochet bouquet delivery Dubai" and sends
// visitors to WhatsApp: website checkout delivers within India only, so these
// pages never suggest buying from abroad through the cart.

import Head from 'next/head';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../../styles/Collection.module.css';
import guideStyles from '../../styles/Guide.module.css';
import { BRAND, CITY } from '../../lib/seo';
import { whatsappUrl } from '../../lib/contact';
import { safeJsonLd } from '../../lib/jsonLd';
import { SITE_URL } from '../../lib/slug';
import { INTERNATIONAL_CARD_LINK_LIVE, INTERNATIONAL_PATH } from '../../lib/policy';

const CARD_NOTE = INTERNATIONAL_CARD_LINK_LIVE
  ? ' You can also pay by international card through a secure payment link.'
  : '';
import { INTERNATIONAL_MARKETS, marketBySlug } from '../../lib/internationalMarkets';

export function getStaticPaths() {
  return {
    paths: INTERNATIONAL_MARKETS.map((m) => ({ params: { country: m.slug } })),
    fallback: false,
  };
}

export function getStaticProps({ params }) {
  const market = marketBySlug(params.country);
  if (!market) return { notFound: true };
  return { props: { slug: market.slug } };
}

function faqsFor(m) {
  return [
    {
      q: `Do you deliver handmade crochet gifts to ${m.name}?`,
      a: `Yes. ${BRAND} ships handmade crochet plushies, forever-flower bouquets, keychains and custom pieces from ${CITY}, India to ${m.cities}. Order on WhatsApp and we confirm the courier, shipping cost and total before you pay.`,
    },
    {
      q: `How do I pay from ${m.name}?`,
      a: `${m.payment}${CARD_NOTE} We never ask for card details on WhatsApp.`,
    },
    {
      q: `How long does delivery to ${m.name} take?`,
      a: `Each piece is made to order, which usually takes 7 to 14 days. ${m.delivery}`,
    },
    {
      q: `Will I pay import duty in ${m.name}?`,
      a: m.customs,
    },
    {
      q: 'Can I order on the website?',
      a: `Website checkout delivers within India only, so customers in ${m.name} order on WhatsApp. Browse the collections, send us the pieces you like with your city, and we reply with a quote.`,
    },
  ];
}

export default function CountryPage({ slug }) {
  const m = marketBySlug(slug);
  const pageUrl = `${SITE_URL}${INTERNATIONAL_PATH}/${m.slug}`;
  const title = `${m.title} | ${BRAND}`;
  const orderMessage = `Hi Nidsscrochet! I'm in ${m.name} and would love to order. My city: `;
  const faqs = faqsFor(m);
  const others = INTERNATIONAL_MARKETS.filter((x) => x.slug !== m.slug);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: title,
        description: m.description,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        about: { '@id': `${SITE_URL}#organization` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      },
      {
        '@type': 'Service',
        '@id': `${pageUrl}#service`,
        name: `Handmade crochet gifts shipped to ${m.shortName}`,
        serviceType: 'International shipping of handmade crochet gifts',
        provider: { '@id': `${SITE_URL}#organization` },
        areaServed: { '@type': 'Country', name: m.shortName, identifier: m.code },
        url: pageUrl,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'International orders', item: `${SITE_URL}${INTERNATIONAL_PATH}` },
          { '@type': 'ListItem', position: 3, name: m.shortName, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: faqs.map((item) => ({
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
        <title>{title}</title>
        <meta name="description" content={m.description} />
        <link rel="canonical" href={pageUrl} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:title" content={title} />
        <meta property="og:image" content={`${SITE_URL}/og-image.jpg`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:description" content={m.description} />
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
          <span className={styles.breadcrumbCurrent}>{m.shortName}</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>Shipping to {m.shortName}</p>
          <h1>{m.h1}</h1>
          <p className={styles.intro}>{m.intro}</p>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(orderMessage)}
              data-cta={`international_${m.slug}_hero_whatsapp`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Get a quote on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>Browse collections</Link>
          </div>
        </header>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>How ordering from {m.name} works</h2>
          <ol className={guideStyles.list}>
            <li><strong>Pick your pieces.</strong> Browse the collections on this website, or ask us for photos of anything custom.</li>
            <li><strong>Message us on WhatsApp</strong> with the pieces and your city in {m.name}.</li>
            <li><strong>Get your quote.</strong> We confirm the making time, courier, shipping cost and total before you pay.</li>
            <li><strong>Pay.</strong> {m.payment}{CARD_NOTE}</li>
            <li><strong>Handmade and shipped.</strong> We crochet your order, pack it carefully and share the tracking number.</li>
          </ol>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Popular gifts for {m.name}</h2>
          <ul className={guideStyles.list}>
            {m.occasions.map((o) => <li key={o}>{o}</li>)}
          </ul>
          <p>Most ordered from {m.shortName}: {m.popular.join('; ')}.</p>
          <div className={guideStyles.linkList}>
            <Link href="/collections/plushies">Crochet plushies</Link>
            <Link href="/collections/bouquet">Crochet bouquets</Link>
            <Link href="/collections/flowers">Forever flowers</Link>
            <Link href="/collections/keychains">Keychains</Link>
            <Link href="/collections/custom">Custom pieces</Link>
          </div>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Delivery, payment and customs</h2>
          <h3>Delivery</h3>
          <p>Every piece is made to order, usually in 7 to 14 days. {m.delivery}</p>
          <h3>Payment</h3>
          <p>{m.payment}{CARD_NOTE} Prices on this website are in Indian rupees (₹); your quote shows the exact total before you pay.</p>
          <h3>Customs and import duty</h3>
          <p>{m.customs}</p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Gifting to family in India from {m.name}?</h2>
          <p>
            You can also send a crochet gift to someone in India. Message us the piece and the Indian
            address, pay from {m.name}, and we deliver anywhere in India. More on our{' '}
            <Link href={INTERNATIONAL_PATH}>international orders page</Link>.
          </p>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(orderMessage)}
              data-cta={`international_${m.slug}_footer_whatsapp`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Order on WhatsApp <MessageCircle size={16} />
            </a>
          </div>
        </section>

        <section className={`${styles.copySection} ${guideStyles.section}`}>
          <h2>We also ship to</h2>
          <div className={guideStyles.linkList}>
            {others.map((x) => (
              <Link key={x.slug} href={`${INTERNATIONAL_PATH}/${x.slug}`}>{x.shortName}</Link>
            ))}
            <Link href={INTERNATIONAL_PATH}>All countries</Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
