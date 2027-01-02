// pages/commission.js
// The studio's main route to an order: tell the story, open WhatsApp.
// Copy, form choices and the WhatsApp message live in lib/commission.js.

import { useEffect, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowRight } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import CommissionForm from '@/components/CommissionForm';
import styles from '../styles/Commission.module.css';
import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { SITE_URL, productPath } from '../lib/slug';
import { BRAND } from '../lib/seo';
import { safeJsonLd } from '../lib/jsonLd';
import { COMMISSION_EXAMPLES, COMMISSION_FAQS, COMMISSION_PATH, COMMISSION_STEPS, PROCESS_NAME } from '../lib/commission';
import { loadPublicPlaces } from '../lib/commissionPlacesServer';
import { shareImage } from '../lib/share';

const TITLE = 'Commission a Custom Crochet Piece, Made by Hand | Nidsscrochet';
const DESCRIPTION =
  'Commission a crochet bouquet, portrait doll or character, designed with you and made by hand by our artists. Share your idea on WhatsApp.';

export default function CommissionPage({ examples = [], places = null }) {
  const router = useRouter();
  const canonical = `${SITE_URL}${COMMISSION_PATH}`;
  const [piece, setPiece] = useState('');

  // /commission?piece=… is how product pages pass on the piece being viewed.
  useEffect(() => {
    if (!router.isReady) return;
    const value = Array.isArray(router.query.piece) ? router.query.piece[0] : router.query.piece;
    setPiece(String(value || '').slice(0, 120));
  }, [router.isReady, router.query.piece]);

  const hero = examples[0];
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${canonical}#service`,
        name: 'Custom crochet commissions',
        serviceType: 'Custom handmade crochet',
        description: DESCRIPTION,
        url: canonical,
        provider: { '@type': 'Organization', '@id': `${SITE_URL}#organization`, name: BRAND, url: `${SITE_URL}/` },
        areaServed: { '@type': 'Country', name: 'India' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Commission a piece', item: canonical },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: COMMISSION_FAQS.map((item) => ({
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
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        {hero && <meta property="og:image" content={shareImage(hero.image)} />}
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <section className={styles.hero} id="start">
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>By commission</p>
            <h1>Commission a crochet piece made for one person.</h1>
            <p className={styles.lead}>
              Tell us who it is for. We design it with you, agree the price, then our artists make it by hand.
            </p>
            {places && (
              <div className={styles.places}>
                <strong>{places.line}</strong>
                <p>
                  We limit custom designs to {places.limit} a month, so each one gets proper time. Your place is yours once we have agreed the design and you have paid the advance. Pieces from <Link href="/collections">our shop</Link> do not use a place.
                </p>
              </div>
            )}
            {hero && (
              <div className={styles.heroImage}>
                <Image src={hero.image} alt={`${hero.name}, handmade by ${BRAND}`} fill priority sizes="(max-width: 900px) 100vw, 45vw" />
              </div>
            )}
          </div>
          <CommissionForm piece={piece} onClearPiece={() => setPiece('')} />
        </section>

        <section className={styles.section} aria-labelledby="how-heading">
          <h2 id="how-heading">{PROCESS_NAME}: how a commission works</h2>
          <ol className={styles.steps}>
            {COMMISSION_STEPS.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {examples.length > 0 && (
          <section className={styles.section} aria-labelledby="examples-heading">
            <h2 id="examples-heading">Pieces to start from</h2>
            <div className={styles.examples}>
              {examples.map((item) => (
                <Link key={item.href} href={item.href} className={styles.example}>
                  <span className={styles.exampleImage}>
                    <Image src={item.image} alt={item.name} fill sizes="(max-width: 700px) 50vw, 25vw" />
                  </span>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </Link>
              ))}
            </div>
            <Link href="/collections" className={styles.textLink}>See every piece in the shop <ArrowRight size={15} /></Link>
          </section>
        )}

        <section className={styles.section} aria-labelledby="commission-faq">
          <h2 id="commission-faq">Before you ask</h2>
          <div className={styles.faqs}>
            {COMMISSION_FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
          <p className={styles.more}>
            Ordering for a company or an event? <Link href="/bulk-orders">See bulk and corporate orders</Link>.
          </p>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();
    const products = await Product.find({ active: true }).select('_id slug name image images').lean();
    const examples = COMMISSION_EXAMPLES.map(({ slug, title, text }) => {
      const product = products.find((p) => p.slug === slug && (p.images?.[0] || p.image));
      return product && {
        title,
        text,
        name: product.name,
        image: product.images?.[0] || product.image,
        href: productPath(product),
      };
    }).filter(Boolean);
    return { props: { examples: JSON.parse(JSON.stringify(examples)), places: await loadPublicPlaces() }, revalidate: 300 };
  } catch (error) {
    // Throw so ISR keeps the last good page.
    console.error('commission getStaticProps error:', error);
    throw error;
  }
}
