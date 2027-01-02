// pages/gifts/[slug].js
// Premium gift landing pages: one per person or occasion (Valentine's Day,
// girlfriend, boyfriend, anniversary, mother, best friend, long distance,
// farewell). Copy and product rules live in lib/gifts.js.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import CommissionCard from '@/components/CommissionCard';
import Navbar from '@/components/Navbar';
import styles from '../../styles/Collection.module.css';
import guideStyles from '../../styles/Guide.module.css';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { SITE_URL, productPath } from '../../lib/slug';
import { BRAND, CITY, productImageAlt } from '../../lib/seo';
import { WHATSAPP_DISPLAY, whatsappUrl } from '../../lib/contact';
import { safeJsonLd } from '../../lib/jsonLd';
import { SHARE_HEIGHT, SHARE_WIDTH, shareImage } from '../../lib/share';
import { INTERNATIONAL_PATH } from '../../lib/policy';
import { COMMISSION_PATH } from '../../lib/commission';
import { isOrderOpen } from '../../lib/orderDates';
import { GIFT_PAGES, getGiftPage, selectGiftProducts } from '../../lib/gifts';

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const hasValidSale = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular;
};
const effectivePrice = (product) => (hasValidSale(product) ? product.salePrice : product?.price);
const formatPrice = (value) => `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const productImage = (product) => product?.images?.[0] || product?.image || '';

// What sits under a section heading: text, then an optional table and link.
function SectionBody({ block }) {
  return (
    <>
      <p>{block.p}</p>
      {block.table && (
        <div className={guideStyles.tableWrap} role="region" aria-label={block.h} tabIndex={0}>
          <table className={guideStyles.table}>
            <thead>
              <tr>{block.table.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr>
            </thead>
            <tbody>
              {block.table.rows.map(([first, ...rest]) => (
                <tr key={first}>
                  <th scope="row">{first}</th>
                  {rest.map((cell) => <td key={cell}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {block.link && <p><Link href={block.link.href} className={styles.textLink}>{block.link.label}</Link></p>}
    </>
  );
}

export default function GiftPage({ slug, products = [], orderOpen = true }) {
  const page = getGiftPage(slug);
  if (!page) return null;

  const canonical = `${SITE_URL}/gifts/${page.slug}`;
  const shareImg = shareImage(productImage(products[0]));
  const related = page.related.map(getGiftPage).filter(Boolean);
  const whatsappHref = whatsappUrl(
    `Hi Nidsscrochet! I'm looking for a handmade gift (${page.nav.toLowerCase()}). Can you help me choose?`
  );

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: page.h1,
        description: page.metaDescription,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        provider: { '@id': `${SITE_URL}#organization` },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        mainEntity: {
          '@type': 'ItemList',
          '@id': `${canonical}#itemlist`,
          name: page.h1,
          numberOfItems: products.length,
          // Links only; full Product data lives on each product page.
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
          { '@type': 'ListItem', position: 2, name: 'Gifts', item: `${SITE_URL}/gifts` },
          { '@type': 'ListItem', position: 3, name: page.nav, item: canonical },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: page.faqs.map((item) => ({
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
        <title>{page.title}</title>
        <meta name="description" content={page.metaDescription} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={`${page.h1} | ${BRAND}`} />
        <meta property="og:description" content={page.metaDescription} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        {shareImg && <meta property="og:image" content={shareImg} />}
        {shareImg && <meta property="og:image:width" content={String(SHARE_WIDTH)} />}
        {shareImg && <meta property="og:image:height" content={String(SHARE_HEIGHT)} />}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${page.h1} | ${BRAND}`} />
        <meta name="twitter:description" content={page.metaDescription} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/gifts">Gifts</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>{page.nav}</span>
        </nav>

        <header className={styles.header}>
          <h1>{page.h1}</h1>
          {/* Short, so the pieces start on the first phone screen. The full
              introduction follows the grid. */}
          <p className={styles.intro}>
            {page.orderByShort && orderOpen
              ? <strong>{page.orderByShort}</strong>
              : <>Made to order by hand in India. Delivered across India.</>}{' '}
            <Link href={INTERNATIONAL_PATH} data-cta="gift_page_international">Ordering from abroad?</Link>
          </p>
        </header>

        {products.length > 0 ? (
          <div className={styles.grid}>
            {products.map((product) => {
              const image = productImage(product);
              return (
                <Link
                  key={product._id}
                  href={productPath(product)}
                  className={styles.card}
                  data-cta="gift_page_product"
                >
                  <div className={styles.imageFrame}>
                    {image && (
                      <Image
                        src={image}
                        alt={productImageAlt(product, 0, 'gift')}
                        fill
                        sizes="(max-width: 560px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    )}
                    {product.stock <= 0 && <span className={styles.soldBadge}>By commission</span>}
                  </div>
                  <h2 className={styles.cardName}>{product.name}</h2>
                  <p className={styles.cardPrice}>
                    {formatPrice(effectivePrice(product))}
                    {hasValidSale(product) && (
                      <span className={styles.cardOldPrice}>{formatPrice(product.price)}</span>
                    )}
                  </p>
                </Link>
              );
            })}
            <CommissionCard cta="gift_grid_commission" fillRow />
          </div>
        ) : (
          <div className={styles.emptyState}>New pieces for this are being made. Message us and we will make one for you.</div>
        )}

        <section className={styles.copySection}>
          <p>{page.intro}</p>
          {page.orderBy && <p><strong>{orderOpen ? page.orderBy : page.orderPassed}</strong></p>}
          {page.sections.map((block, index) =>
            index === 0 ? (
              <div key={block.h}>
                <h2>{block.h}</h2>
                <SectionBody block={block} />
              </div>
            ) : (
              <div key={block.h}>
                <h3>{block.h}</h3>
                <SectionBody block={block} />
              </div>
            )
          )}

          {page.slug === 'long-distance' && (
            <p>
              Living abroad? <Link href="/send-gifts-to-india">See how to send a handmade gift to India</Link>.
            </p>
          )}
          {page.slug === 'farewell' && (
            <p>
              Gifts for a whole team or class? <Link href="/bulk-orders">See bulk &amp; corporate orders</Link>.
            </p>
          )}

          <div className={styles.ctaRow}>
            <a
              href={whatsappHref}
              data-cta="gift_page_whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Help me choose a gift <MessageCircle size={16} />
            </a>
            <Link href={COMMISSION_PATH} className={styles.secondaryButton} data-cta="gift_page_commission">
              Commission a piece
            </Link>
          </div>

          <h3>More handmade gift ideas</h3>
          <ul className={styles.guideLinks}>
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/gifts/${item.slug}`}>{item.h1}</Link>
              </li>
            ))}
            <li>
              <Link href="/gifts">All handmade gifts</Link>
            </li>
            <li>
              <Link href="/guides/crochet-gift-ideas">Crochet gift ideas for every occasion</Link>
            </li>
          </ul>

          <h2 style={{ marginTop: '3rem' }}>Frequently asked questions</h2>
          <div className={styles.faqList}>
            {page.faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
          <p>
            Still deciding? Message us on WhatsApp at {WHATSAPP_DISPLAY} and tell us who the gift is for.
          </p>
        </section>
      </main>
    </>
  );
}

export async function getStaticPaths() {
  return { paths: GIFT_PAGES.map((page) => ({ params: { slug: page.slug } })), fallback: false };
}

export async function getStaticProps({ params }) {
  const page = getGiftPage(params.slug);
  if (!page) return { notFound: true };
  try {
    await connectDB();
    const all = await Product.find({ active: true })
      .select('_id slug name price salePrice image images stock featured category')
      .lean();
    const products = selectGiftProducts(page, all);
    return {
      props: { slug: page.slug, products: JSON.parse(JSON.stringify(products)), orderOpen: isOrderOpen(page) },
      revalidate: 300,
    };
  } catch (error) {
    // Throw so ISR keeps serving the last good page.
    console.error('gift page getStaticProps error:', error);
    throw error;
  }
}
