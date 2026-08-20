// pages/collections/[category].js
// Category landing pages. These are the pages that rank for commercial searches
// like "crochet bouquet online india" — the homepage alone cannot do that job.

import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import styles from '../../styles/Collection.module.css';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';

import { SITE_URL, slugify, productPath } from '../../lib/slug';

const WHATSAPP_URL =
  'https://wa.me/919029562156?text=Hi%20Nidhi%21%20I%27d%20love%20to%20create%20a%20custom%20crochet%20piece.';

const cleanName = (value = '') =>
  value
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .trim();

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const formatPrice = (value) => `₹${Math.round(numericPrice(value)).toLocaleString('en-IN')}`;
const productImage = (product) => product?.images?.[0] || product?.image || '';

export default function CollectionPage({ category, products, priceRange, faqs }) {
  const title = cleanName(category);
  const canonical = `${SITE_URL}/collections/${slugify(category)}`;
  const count = products.length;

  const metaDescription = `Shop ${count} handmade crochet ${title.toLowerCase()} from Nidsscrochet, starting at ${formatPrice(
    priceRange.min
  )}. Crocheted by hand in Mumbai by Nidhi Tripathi, with custom colours and pan-India delivery.`;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: `Handmade Crochet ${title}`,
        description: metaDescription,
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: count,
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
        <title>{`Handmade Crochet ${title} — Buy Online in India | Nidsscrochet`}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonical} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={`Handmade Crochet ${title} | Nidsscrochet`} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:site_name" content="Nidsscrochet" />
        <meta property="og:locale" content="en_IN" />
        {productImage(products[0]) && (
          <meta property="og:image" content={productImage(products[0])} />
        )}
        <meta name="twitter:card" content="summary_large_image" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      </Head>

      <Navbar showSearch products={products} />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/collections">Collections</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>{title}</span>
        </nav>

        <header className={styles.header}>
          <p className={styles.kicker}>Handmade in Mumbai</p>
          <h1>Crochet {title}</h1>
          <p className={styles.intro}>
            Every piece in this collection is crocheted by hand by Nidhi Tripathi in her
            Mumbai studio — no machines, no factory runs. Prices start at{' '}
            {formatPrice(priceRange.min)} and go up to {formatPrice(priceRange.max)}, and
            almost everything here can be remade in the colours you want.
          </p>
          <div className={styles.metaRow}>
            <span>{count} {count === 1 ? 'piece' : 'pieces'} available</span>
            <span>Pan-India delivery</span>
            <span>Custom colours on request</span>
          </div>
        </header>

        {count > 0 ? (
          <div className={styles.grid}>
            {products.map((product) => {
              const image = productImage(product);
              const hasSale =
                product.salePrice &&
                numericPrice(product.salePrice) < numericPrice(product.price);
              return (
                <Link key={product._id} href={productPath(product)} className={styles.card}>
                  <div className={styles.imageFrame}>
                    {image && (
                      <Image
                        src={image}
                        alt={`${product.name} — handmade crochet ${title.toLowerCase()} by Nidsscrochet`}
                        fill
                        sizes="(max-width: 560px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      />
                    )}
                    {product.stock <= 0 && <span className={styles.soldBadge}>Sold out</span>}
                  </div>
                  <h2 className={styles.cardName}>{product.name}</h2>
                  <p className={styles.cardPrice}>
                    {formatPrice(product.salePrice || product.price)}
                    {hasSale && (
                      <span className={styles.cardOldPrice}>{formatPrice(product.price)}</span>
                    )}
                  </p>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className={styles.emptyState}>
            Nothing in this collection right now — more pieces are being made.
          </div>
        )}

        {/* Long-form copy: gives the page something to actually rank for, and gives
            AI answer engines a clear, quotable description of what this is. */}
        <section className={styles.copySection}>
          <h2>About our crochet {title.toLowerCase()}</h2>
          <p>
            Nidsscrochet is a small independent crochet studio run by Nidhi Tripathi in
            Mumbai, India. Each {title.toLowerCase().replace(/s$/, '')} is worked stitch by
            stitch using soft cotton and acrylic yarn, then checked and packed by hand before
            it ships. Because they are handmade rather than machine-produced, tiny variations
            in tension and colour placement are normal — that is what makes each one its own
            object rather than a copy.
          </p>

          <h3>Why buy handmade instead of mass-produced?</h3>
          <p>
            Machine-made gifts are identical and disposable. A crochet piece is made once, for
            one person, and it lasts for years without wilting, fading or needing water. That
            makes this collection popular for birthdays, anniversaries, farewells, Valentine&apos;s
            Day and Mother&apos;s Day, where the point is that someone chose something specific.
          </p>

          <h3>Custom orders</h3>
          <p>
            Anything in this collection can be remade in different colours, sizes or
            combinations. Send Nidhi a reference image or describe the occasion on WhatsApp and
            she will confirm the design, price and timeline before you pay. Custom pieces
            usually need 7–14 days depending on complexity.
          </p>

          <div className={styles.ctaRow}>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              Start a custom order <MessageCircle size={16} />
            </a>
            <Link href="/collections" className={styles.secondaryButton}>
              Browse all collections <ArrowRight size={15} />
            </Link>
          </div>

          <h2 style={{ marginTop: '3rem' }}>
            Frequently asked questions about crochet {title.toLowerCase()}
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

    const productsRaw = await Product.find({ active: true, category: match })
      .select('_id slug name price salePrice image images stock featured category')
      .sort({ featured: -1, createdAt: -1 })
      .lean();

    const prices = productsRaw
      .map((p) => parseFloat(String(p.salePrice || p.price).replace(/[^\d.]/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);

    const priceRange = {
      min: prices.length ? Math.min(...prices) : 0,
      max: prices.length ? Math.max(...prices) : 0,
    };

    const title = cleanName(match);
    const lower = title.toLowerCase();

    const faqs = [
      {
        q: `How much do handmade crochet ${lower} cost in India?`,
        a: `Nidsscrochet crochet ${lower} range from ${formatPrice(priceRange.min)} to ${formatPrice(
          priceRange.max
        )}. Pricing depends on size, yarn quantity and how many hours the piece takes to crochet. Shipping is ₹80 under ₹500, ₹50 between ₹500 and ₹799, and free from ₹800.`,
      },
      {
        q: `Are these crochet ${lower} really handmade?`,
        a: `Yes. Every piece is crocheted by hand by Nidhi Tripathi in Mumbai. Nothing is machine-knitted or imported and resold, which is why small differences between two of the same design are expected.`,
      },
      {
        q: `Can I order crochet ${lower} in custom colours?`,
        a: `Yes. Message Nidhi on WhatsApp at +91 90295 62156 with the colours, size or reference image you want. She confirms the design, price and timeline before you order. Custom pieces usually take 7 to 14 days.`,
      },
      {
        q: `How long does delivery take?`,
        a: `Ready pieces are dispatched from Mumbai within 1 to 3 working days and usually arrive in 3 to 7 days anywhere in India. Custom and made-to-order pieces take longer, and Nidhi confirms the timeline with you in advance.`,
      },
      {
        q: `How do I care for a crochet ${lower.replace(/s$/, '')}?`,
        a: `Keep it away from direct water and prolonged sunlight. Dust it with a soft dry brush or a lint roller, and spot-clean with a barely damp cloth if needed, then air dry flat. Crochet flowers never need water and will not wilt.`,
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
      },
      revalidate: 300,
    };
  } catch (error) {
    console.error('collections getStaticProps error:', error);
    return { notFound: true, revalidate: 60 };
  }
}