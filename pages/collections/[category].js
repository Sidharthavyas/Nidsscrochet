// pages/collections/[category].js
// Category landing pages. These are the pages that rank for commercial searches
// like "crochet plushies", "crochet flowers mumbai" and "crochet bouquet" — the
// homepage alone cannot do that job. Copy for the commercial categories lives in
// lib/seo.js so the visible page, the metadata and the JSON-LD stay in sync.

import { withEnding } from '../../lib/metaDescription';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import CommissionCard from '@/components/CommissionCard';
import Navbar from '@/components/Navbar';
import { shareImage } from '../../lib/share';
import styles from '../../styles/Collection.module.css';
import guideStyles from '../../styles/Guide.module.css';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';

import { SITE_URL, slugify, productPath } from '../../lib/slug';
import {
  BRAND,
  CITY,
  clampMeta,
  collectionImageAlt,
  crochetPhrase,
  getCollectionSeo,
  stripEmoji,
} from '../../lib/seo';
import {
  WHATSAPP_CUSTOM_ORDER_MESSAGE,
  WHATSAPP_DISPLAY,
  whatsappUrl,
} from '../../lib/contact';
import { COMMISSION_PATH } from '../../lib/commission';
import { safeJsonLd } from '../../lib/jsonLd';
import { guidesForCollection } from '../../lib/guides';
import { excludedFromCollection, extraMembersFilter } from '../../lib/collectionMembership';
import { INTERNATIONAL_ORDER_SENTENCE } from '../../lib/policy';
import { SHIPPING_RATES_SENTENCE } from '../../lib/shipping';

