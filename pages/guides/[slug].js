// pages/guides/[slug].js
// One buyer guide (content lives in lib/guides.js). Statically generated;
// reuses the collection page styles so guides match the storefront.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../../styles/Collection.module.css';
import guideStyles from '../../styles/Guide.module.css';
import { BRAND } from '../../lib/seo';
import { GUIDES, getGuide } from '../../lib/guides';
import { safeJsonLd } from '../../lib/jsonLd';
import { SITE_URL, productPath, slugify } from '../../lib/slug';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { shareImage } from '../../lib/share';
import { buildPriceList, fillPrices, priceRangeText } from '../../lib/priceList';
import { WHATSAPP_CUSTOM_ORDER_MESSAGE, whatsappUrl } from '../../lib/contact';

const OG_IMAGE = `${SITE_URL}/brand/nidsscrochet-heart-profile-1080.png`;

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const formatPrice = (value) => `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

function Block({ block }) {
  if (block.p) return <p>{block.p}</p>;
  if (block.h3) return <h3>{block.h3}</h3>;
  if (block.ul) {
    return (
      <ul className={guideStyles.list}>
        {block.ul.map((item) => <li key={item}>{item}</li>)}
      </ul>
    );
  }
  if (block.table) {
    return (
      <div className={guideStyles.tableWrap} role="region" aria-label="Table" tabIndex={0}>
        <table className={guideStyles.table}>
          <thead>
            <tr>{block.table.head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr>
          </thead>
          <tbody>
            {block.table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

export default function GuidePage({ guide, products = [], prices = [], shopCards = [] }) {
  const url = `${SITE_URL}/guides/${guide.slug}`;
  const photo = products[0]?.image || shopCards[0]?.image;
  const others = GUIDES.filter((g) => g.slug !== guide.slug);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: guide.h1,
        description: guide.description,
        url,
        mainEntityOfPage: url,
        inLanguage: 'en-IN',
        datePublished: guide.published,
        dateModified: guide.updated,
        image: photo || OG_IMAGE,
        author: { '@type': 'Person', '@id': `${SITE_URL}/about#nidhi`, url: `${SITE_URL}/about`, name: 'Nidhi Tripathi', jobTitle: 'Founder and Crochet Artist', worksFor: { '@id': `${SITE_URL}#organization` } },
        publisher: { '@id': `${SITE_URL}#organization` },
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        ...(guide.sources?.length && {
          citation: guide.sources.map((source) => ({ '@type': 'WebPage', name: source.label, url: source.href })),
        }),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` },
          { '@type': 'ListItem', position: 3, name: guide.h1, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: guide.faqs.map((item) => ({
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
        <title>{guide.title}</title>
        <meta name="description" content={guide.description} />
        <link rel="canonical" href={url} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="author" content="Nidhi Tripathi" />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={url} />
        <meta property="og:title" content={guide.title} />
        <meta property="og:description" content={guide.description} />
        <meta property="og:image" content={photo ? shareImage(photo) : OG_IMAGE} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        <meta property="article:published_time" content={guide.published} />
        <meta property="article:modified_time" content={guide.updated} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/guides">Guides</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>{guide.kicker}</span>
        </nav>

        <article>
          <header className={styles.header}>
            <p className={styles.kicker}>{guide.kicker}</p>
            <h1>{guide.h1}</h1>
            <p className={styles.intro}>{guide.intro}</p>
            <p className={guideStyles.byline}>
              By <Link href="/about">Nidhi Tripathi</Link>, founder of {BRAND} · Updated{' '}
              <time dateTime={guide.updated}>{formatDate(guide.updated)}</time>
            </p>
          </header>

          {/* The numbers first: people arrive here asking what a piece costs. */}
          {prices.length > 0 && (
            <section className={`${styles.copySection} ${guideStyles.section}`}>
              <h2>Crochet price list</h2>
              <p>{prices.length > 1 && 'Tap a type to see every piece. '}Prices come from the shop and update automatically. Custom pieces are quoted for you.</p>
              <div className={guideStyles.priceList}>
                {prices.map((group) => (
                  <details key={group.kind} open={prices.length === 1}>
                    <summary><strong>{group.kind}</strong> <span>{priceRangeText(group)}</span></summary>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.href}><Link href={item.href}>{item.name}</Link> <span>{formatPrice(item.price)}</span></li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>
          )}

          {guide.sections.slice(0, 1).map((section) => (
            <section key={section.h2} className={`${styles.copySection} ${guideStyles.section}`}>
              <h2>{section.h2}</h2>
              {section.blocks.map((block, i) => <Block key={i} block={block} />)}
            </section>
          ))}

          {/* Answer first, then the shop strip (Dec 2026: most guide visits ended on the
              guide), then the rest of the article. */}
          {shopCards.length > 0 && (
            <section className={`${styles.copySection} ${guideStyles.section}`} aria-label="Shop handmade crochet">
              <div className={guideStyles.products}>
                {shopCards.map((card) => (
                  <Link key={card.slug} href={`/collections/${card.slug}`} className={styles.card} data-cta={`guide_shop_${card.slug}`}>
                    <div className={styles.imageFrame}>
                      {card.image && (
                        <Image src={card.image} alt={`${card.label}, handmade by ${BRAND}`} fill sizes="(max-width: 560px) 50vw, 25vw" />
                      )}
                    </div>
                    <h3 className={styles.cardName}>{card.label}</h3>
                    <p className={styles.cardPrice}>From {formatPrice(card.min)} →</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {guide.sections.slice(1).map((section) => (
            <section key={section.h2} className={`${styles.copySection} ${guideStyles.section}`}>
              <h2>{section.h2}</h2>
              {section.blocks.map((block, i) => <Block key={i} block={block} />)}
            </section>
          ))}

          {products.length > 0 && (
            <section className={`${styles.copySection} ${guideStyles.section}`}>
              <h2>Pieces mentioned in this guide</h2>
              <div className={guideStyles.products}>
                {products.map((product) => (
                  <Link key={product.slug} href={product.href} className={styles.card}>
                    <div className={styles.imageFrame}>
                      {product.image && (
                        <Image
                          src={product.image}
                          alt={`${product.name}, handmade crochet by ${BRAND}`}
                          fill
                          sizes="(max-width: 560px) 50vw, 25vw"
                        />
                      )}
                    </div>
                    <h3 className={styles.cardName}>{product.name}</h3>
                    <p className={styles.cardPrice}>{formatPrice(product.price)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className={`${styles.copySection} ${guideStyles.section}`}>
            <h2>Shop and read next</h2>
            <ul className={guideStyles.linkList}>
              {guide.related.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label} →</Link></li>
              ))}
            </ul>
            <div className={styles.ctaRow}>
              <a
                href={whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE)}
                data-cta={`guide_${guide.slug}_whatsapp`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.primaryButton}
              >
                Ask us on WhatsApp <MessageCircle size={16} />
              </a>
              <Link href="/collections" className={styles.secondaryButton}>Browse all collections</Link>
            </div>
          </section>

          <section className={`${styles.copySection} ${guideStyles.section}`}>
            <h2>Frequently asked questions</h2>
            <div className={styles.faqList}>
              {guide.faqs.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          {guide.sources?.length > 0 && (
            <section className={`${styles.copySection} ${guideStyles.section}`}>
              <h2>Sources</h2>
              <ul className={guideStyles.list}>
                {guide.sources.map((source) => (
                  <li key={source.href}>
                    {source.claim}{' '}
                    <a href={source.href} target="_blank" rel="noopener" className={guideStyles.sourceLink}>{source.label}</a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={`${styles.copySection} ${guideStyles.section}`}>
            <h2>More guides</h2>
            <ul className={guideStyles.linkList}>
              {others.map((g) => (
                <li key={g.slug}><Link href={`/guides/${g.slug}`}>{g.h1}</Link></li>
              ))}
            </ul>
          </section>
        </article>
      </main>

      <SiteFooter />
    </>
  );
}

export function getStaticPaths() {
  return { paths: GUIDES.map((g) => ({ params: { slug: g.slug } })), fallback: false };
}

const effectivePrice = (doc) => {
  const regular = numericPrice(doc.price);
  const sale = numericPrice(doc.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};

/** Live prices written into the intro and answers, on the page and in its FAQ schema. */
const withPrices = (guide, list) => ({
  ...guide,
  intro: fillPrices(guide.intro, list),
  faqs: guide.faqs.map((item) => ({ ...item, a: fillPrices(item.a, list) })),
});

export async function getStaticProps({ params }) {
  const guide = getGuide(params.slug);
  if (!guide) return { notFound: true };

  // The featured products are a bonus: if the database is unreachable the
  // guide still renders without them and retries a minute later.
  let products = [];
  let list = [];
  let shopCards = [];
  try {
    // Shop strip: starting price and a photo for the three main collections.
    await connectDB();
    const SHOP = [
      { slug: 'bouquet', label: 'Crochet flower bouquets' },
      { slug: 'plushies', label: 'Crochet plushies' },
      { slug: 'keychains', label: 'Crochet keychains' },
    ];
    const shopDocs = await Product.find({ active: true })
      .select('_id slug name category price salePrice image images featured')
      .sort({ featured: -1, createdAt: -1 })
      .lean();
    list = buildPriceList(shopDocs.map((doc) => ({ name: doc.name, price: effectivePrice(doc), href: productPath(doc) })));
    shopCards = SHOP.map((card) => {
      const docs = shopDocs.filter((d) => slugify(d.category) === card.slug);
      const values = docs.map(effectivePrice).filter((v) => v > 0);
      if (!values.length) return null;
      return { ...card, min: Math.min(...values), image: docs[0].images?.[0] || docs[0].image || null };
    }).filter(Boolean);

    if (guide.products?.length) {
      await connectDB();
      const docs = await Product.find({ slug: { $in: guide.products }, active: true })
        .select('_id slug name price salePrice image images')
        .lean();
      const bySlug = new Map(docs.map((doc) => [doc.slug, doc]));
      products = guide.products
        .map((slug) => bySlug.get(slug))
        .filter(Boolean)
        .map((doc) => ({
          slug: doc.slug,
          name: doc.name,
          price: effectivePrice(doc),
          image: doc.images?.[0] || doc.image || null,
          href: productPath(doc),
        }));
    }
  } catch (error) {
    console.error(`guides/${params.slug} products error:`, error.message);
    return { props: { guide: withPrices(guide, []), products: [], prices: [], shopCards: [] }, revalidate: 60 };
  }
  return { props: { guide: withPrices(guide, list), products, prices: guide.priceList === true ? list : list.filter((g) => guide.priceList?.includes(g.kind)), shopCards }, revalidate: 3600 };
}
