// pages/guides/index.js
// Hub for the buyer guides in lib/guides.js.

import Head from 'next/head';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../../styles/Collection.module.css';
import guideStyles from '../../styles/Guide.module.css';
import { BRAND } from '../../lib/seo';
import { GUIDES } from '../../lib/guides';
import { safeJsonLd } from '../../lib/jsonLd';
import { SITE_URL } from '../../lib/slug';

const GUIDES_URL = `${SITE_URL}/guides`;
const TITLE = `Crochet Buying & Care Guides | ${BRAND}`;
const DESCRIPTION = `Honest crochet guides from the ${BRAND} studio in Mumbai: live prices, how to wash and care for crochet, gift ideas and how to spot real handmade work.`;

export default function GuidesIndex() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${GUIDES_URL}#webpage`,
        url: GUIDES_URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: GUIDES.map((g, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_URL}/guides/${g.slug}`,
            name: g.h1,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: GUIDES_URL },
        ],
      },
    ],
  };

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={GUIDES_URL} />
        <meta name="robots" content="index, follow" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={GUIDES_URL} />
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
          <span className={styles.breadcrumbCurrent}>Guides</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>From the studio</p>
          <h1>Crochet Buying &amp; Care Guides</h1>
          <p className={styles.intro}>{DESCRIPTION}</p>
        </header>

        <ul className={guideStyles.cards}>
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link href={`/guides/${g.slug}`} className={guideStyles.card}>
                <span className={styles.kicker}>{g.kicker}</span>
                <strong>{g.h1}</strong>
                <span>{g.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <SiteFooter />
    </>
  );
}