const WHATSAPP_URL = whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE);

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const hasValidSale = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular;
};
const effectivePrice = (product) => (hasValidSale(product) ? product.salePrice : product?.price);
const formatPrice = (value) => `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const productImage = (product) => product?.images?.[0] || product?.image || '';

export default function CollectionPage({
  category,
  products = [],
  priceRange = { min: 0, max: 0 },
  faqs = [],
  siblings = [],
}) {
  const seo = getCollectionSeo(category);
  const title = stripEmoji(category);
  const canonical = `${SITE_URL}/collections/${slugify(category)}`;
  const count = products.length;
  const lowerPlural = seo.plural.toLowerCase();
  // Pieces open for online orders first (the sort keeps the server's order).
  const sortedProducts = [...products].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));

  // A preset may supply a complete hand-written description; otherwise compose
  // one from its lead line plus the live product count and starting price.
  const startingFrom = `${count} ${count === 1 ? 'design' : 'designs'} from ${formatPrice(priceRange.min)}`;
  const metaDescription = seo.metaDescription
    ? clampMeta(seo.metaDescription)
    : withEnding(seo.metaLead, [
        `${startingFrom}, India-wide delivery, international orders on request.`,
        `${startingFrom}, India-wide delivery.`,
        `${startingFrom}.`,
      ]);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: seo.h1,
        description: metaDescription,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        about: {
          '@type': 'Thing',
          name: `Handmade ${crochetPhrase(lowerPlural)}`,
        },
        provider: { '@id': `${SITE_URL}#organization` },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        mainEntity: {
          '@type': 'ItemList',
          '@id': `${canonical}#itemlist`,
          name: seo.h1,
          numberOfItems: count,
          itemListOrder: 'https://schema.org/ItemListOrderDescending',
          // Links only. Nesting a partial Product + Offer here made Google count
          // each piece a second time as an incomplete merchant listing (no
          // description, shipping or returns); the full data lives on the
          // product page, which is what Google's list-page guidance expects.
          itemListElement: products.map((product, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${SITE_URL}${productPath(product)}`,
            name: product.name,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Collections', item: `${SITE_URL}/collections` },
          { '@type': 'ListItem', position: 3, name: title, item: canonical },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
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
        <title>
          {priceRange.min > 0
            ? seo.title.replace('{min}', formatPrice(priceRange.min))
            : seo.title.replace(/\s*\(?from \{min\}\)?/i, '')}
        </title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={`${seo.h1} | ${BRAND}`} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        {productImage(products[0]) && (
          <meta property="og:image" content={shareImage(productImage(products[0]))} />
        )}
        {productImage(products[0]) && (
          <meta
            property="og:image:alt"
            content={collectionImageAlt(products[0], seo)}
          />
        )}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${seo.h1} | ${BRAND}`} />
        <meta name="twitter:description" content={metaDescription} />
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
          <Link href="/collections">Collections</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>{title}</span>
        </nav>

        <header className={styles.header}>
          <h1>{seo.h1}</h1>
          {/* One line, so the pieces themselves start on the first phone
              screen. The full introduction follows the grid. */}
          <p className={styles.intro}>
            Made to order by hand in India, from {formatPrice(priceRange.min)}. Delivered across India.
          </p>
        </header>

        {count > 0 ? (
          <div className={styles.grid}>
            {sortedProducts.map((product) => {
              const image = productImage(product);
              const hasSale = hasValidSale(product);
              return (
                <Link
                  key={product._id}
                  href={productPath(product)}
                  className={styles.card}
                  title={`${product.name} — handmade ${crochetPhrase(seo.singular)}`}
                >
                  <div className={styles.imageFrame}>
                    {image && (
                      <Image
                        src={image}
                        alt={collectionImageAlt(product, seo)}
                        fill
                        sizes="(max-width: 560px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    )}
                    {product.stock <= 0 && <span className={styles.soldBadge}>By commission</span>}
                  </div>
                  <h2 className={styles.cardName}>{product.name}</h2>
                  <p className={styles.cardPrice}>
                    {formatPrice(effectivePrice(product))}
                    {hasSale && (
                      <span className={styles.cardOldPrice}>{formatPrice(product.price)}</span>
                    )}
                  </p>
                </Link>
              );
            })}
            <CommissionCard cta="collection_grid_commission" fillRow />
          </div>
        ) : (
          <div className={styles.emptyState}>
            Nothing in this collection right now — more pieces are being made.
          </div>
        )}

        {/* Price answer (Dec 2026 Search Console): most near-miss searches for
            these pages are price questions ('crochet rose bouquet price',
            'spiderman crochet keychain price', 'crochet plushies price') ranking
            5-15 with almost no clicks. The question is a visible heading with a
            direct two-sentence answer and the live price of every piece. */}
        {count > 0 && priceRange.min > 0 && (
          <section className={`${styles.copySection} ${guideStyles.section}`}>
            <h2>How much do {crochetPhrase(lowerPlural)} cost?</h2>
            <p>
              {BRAND} {crochetPhrase(lowerPlural)} cost{' '}
              {priceRange.min === priceRange.max
                ? formatPrice(priceRange.min)
                : `${formatPrice(priceRange.min)} to ${formatPrice(priceRange.max)}`}{' '}
              each, depending on size, yarn and how many hours the piece takes to crochet by hand.{' '}
              {SHIPPING_RATES_SENTENCE}
            </p>
            <div className={guideStyles.tableWrap} role="region" aria-label="Prices" tabIndex={0}>
              <table className={guideStyles.table}>
                <thead>
                  <tr><th scope="col">{seo.singular.charAt(0).toUpperCase() + seo.singular.slice(1)}</th><th scope="col">Price</th></tr>
                </thead>
                <tbody>
                  {[...products]
                    .sort((a, b) => numericPrice(effectivePrice(a)) - numericPrice(effectivePrice(b)))
                    .map((product) => (
                      <tr key={product._id}>
                        <th scope="row"><Link href={productPath(product)}>{stripEmoji(product.name)}</Link></th>
                        <td>
                          {formatPrice(effectivePrice(product))}
                          {product.stock <= 0 ? ' (by commission)' : ''}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Category-specific copy: gives the page something real to rank for and
            gives shoppers (and AI answer engines) a clear description of what
            these pieces actually are. */}
        <section className={styles.copySection}>
          <p>{seo.intro} Outside India? Ask on WhatsApp.</p>
          {seo.about.map((block, index) =>
            index === 0 ? (
              <div key={block.h}>
                <h2>{block.h}</h2>
                <p>{block.p}</p>
              </div>
            ) : (
              <div key={block.h}>
                <h3>{block.h}</h3>
                <p>{block.p}</p>
              </div>
            )
          )}

          <h3>Helpful guides</h3>
          <ul className={styles.guideLinks}>
            {guidesForCollection(slugify(category)).map((guide) => (
              <li key={guide.slug}><Link href={`/guides/${guide.slug}`}>{guide.h1}</Link></li>
            ))}
          </ul>

          <div className={styles.ctaRow}>
            <Link href={COMMISSION_PATH} data-cta="collection_custom_order_button" className={styles.primaryButton}>
              Commission a piece
            </Link>
            <a
              href={WHATSAPP_URL}
              data-cta="collection_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.secondaryButton}
            >
              Ask on WhatsApp <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>
              Browse all collections <ArrowRight size={15} />
            </Link>
          </div>
          <p>
            Ordering {lowerPlural} for a company, event or shop?{' '}
            <Link href="/bulk-orders">See bulk &amp; corporate orders</Link>.
          </p>

          {siblings.length > 0 && (
            <>
              <h3>Also from our {CITY} studio</h3>
              <p>
                {siblings.map((sibling, index) => (
                  <span key={sibling.slug}>
                    {index > 0 && (index === siblings.length - 1 ? ' and ' : ', ')}
                    <Link href={`/collections/${sibling.slug}`}>{sibling.anchor}</Link>
                    {` (${sibling.count} ${sibling.count === 1 ? 'design' : 'designs'})`}
                  </span>
                ))}
                {' — all crocheted by hand by our artists and available to customise.'}
              </p>
              <div className={styles.ctaRow}>
                {siblings.map((sibling) => (
                  <Link
                    key={sibling.slug}
                    href={`/collections/${sibling.slug}`}
                    className={styles.secondaryButton}
                  >
                    Shop {sibling.anchor} <ArrowRight size={15} />
                  </Link>
                ))}
              </div>
            </>
          )}

          <h2 style={{ marginTop: '3rem' }}>
            Frequently asked questions about {crochetPhrase(lowerPlural)}
          </h2>
          <div className={styles.faqList}>
            {faqs.map((item) => (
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

export async function getStaticPaths() {
  try {
    await connectDB();
    const categories = await Product.distinct('category', { active: true });
    return {
      paths: categories
        .filter(Boolean)
        .map((name) => ({ params: { category: slugify(name) } })),
      fallback: 'blocking',
    };
  } catch (error) {
    console.error('collections getStaticPaths error:', error);
    return { paths: [], fallback: 'blocking' };
  }
}

export async function getStaticProps({ params }) {
  try {
    await connectDB();

    const allCategories = await Product.distinct('category', { active: true });
    const match = allCategories.find((name) => slugify(name) === params.category);

    if (!match) return { notFound: true, revalidate: 300 };

    // Own category plus matching pieces filed under other categories (see
    // lib/collectionMembership.js), minus anything that does not belong here.
    const slug = slugify(match);
    const extraFilter = extraMembersFilter(slug);
    const productsRaw = (
      await Product.find({
        active: true,
        ...(extraFilter ? { $or: [{ category: match }, extraFilter] } : { category: match }),
      })
        .select('_id slug name price salePrice image images stock featured category')
        .sort({ featured: -1, createdAt: -1 })
        .lean()
    ).filter(
      (product) => !excludedFromCollection(slug, product, product.category === match)
    );

    const prices = productsRaw
      .map((product) => numericPrice(effectivePrice(product)))
      .filter((n) => Number.isFinite(n) && n > 0);

    const priceRange = {
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 0,
    };

    const seo = getCollectionSeo(match);
    const lower = seo.plural.toLowerCase();
    const singular = seo.singular;

    // Internal links to the sibling collections that actually exist, with
    // descriptive anchor text instead of a bare category name.
    const siblingCounts = await Promise.all(
      allCategories
        .filter((name) => slugify(name) !== slugify(match))
        .map(async (name) => ({
          slug: slugify(name),
          anchor: getCollectionSeo(name).anchor,
          count: await Product.countDocuments({ active: true, category: name }),
        }))
    );

    const preferredOrder = seo.related || [];
    const siblings = siblingCounts
      .filter((sibling) => sibling.count > 0)
      .sort((a, b) => {
        const rankA = preferredOrder.indexOf(a.slug);
        const rankB = preferredOrder.indexOf(b.slug);
        if (rankA !== rankB) {
          return (rankA === -1 ? 99 : rankA) - (rankB === -1 ? 99 : rankB);
        }
        return b.count - a.count;
      })
      .slice(0, 3);

    const faqs = [
      ...(seo.faqs || []),
      {
        q: `How much do handmade ${crochetPhrase(lower)} cost in India?`,
        a: `${BRAND} ${crochetPhrase(lower)} range from ${formatPrice(priceRange.min)} to ${formatPrice(
          priceRange.max
        )}. Pricing depends on size, yarn quantity and how many hours the piece takes to crochet. ${SHIPPING_RATES_SENTENCE}`,
      },
      {
        q: `Are these ${crochetPhrase(lower)} really handmade?`,
        a: `Yes. Every piece is crocheted by hand by our artists in Mumbai and across India. Nothing is machine-knitted or imported and resold, which is why small differences between two of the same design are expected.`,
      },
      {
        q: `Can I order ${crochetPhrase(lower)} in custom colours?`,
        a: `Yes. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the colours, size or reference image you want. We confirm the design, price and timeline before you order. Custom pieces usually take 7 to 14 days.`,
      },
      {
        q: `Do you deliver ${crochetPhrase(lower)} in ${CITY} and across India?`,
        a: `Yes. Every piece is crocheted to order and dispatched from ${CITY} in 7 to 14 working days, then usually arrives in 3 to 7 days anywhere in India. Need it by a date? Message us on WhatsApp before ordering and we will confirm.`,
      },
      {
        q: `Can I order ${crochetPhrase(lower)} from outside India?`,
        a: INTERNATIONAL_ORDER_SENTENCE,
      },
      {
        q: `How do I care for a ${crochetPhrase(singular)}?`,
        a: `Keep it away from direct water and prolonged sunlight. Dust it with a soft dry brush or a lint roller, and spot-clean with a barely damp cloth if needed, then air dry flat. Crochet pieces never need water and will not wilt.`,
      },
      {
        q: `Do you accept Cash on Delivery?`,
        a: `Cash on Delivery is available on selected pieces — it is shown on the individual product page. All orders also support UPI, cards, netbanking and wallets through Razorpay.`,
      },
    ];

    return {
      props: {
        category: match,
        products: JSON.parse(JSON.stringify(productsRaw)),
        priceRange,
        faqs,
        siblings,
      },
      revalidate: 300,
    };
  } catch (error) {
    // Throw rather than return notFound: during ISR revalidation a thrown error
    // keeps serving the last good page, while notFound would turn a ranking
    // collection into a 404 over a transient database failure.
    console.error('collections getStaticProps error:', error);
    throw error;
  }
}
