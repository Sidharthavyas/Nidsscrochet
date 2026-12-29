// pages/bulk-orders/[segment].js
// Landing pages for one kind of bulk buyer: /bulk-orders/corporate-gifts,
// /bulk-orders/wholesale and /bulk-orders/return-gifts. Content and terms live
// in lib/bulkOrders.js (owner-confirmed facts only). Enquiries go to the form
// on /bulk-orders with the buyer type preselected, or to WhatsApp.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import WholesaleQuote from '@/components/WholesaleQuote';
import styles from '../../styles/BulkOrders.module.css';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { BRAND } from '../../lib/seo';
import { SITE_URL, productPath } from '../../lib/slug';
import { safeJsonLd } from '../../lib/jsonLd';
import { WHATSAPP_DISPLAY, whatsappUrl } from '../../lib/contact';
import { BULK_PATH, BULK_SEGMENTS, BULK_TERMS, MIN_ORDER_FROM, PROCESS, WHOLESALE_TERMS, getBulkSegment, wholesaleMessage } from '../../lib/bulkOrders';
import { shareImage } from '../../lib/share';

function ProductPhoto({ product, sizes, priority = false }) {
  if (!product?.image) return <span className={styles.photoFallback} />;
  return (
    <Image
      src={product.image}
      alt={`${product.name} — handmade crochet by ${BRAND}`}
      fill
      sizes={sizes}
      priority={priority}
      className={styles.photo}
    />
  );
}

