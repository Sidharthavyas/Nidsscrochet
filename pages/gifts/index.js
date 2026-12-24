// pages/gifts/index.js
// Premium gift hub: links every person and occasion page in lib/gifts.js.
// Replaces the old price-led "gifts under ₹800" page, which now redirects here.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import styles from '../../styles/Collection.module.css';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { SITE_URL } from '../../lib/slug';
import { BRAND } from '../../lib/seo';
import { WHATSAPP_CUSTOM_ORDER_MESSAGE, whatsappUrl } from '../../lib/contact';
import { safeJsonLd } from '../../lib/jsonLd';
import { SHARE_HEIGHT, SHARE_WIDTH, shareImage } from '../../lib/share';
import GiftComparison from '@/components/GiftComparison';
import { GIFT_HUB, GIFT_PAGES, selectGiftProducts } from '../../lib/gifts';

const productImage = (product) => product?.images?.[0] || product?.image || '';

export default function GiftsHub({ tiles = [] }) {
  const canonical = `${SITE_URL}/gifts`;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: GIFT_HUB.h1,
        description: GIFT_HUB.metaDescription,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        provider: { '@id': `${SITE_URL}#organization` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: tiles.map((tile, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${SITE_URL}/gifts/${tile.slug}`,
            name: tile.h1,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Gifts', item: canonical },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: GIFT_HUB.faqs.map((item) => ({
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
        <title>{GIFT_HUB.title}</title>
        <meta name="description" content={GIFT_HUB.metaDescription} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={`${GIFT_HUB.h1} | ${BRAND}`} />
        <meta property="og:description" content={GIFT_HUB.metaDescription} />
        <meta property="og:site_name" content={BRAND} />
        {tiles[0]?.image && <meta property="og:image" content={shareImage(tiles[0].image)} />}
        {tiles[0]?.image && <meta property="og:image:width" content={String(SHARE_WIDTH)} />}
        {tiles[0]?.image && <meta property="og:image:height" content={String(SHARE_HEIGHT)} />}
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>Gifts</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>{GIFT_HUB.kicker}</p>
          <h1>{GIFT_HUB.h1}</h1>
          <p className={styles.intro}>{GIFT_HUB.intro}</p>
        </header>

        <div className={`${styles.hubGrid} ${styles.hubGridTen}`}>
          {tiles.map((tile) => (
            <Link key={tile.slug} href={`/gifts/${tile.slug}`} className={styles.hubTile} data-cta="gift_hub_tile">
              {tile.image && (
                <Image src={tile.image} alt={`${tile.h1} by ${BRAND}`} fill sizes="(max-width: 700px) 100vw, 33vw" />
              )}
              <span className={styles.hubOverlay} />
              <span className={styles.hubCopy}>
                <span className={styles.hubTitle}>{tile.nav}</span>
                <span className={styles.hubCount}>{tile.kicker}</span>
              </span>
            </Link>
          ))}
        </div>

        <section className={styles.copySection}>
          <h2>Something only they will have</h2>
          <p>
            Every gift on this site can be made personal: their favourite colours, an initial crocheted into a heart, a
            flower they love, their pet, or the two of you as a pair of couple dolls. Tell us who it is for and we will
            confirm the design and price before you pay.
          </p>
          <div className={styles.ctaRow}>
            <a
              href={whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE)}
              data-cta="gift_hub_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Plan a custom gift <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>
              Browse every collection <ArrowRight size={15} />
            </Link>
          </div>

          <h2 style={{ marginTop: '3rem' }}>How crochet compares with other gifts</h2>
          <GiftComparison />

          <h2 style={{ marginTop: '3rem' }}>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {GIFT_HUB.faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();
    const all = await Product.find({ active: true })
      .select('_id slug name price salePrice image images stock')
      .lean();
    // Each tile shows the lead piece of its own page, skipping images already
    // used, so the hub does not repeat the same bouquet eight times.
    const used = new Set();
    const tiles = GIFT_PAGES.map((page) => {
      const picks = selectGiftProducts(page, all);
      const lead = picks.find((p) => productImage(p) && !used.has(productImage(p))) || picks[0];
      if (lead) used.add(productImage(lead));
      return { slug: page.slug, nav: page.nav, h1: page.h1, kicker: page.kicker, image: productImage(lead) || '' };
    });
    return { props: { tiles }, revalidate: 300 };
  } catch (error) {
    console.error('gifts hub getStaticProps error:', error);
    throw error;
  }
}
