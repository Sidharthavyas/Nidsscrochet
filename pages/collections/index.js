// pages/collections/index.js
// Hub page. Gives crawlers (and shoppers) one clean place that links to every
// category page, instead of relying on homepage anchor links.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import styles from '../../styles/Collection.module.css';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { SITE_URL, slugify } from '../../lib/slug';
import { safeJsonLd } from '../../lib/jsonLd';

const cleanName = (value = '') =>
  value
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .trim();

const numericPrice = (value) => Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, '')) || 0;
const effectivePrice = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};

export default function CollectionsHub({ collections, totalProducts }) {
  const canonical = `${SITE_URL}/collections`;
  const description = `Shop ${totalProducts} handmade crochet pieces: bouquets, flowers, plushies, keychains, dolls and custom gifts. Crocheted by hand in India, delivered across India.`;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: 'All Crochet Collections | Nidsscrochet',
        description,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: collections.length,
          itemListElement: collections.map((c, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: cleanName(c.name),
            url: `${SITE_URL}/collections/${slugify(c.name)}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Collections', item: canonical },
        ],
      },
    ],
  };

  return (
    <>
      <Head>
        <title>All Crochet Collections — Handmade in India | Nidsscrochet</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content="All Crochet Collections | Nidsscrochet" />
        <meta property="og:image" content={`${SITE_URL}/og-image.jpg`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:description" content={description} />
        <meta property="og:site_name" content="Nidsscrochet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
        />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>Collections</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>The whole little world</p>
          <h1>Crochet collections</h1>
          <p className={styles.intro}>
            {totalProducts} handmade pieces across {collections.length} collections — bouquets,
            plushies, keychains and keepsakes, all crocheted by hand by our artists in Mumbai and across India
            and delivered across India.
          </p>
        </header>

        <div className={styles.hubGrid}>
          {collections.map((collection) => (
            <Link
              key={collection.name}
              href={`/collections/${slugify(collection.name)}`}
              className={styles.hubTile}
            >
              {collection.image && (
                <Image
                  src={collection.image}
                  alt={`Handmade crochet ${cleanName(collection.name).toLowerCase()} by Nidsscrochet`}
                  fill
                  sizes="(max-width: 700px) 100vw, 33vw"
                />
              )}
              <span className={styles.hubOverlay} />
              <span className={styles.hubCopy}>
                <span className={styles.hubTitle}>{cleanName(collection.name)}</span>
                <span className={styles.hubCount}>
                  {collection.count} {collection.count === 1 ? 'piece' : 'pieces'} · from ₹
                  {collection.minPrice}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();

    const products = await Product.find({ active: true })
      .select('category name price salePrice image images featured')
      .sort({ featured: -1, createdAt: -1 })
      .lean();

    const grouped = new Map();
    for (const product of products) {
      if (!product.category) continue;
      const bucket = grouped.get(product.category) || {
        name: product.category,
        count: 0,
        image: '',
        minPrice: Infinity,
      };
      bucket.count += 1;
      if (!bucket.image) bucket.image = product.images?.[0] || product.image || '';
      const price = effectivePrice(product);
      if (Number.isFinite(price) && price > 0) bucket.minPrice = Math.min(bucket.minPrice, price);
      grouped.set(product.category, bucket);
    }

    const collections = [...grouped.values()]
      .map((c) => ({ ...c, minPrice: Number.isFinite(c.minPrice) ? Math.round(c.minPrice) : 0 }))
      .sort((a, b) => b.count - a.count);

    return {
      props: {
        collections: JSON.parse(JSON.stringify(collections)),
        totalProducts: products.length,
      },
      revalidate: 300,
    };
  } catch (error) {
    // Throw so ISR keeps the last good page instead of caching an empty hub.
    console.error('collections hub error:', error);
    throw error;
  }
}