export default function BulkSegmentPage({ segment, products }) {
  const pageUrl = `${SITE_URL}${BULK_PATH}/${segment.slug}`;
  const photo = (slug) => products[slug] || null;
  const terms = segment.slug === 'wholesale' ? [...BULK_TERMS, ...WHOLESALE_TERMS] : BULK_TERMS;
  const enquiryHref = `${BULK_PATH}?type=${encodeURIComponent(segment.slug)}#enquiry`;
  const isWholesale = segment.slug === 'wholesale';
  // Shops get the catalogue in the first reply, so the message asks for what
  // the studio needs to price it.
  const whatsappMessage = isWholesale
    ? wholesaleMessage()
    : `Hi Nidsscrochet! I have a ${segment.nav.toLowerCase()} enquiry.`;
  const heroPhotos = segment.heroSlugs.map(photo);
  const others = BULK_SEGMENTS.filter((s) => s.slug !== segment.slug);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: segment.title,
        description: segment.description,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        about: { '@id': `${pageUrl}#service` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
      },
      {
        '@type': 'Service',
        '@id': `${pageUrl}#service`,
        name: segment.h1,
        serviceType: segment.kicker,
        description: segment.description,
        provider: { '@type': 'Organization', '@id': `${SITE_URL}#organization`, name: BRAND, url: `${SITE_URL}/` },
        areaServed: { '@type': 'Country', name: 'India' },
        audience: { '@type': 'BusinessAudience', audienceType: segment.useCases.join(', ') },
        offers: {
          '@type': 'Offer',
          eligibleQuantity: {
            '@type': 'QuantitativeValue',
            minValue: MIN_ORDER_FROM,
            unitText: 'pieces',
          },
          availability: 'https://schema.org/InStock',
          areaServed: { '@type': 'Country', name: 'India' },
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: segment.kicker,
          itemListElement: segment.products.map((p) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Product', name: p.title, description: p.text },
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Bulk & corporate orders', item: `${SITE_URL}${BULK_PATH}` },
          { '@type': 'ListItem', position: 3, name: segment.nav, item: pageUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: segment.faqs.map((item) => ({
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
        <title>{segment.title}</title>
        <meta name="description" content={segment.description} />
        <link rel="canonical" href={pageUrl} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:title" content={segment.title} />
        <meta property="og:description" content={segment.description} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        {heroPhotos[0]?.image && <meta property="og:image" content={shareImage(heroPhotos[0].image)} />}
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href={BULK_PATH}>Bulk &amp; corporate orders</Link>
          <span>/</span>
          <span aria-current="page">{segment.nav}</span>
        </nav>

        {/* ---------- Hero ---------- */}
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>{segment.kicker}</p>
            <h1>{segment.h1}</h1>
            <p className={styles.lead}>{segment.lead}</p>
            <div className={styles.ctaRow}>
              <a
                className={isWholesale ? styles.primaryButton : styles.secondaryButton}
                style={isWholesale ? undefined : { order: 1 }}
                href={whatsappUrl(whatsappMessage)}
                data-cta={`bulk_${segment.slug.replace(/-/g, '_')}_whatsapp`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} /> {isWholesale ? 'Get the catalogue on WhatsApp' : `WhatsApp ${WHATSAPP_DISPLAY}`}
              </a>
              <Link
                href={isWholesale ? '#quote' : enquiryHref}
                className={isWholesale ? styles.secondaryButton : styles.primaryButton}
                data-cta={`bulk_${segment.slug.replace(/-/g, '_')}_enquiry`}
              >
                Get a quote <ArrowRight size={16} />
              </Link>
            </div>
            <p className={styles.smallNote}>Paid samples available · delivered across India</p>
          </div>
          <div className={styles.heroCollage} aria-hidden="true">
            {heroPhotos.map((product, index) => (
              <div key={segment.heroSlugs[index]} className={styles.heroTile} data-index={index}>
                <ProductPhoto product={product} sizes="(max-width: 900px) 45vw, 22vw" priority={index === 0} />
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Quick quote (shops only) ---------- */}
        {isWholesale && (
          <section id="quote" className={styles.quote} aria-labelledby="quote-heading">
            <div>
              <p className={styles.kicker}>Quick quote</p>
              <h2 id="quote-heading">Get your price in two taps</h2>
              <ul className={styles.checkList}>
                <li><Check size={15} /> Mix designs within each type</li>
                <li><Check size={15} /> The more you order, the bigger your discount</li>
                <li><Check size={15} /> Price and timeline confirmed before you pay</li>
                <li><Check size={15} /> Paid sample first, adjusted in your order</li>
              </ul>
            </div>
            <WholesaleQuote />
          </section>
        )}

        {/* ---------- What we make ---------- */}
        <section className={styles.section} aria-labelledby="make-heading">
          <p className={styles.kicker}>What we make</p>
          <h2 id="make-heading">Popular pieces for {isWholesale ? 'shops' : segment.nav.toLowerCase()}</h2>
          <div className={styles.capabilityGrid}>
            {segment.products.map((item) => {
              const product = photo(item.slug);
              return (
                <article key={item.title} className={styles.capabilityCard}>
                  <div className={styles.capabilityPhoto}>
                    <ProductPhoto product={product} sizes="(max-width: 700px) 50vw, 25vw" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  {item.minimum && <p className={styles.minimum}>{item.minimum}</p>}
                  {product?.href && <Link href={product.href} className={styles.photoCredit}>Shown: {product.name}</Link>}
                </article>
              );
            })}
          </div>
        </section>

        {/* ---------- Terms at a glance ---------- */}
        <section className={styles.section} aria-labelledby="terms-heading">
          <p className={styles.kicker}>At a glance</p>
          <h2 id="terms-heading">Bulk order terms</h2>
          <table className={styles.terms}>
            <tbody>
              {terms.map(([label, value]) => (
                <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* ---------- Use cases ---------- */}
        <section className={styles.section} aria-labelledby="uses-heading">
          <p className={styles.kicker}>Made for</p>
          <h2 id="uses-heading">{segment.useCasesTitle}</h2>
          <ul className={styles.useCases}>
            {segment.useCases.map((item) => (
              <li key={item}><Check size={15} /> {item}</li>
            ))}
          </ul>
        </section>

        {/* ---------- Why us + process ---------- */}
        <section className={`${styles.section} ${styles.twoCol}`}>
          <div>
            <p className={styles.kicker}>Why {BRAND}</p>
            <h2>Handmade, not mass-produced</h2>
            <div className={styles.whyList}>
              {segment.why.map((item) => (
                <div key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className={styles.kicker}>How it works</p>
            <h2>From brief to delivery</h2>
            <ol className={styles.steps}>
              {PROCESS.map((step, index) => (
                <li key={step.title}>
                  <span className={styles.stepNumber}>{index + 1}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className={styles.ctaRow}>
              <Link href={enquiryHref} className={styles.primaryButton} data-cta={`bulk_${segment.slug}_enquiry_process`}>
                Send your brief <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className={styles.section} aria-labelledby="faq-heading">
          <p className={styles.kicker}>Questions</p>
          <h2 id="faq-heading">{segment.nav} FAQs</h2>
          <div className={styles.faqList}>
            {segment.faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ---------- Other bulk pages ---------- */}
        <section className={styles.section} aria-labelledby="more-heading">
          <p className={styles.kicker}>Also available</p>
          <h2 id="more-heading">Other bulk orders</h2>
          <div className={styles.segmentGrid}>
            {others.map((s) => (
              <Link key={s.slug} href={`${BULK_PATH}/${s.slug}`} className={styles.segmentCard}>
                <strong>{s.nav} →</strong>
                <span>{s.description}</span>
              </Link>
            ))}
            <Link href={BULK_PATH} className={styles.segmentCard}>
              <strong>All bulk &amp; custom orders →</strong>
              <span>Mascots for toy and gaming companies, café decor and anything else made to your brief.</span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

export function getStaticPaths() {
  return { paths: BULK_SEGMENTS.map((s) => ({ params: { segment: s.slug } })), fallback: false };
}

export async function getStaticProps({ params }) {
  const segment = getBulkSegment(params.segment);
  if (!segment) return { notFound: true };

  const slugs = [...new Set([...segment.heroSlugs, ...segment.products.map((p) => p.slug)])];
  try {
    await connectDB();
    const docs = await Product.find({ slug: { $in: slugs }, active: true })
      .select('_id slug name image images')
      .lean();
    const products = Object.fromEntries(docs.map((doc) => [doc.slug, {
      slug: doc.slug,
      name: doc.name,
      image: doc.images?.[0] || doc.image || null,
      href: productPath(doc),
    }]));
    return { props: { segment, products }, revalidate: 3600 };
  } catch (error) {
    // Throw so ISR keeps the last good page instead of caching one without photos.
    console.error(`bulk-orders/${params.segment} getStaticProps error:`, error);
    throw error;
  }
}
