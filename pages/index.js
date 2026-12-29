import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Instagram,
  MessageCircle,
  Search,
  X,
  Sparkles,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import CommissionCard from '@/components/CommissionCard';
import TestimonialCard from '@/components/TestimonialCard';
import { useCart } from '@/context/CartContext';
import styles from '../styles/HomePremium.module.css';
import { productPath, slugify, SITE_URL } from '../lib/slug';
import { BUSINESS_ADDRESS_PARTS, PHONE_SCHEMA, WHATSAPP_CUSTOM_ORDER_MESSAGE, WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';

import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import Category from '../models/Category';
import Banner from '../models/Banner';
import Review from '../models/Review';
import Testimonial from '../models/Testimonial';
import { MAX_FEATURED_TESTIMONIALS, toPublicTestimonial } from '../lib/testimonials';
import { safeJsonLd } from '../lib/jsonLd';
import { INTERNATIONAL_COUNTRY_CODES, INTERNATIONAL_ORDER_SENTENCE, POLICY_URL, merchantReturnPolicySchema, shippingServiceSchema } from '../lib/policy';
import { SHIPPING_RATES_SENTENCE } from '../lib/shipping';
import { getCollectionSeo } from '../lib/seo';
import GiftComparison from '@/components/GiftComparison';
import { GIFT_PAGES } from '../lib/gifts';
import { heroForDay, storyForDay } from '../lib/hero';
import { COMMISSION_PATH, COMMISSION_STEPS, PROCESS_NAME, commissionPathFor } from '../lib/commission';
import { buildSearchIndex, searchProducts } from '../lib/search';
import { shareImage } from '../lib/share';

const WHATSAPP_URL = whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE);
const INSTAGRAM_URL = 'https://www.instagram.com/Nidsscrochet?igsh=cXp1NWFtNWplaHc3';

// Chosen by hand to show the range of the studio's best work. By slug, so a
// rename in the admin does not drop a piece; missing ones are simply skipped.
const GRAND_BOUQUET_SLUG = 'crochet-mixed-flower-bouquet-19-forever-flowers';
const STORY_SLUG = 'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu';
const SIGNATURE_SLUGS = [
  STORY_SLUG,
  'bunny-in-bloom-custom-crochet-bouquet',
  'handmade-crochet-blue-and-white-mixed-flower-bouquet',
  'handmade-crochet-deer-plushie',
  // Stands in when one of the four above is today's hero.
  GRAND_BOUQUET_SLUG,
];

// One pen stroke under "one person": thin, full, thin.
const PEN_STROKE = 'M1.0 16.8Q10.8 14.5 16.1 13.5Q21.4 12.5 26.9 11.5Q32.5 10.6 38.3 9.8Q44.1 8.9 50.2 8.2Q56.3 7.4 62.6 6.8Q68.9 6.2 75.5 5.7Q82.0 5.1 88.7 4.7Q95.4 4.3 102.3 4.0Q109.2 3.7 116.3 3.6Q123.3 3.4 130.5 3.4Q137.7 3.3 145.0 3.4Q152.3 3.5 159.7 3.7Q167.1 3.9 174.6 4.3Q182.1 4.6 187.4 4.9Q192.6 5.2 197.8 5.4Q202.9 5.7 207.9 5.9Q212.9 6.1 217.7 6.2Q222.6 6.3 227.3 6.4Q232.1 6.5 236.7 6.6Q241.3 6.6 245.8 6.6Q250.3 6.5 254.8 6.4Q259.2 6.3 263.5 6.1Q267.8 6.0 272.1 5.7Q276.3 5.5 280.5 5.1Q284.7 4.8 288.8 4.4Q292.9 4.0 296.9 3.5Q301.0 3.0 305.0 2.4Q309.0 1.8 309.0 2.0Q309.0 2.2 305.1 3.0Q301.1 3.7 297.0 4.3Q293.0 5.0 288.9 5.5Q284.8 6.1 280.6 6.6Q276.5 7.0 272.2 7.5Q268.0 7.9 263.6 8.2Q259.3 8.5 254.8 8.8Q250.4 9.1 245.9 9.3Q241.4 9.5 236.7 9.6Q232.1 9.8 227.3 9.8Q222.6 9.9 217.7 9.9Q212.8 9.9 207.8 9.9Q202.8 9.9 197.6 9.8Q192.5 9.7 187.2 9.5Q181.9 9.4 174.5 9.2Q167.0 9.0 159.6 8.9Q152.3 8.8 145.0 8.7Q137.7 8.7 130.6 8.7Q123.4 8.8 116.4 8.9Q109.4 9.0 102.5 9.2Q95.6 9.4 89.0 9.6Q82.3 9.9 75.8 10.2Q69.2 10.5 62.9 10.9Q56.6 11.3 50.6 11.7Q44.5 12.2 38.7 12.7Q32.8 13.2 27.2 13.8Q21.7 14.4 16.4 15.1Q11.1 15.8 6.1 16.5Z';

const cleanCategoryName = (value = '') =>
  value
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .trim();

const productImage = (product) => product?.images?.[0] || product?.image || '';
const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const hasValidSale = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular;
};
const effectivePrice = (product) => (hasValidSale(product) ? product.salePrice : product?.price);
const formatPrice = (value) => `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function ProductCard({ product, onAdd, added, hidden = false }) {
  const image = productImage(product);
  const hasSale = hasValidSale(product);
  const available = product.stock > 0;

  // `hidden` keeps the card (and its link) in the page for search engines while
  // "Show more" holds it back from view.
  return (
    <article className={styles.productCard} hidden={hidden}>
      <Link href={productPath(product)} className={styles.productImageLink} aria-label={`View ${product.name}`}>
        <div className={styles.productImageFrame}>
          {image ? (
            <Image
              src={image}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={styles.productImage}
            />
          ) : (
            <div className={styles.imagePlaceholder}><Sparkles size={24} /></div>
          )}
          {!available && <span className={styles.productBadge}>By commission</span>}
        </div>
      </Link>

      <div className={styles.productMeta}>
        <div>
          <p className={styles.productCategory}>{cleanCategoryName(product.category)}</p>
          <Link href={productPath(product)} className={styles.productName} title={product.name}>{product.name}</Link>
        </div>
        <div className={styles.priceRow}>
          <span className={styles.productPrice}>{formatPrice(effectivePrice(product))}</span>
          {hasSale && <span className={styles.oldPrice}>{formatPrice(product.price)}</span>}
        </div>
      </div>

      {available ? (
        <button
          type="button"
          className={`${styles.addButton} ${added ? styles.addedButton : ''}`}
          onClick={() => onAdd(product)}
        >
          {added ? <><Check size={16} /> Added to bag</> : 'Add to bag'}
        </button>
      ) : (
        <Link href={commissionPathFor(product.name)} className={styles.addButton} data-cta="card_commission_link">
          Commission this
        </Link>
      )}
    </article>
  );
}

function CategoryTile({ title, image, className = '', href }) {
  return (
    <Link href={href} className={`${styles.categoryTile} ${className}`}>
      {image ? (
        <Image src={image} alt="" fill sizes="(max-width: 700px) 100vw, 50vw" className={styles.categoryImage} />
      ) : (
        <div className={styles.categoryFallback} />
      )}
      <span className={styles.categoryOverlay} />
      <span className={styles.categoryCopy}>
        <span className={styles.categoryTitle}>{title}</span>
        <span className={styles.categoryArrow}>Explore <ArrowRight size={14} /></span>
      </span>
    </Link>
  );
}

export default function Home({ initialProducts, initialCategories, initialBanner, initialReviews, hero, story }) {
  const products = useMemo(() => initialProducts || [], [initialProducts]);
  const categories = useMemo(() => initialCategories || [], [initialCategories]);
  const banner = initialBanner || { text: '', active: false };
  const reviews = initialReviews || [];
  const { addToCart } = useCart();
  const [addedProductId, setAddedProductId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  // `hero` is today's piece (lib/hero.js), chosen on the server so the page
  // never swaps photos while it loads.
  const heroProduct = useMemo(
    () => products.find((p) => p.slug === hero?.slug) || products.find((p) => productImage(p)) || null,
    [products, hero]
  );
  const heroImage = hero?.image || productImage(heroProduct);

  // The story photo rotates daily too, always on a different piece from the hero.
  const storyProduct = useMemo(
    () => products.find((p) => p.slug === story?.slug) || products.find((p) => p._id !== heroProduct?._id && productImage(p)) || null,
    [products, story, heroProduct]
  );
  const storyImage = story?.image || productImage(storyProduct);

  const featuredProducts = useMemo(() => {
    const chosen = SIGNATURE_SLUGS.map((slug) => products.find((p) => p.slug === slug)).filter(Boolean);
    const others = products.filter((p) => p.featured && !chosen.includes(p));
    return [...chosen, ...others].filter((p) => productImage(p) && p._id !== heroProduct?._id).slice(0, 4);
  }, [products, heroProduct]);

  const realCategories = useMemo(() => {
    return categories
      .map((category) => ({
        ...category,
        products: products.filter((product) => product.category === category.name),
      }))
      .filter((category) => category.products.length > 0)
      .slice(0, 3);
  }, [categories, products]);

  // Collections without a tile above still get a crawlable text link from the
  // homepage — "crochet flowers" had been ranking product pages instead of
  // /collections/flowers because nothing on the homepage pointed at it.
  const moreCategories = useMemo(() => {
    const shown = new Set(realCategories.map((category) => category.name));
    return categories.filter((category) => !shown.has(category.name)
      && products.some((product) => product.category === category.name));
  }, [categories, products, realCategories]);

  const catalogueProducts = useMemo(() => {
    const list = activeCategory === 'all'
      ? products
      : products.filter((product) => product.category === activeCategory);
    // Pieces that can be ordered online first; commission-only ones after.
    return [...list].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  }, [activeCategory, products]);

  // "All pieces": instant search over the catalogue already on the page (same
  // matching as the navbar search: synonyms, prefixes, one-letter typos) plus a
  // "Show more" button — 7 at a time on phones, 11 on larger screens, so the
  // commission card completes the last row.
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(11);
  const [visibleCount, setVisibleCount] = useState(11);
  const searchIndex = useMemo(
    () => buildSearchIndex(products.map((product) => ({ ...product, text: product.description || '' }))),
    [products]
  );
  const searching = query.trim().length > 0;

  const shownProducts = useMemo(() => {
    if (!searching) return catalogueProducts;
    const inView = new Set(catalogueProducts.map((product) => String(product._id)));
    return searchProducts(searchIndex, query, products.length || 1)
      .filter((doc) => inView.has(String(doc._id)));
  }, [catalogueProducts, products.length, query, searchIndex, searching]);

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 700px)');
    const apply = () => setPageSize(phone.matches ? 7 : 11);
    apply();
    phone.addEventListener('change', apply);
    return () => phone.removeEventListener('change', apply);
  }, []);

  // Start again from the first page whenever the list itself changes.
  useEffect(() => { setVisibleCount(pageSize); }, [pageSize, activeCategory, query]);

  const limit = searching ? shownProducts.length : visibleCount;
  const remaining = Math.max(0, shownProducts.length - limit);

  const handleAdd = (product) => {
    if (product.stock <= 0) return;
    addToCart(product, 1);
    setAddedProductId(product._id);
    window.setTimeout(() => setAddedProductId(null), 1400);
  };

  const chooseCategory = (category) => {
    setActiveCategory(category);
    setQuery('');
    window.setTimeout(() => document.getElementById('all-pieces')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // Homepage FAQ content lives in one place so the visible accordion and the
  // FAQPage schema can never drift apart.
  const homeFaqs = [
    {
      q: 'How do I order from Nidsscrochet?',
      a: `Add a piece to your bag and check out securely with Razorpay. UPI, cards, netbanking and supported wallets are available. For custom pieces, message us directly on WhatsApp at ${WHATSAPP_DISPLAY} or on Instagram @Nidsscrochet.`,
    },
    {
      q: 'Do you deliver across India?',
      a: `Yes, Nidsscrochet ships pan-India from Mumbai. ${SHIPPING_RATES_SENTENCE} Some pieces are marked free shipping regardless of order value.`,
    },
    {
      q: 'Do you ship crochet gifts outside India?',
      a: INTERNATIONAL_ORDER_SENTENCE,
    },
    {
      q: 'Can I request a custom crochet design?',
      a: 'Yes. Send your idea, a reference image, colour preferences and the occasion through WhatsApp or Instagram. We confirm the design, price and timeline before you order. Custom pieces usually need 7 to 14 days to make.',
    },
    {
      q: 'Are all Nidsscrochet pieces handmade?',
      a: 'Yes. Every piece is crocheted by hand by our team of artists in Mumbai and across India using yarn and handwork, not mass-production machinery. Small variations between pieces are normal and expected.',
    },
    {
      q: 'How long do custom crochet orders take?',
      a: 'Custom pieces usually take around 7 to 14 days depending on complexity and current order volume. Bulk and corporate orders need more advance notice.',
    },
    {
      q: 'Is crosia the same as crochet?',
      a: 'Yes. Crosia is the common Indian word for crochet, used for both the craft and its hook. Nidsscrochet makes handmade crosia flowers, bouquets, plushies and keychains, all crocheted by hand in India.',
    },
    {
      q: 'What is Nidsscrochet?',
      a: 'Nidsscrochet is a handmade crochet studio founded in 2024 by Nidhi Tripathi in Mumbai, India, and now run with a team of artists. It sells crochet bouquets, forever flowers, amigurumi plushies, keychains and custom handmade gifts, with delivery across India and international orders arranged on WhatsApp.',
    },
  ];

  // A single @graph with stable @ids. This is what search engines and AI answer
  // engines use to understand "who is this business" rather than guessing.
  // Real product photography converts far better on WhatsApp/Instagram than a
  // text card, so prefer the hero image and fall back to the branded OG file.
  // Always the same piece: chat apps cache the preview, so it does not rotate.
  const ogImage = productImage(products.find((p) => p.slug === GRAND_BOUQUET_SLUG)) || productImage(heroProduct) || `${SITE_URL}/og-image.jpg`;

  const storeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}#organization`,
        name: 'Nidsscrochet',
        alternateName: ['Nidsscrochet Mumbai', 'nidsscrochet.in'],
        url: `${SITE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/icon-512.png`,
          width: 512,
          height: 512,
        },
        description:
          'Nidsscrochet is a handmade crochet studio in Mumbai, India, founded in 2024 by Nidhi Tripathi. It makes crochet bouquets, forever flowers, amigurumi plushies, keychains and custom handmade gifts, delivered across India, with international orders arranged on WhatsApp. It also takes custom and bulk crochet orders for businesses, such as corporate gifts and mascot plushies.',
        foundingDate: '2024',
        founder: {
          '@type': 'Person',
          '@id': `${SITE_URL}/about#nidhi`,
          url: `${SITE_URL}/about`,
          name: 'Nidhi Tripathi',
          jobTitle: 'Founder and Crochet Artist',
        },
        email: 'business@nidsscrochet.in',
        telephone: PHONE_SCHEMA,
        address: { '@type': 'PostalAddress', ...BUSINESS_ADDRESS_PARTS },
        hasShippingService: shippingServiceSchema,
        hasMerchantReturnPolicy: merchantReturnPolicySchema,
        // Official profiles, as clean URLs (no share-tracking parameters), so
        // search engines and AI assistants can tie them to this business.
        sameAs: [
          'https://www.instagram.com/nidsscrochet/',
          'https://www.youtube.com/@nidsscrochet',
          // Independent directory of Indian makers that lists this shop.
          'https://giftexpertideas.com/makers/nidsscrochet/',
        ],
        contactPoint: [
          {
            '@type': 'ContactPoint',
            telephone: PHONE_SCHEMA,
            contactType: 'customer service',
            areaServed: 'IN',
            availableLanguage: ['English', 'Hindi'],
          },
          {
            // International orders are taken on WhatsApp (see lib/policy.js).
            '@type': 'ContactPoint',
            telephone: PHONE_SCHEMA,
            contactType: 'sales',
            name: 'International orders on WhatsApp',
            url: POLICY_URL,
            areaServed: INTERNATIONAL_COUNTRY_CODES,
            availableLanguage: ['English'],
          },
        ],
      },
      {
        '@type': 'OnlineStore',
        '@id': `${SITE_URL}#store`,
        name: 'Nidsscrochet',
        url: `${SITE_URL}/`,
        parentOrganization: { '@id': `${SITE_URL}#organization` },
        description:
          'Handcrafted crochet bouquets, forever flowers, plushies and custom gifts made by hand in India, delivered across India, with international orders on request.',
        areaServed: { '@type': 'Country', name: 'India' },
        currenciesAccepted: 'INR',
        paymentAccepted: 'UPI, Credit Card, Debit Card, Netbanking, Wallet, Cash on Delivery',
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Crochet collections',
          itemListElement: categories.map((category, index) => ({
            '@type': 'OfferCatalog',
            position: index + 1,
            name: cleanCategoryName(category.name),
            url: `${SITE_URL}/collections/${slugify(category.name)}`,
          })),
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        url: `${SITE_URL}/`,
        // Google reads name/alternateName here for the "site name" shown in
        // results. Only the one-word spelling: listing "Nids Crochet" as an
        // alternate name made Google's AI Overview call the brand that.
        name: 'Nidsscrochet',
        alternateName: ['nidsscrochet.in'],
        publisher: { '@id': `${SITE_URL}#organization` },
        inLanguage: 'en-IN',
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}#faq`,
        mainEntity: homeFaqs.map((item) => ({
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
        <title>Nidsscrochet | Premium Handmade Crochet Gifts, Forever Flowers & Plushies</title>
        <meta name="description" content="Premium handmade crochet gifts from our Mumbai studio: forever flower bouquets, plushies and custom pieces for every person and occasion. Delivered across India." />
        <meta name="keywords" content="Nidsscrochet, crochet shop Mumbai, handmade crochet India, crochet bouquet, forever flowers, crochet plushies, custom crochet gifts" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        <link rel="canonical" href="https://www.nidsscrochet.in/" />
        <meta name="author" content="Nidhi Tripathi" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="theme-color" content="#fffaf3" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.nidsscrochet.in/" />
        <meta property="og:title" content="Nidsscrochet | Crochet gifts, made for one person at a time" />
        <meta property="og:description" content="Handmade bouquets, forever flowers, plushies and custom crochet gifts from our Mumbai studio." />
        <meta property="og:image" content={shareImage(ogImage)} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Handmade crochet bouquets and plushies by Nidsscrochet, Mumbai" />
        <meta property="og:site_name" content="Nidsscrochet" />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Nidsscrochet | Handmade crochet gifts" />
        <meta name="twitter:description" content="Crochet bouquets, forever flowers, plushies and custom gifts handmade in India." />
        <meta name="twitter:image" content={shareImage(ogImage)} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(storeSchema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        {banner.active && banner.text && (
          <div className={styles.saleBanner}><Sparkles size={14} /> {banner.text}</div>
        )}

        <div className={styles.heroBand}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Made to order by 30+ artists across India</p>
            <h1>
              Crochet gifts, made for{' '}
              <span className={styles.penWord}>
                one person
                <svg viewBox="0 0 300 26" aria-hidden="true" focusable="false"><path d={PEN_STROKE} /></svg>
              </span>{' '}
              at a time.
            </h1>
            <p className={styles.heroDescription}>
              Tell us who it is for. You talk directly to the studio, we design the piece with you, and an artist makes it by hand.
            </p>
            <div className={styles.heroActions} data-hero-actions>
              <Link href={COMMISSION_PATH} className={styles.primaryButton} data-cta="homepage_hero_commission">Commission a piece</Link>
              <Link href="/gifts" className={styles.secondaryButton} data-cta="homepage_hero_gifts">Find a gift</Link>
            </div>
          </div>

          <div className={styles.heroVisual}>
            {heroProduct && heroImage ? (
              <Link href={productPath(heroProduct)} className={styles.heroImageWrap}>
                <Image src={heroImage} alt={heroProduct.name} fill priority sizes="(max-width: 900px) 100vw, 52vw" className={styles.heroImage} style={{ objectPosition: hero?.position }} />
                <span className={styles.heroCaption}>{hero?.caption || heroProduct.name} <ArrowRight size={14} /></span>
              </Link>
            ) : <div className={styles.heroImageWrap} />}
          </div>
        </section>
        </div>

        <section className={`${styles.section} ${styles.lovedSection}`} id="signature">
          <div className={styles.sectionHeadingRow}>
            <h2>From the studio</h2>
            <button type="button" className={styles.textLink} onClick={() => chooseCategory('all')}>See all pieces <ArrowRight size={15} /></button>
          </div>
          <div className={styles.productGrid}>
            {featuredProducts.map((product) => (
              <ProductCard key={product._id} product={product} onAdd={handleAdd} added={addedProductId === product._id} />
            ))}
          </div>
        </section>

        <section className={`${styles.section} ${styles.giftSection}`} id="gifts" aria-labelledby="gifts-heading">
          <div className={styles.giftCopy}>
            <h2 id="gifts-heading">Who is it for?</h2>
            <ul className={styles.giftLinks}>
              {GIFT_PAGES.map((page) => (
                <li key={page.slug}><Link href={`/gifts/${page.slug}`} data-cta="homepage_gift_link">{page.nav} <ArrowRight size={16} /></Link></li>
              ))}
            </ul>
          </div>
          <div className={styles.giftCompare}>
            <h3>A gift that stays, next to the usual ones</h3>
            <GiftComparison short />
          </div>
        </section>

        <section className={styles.customSection} id="custom">
          <div className={styles.customCopy}>
            <h2>The best pieces begin with your story.</h2>
            <p>A first bouquet, a grandmother’s favourite flower, the two of you as dolls. Tell us who it is for and we will design it with you. We call it {PROCESS_NAME}.</p>
            <div className={styles.heroActions}>
              <Link href={COMMISSION_PATH} className={styles.primaryButton} data-cta="homepage_custom_order_button">Commission a piece</Link>
              <a href={WHATSAPP_URL} data-cta="homepage_custom_whatsapp" target="_blank" rel="noopener noreferrer" className={styles.secondaryButton}>
                Ask on WhatsApp <MessageCircle size={16} />
              </a>
            </div>
          </div>
          <div className={styles.customFacts}>
            {COMMISSION_STEPS.map((step, index) => (
              <div key={step.title}><span>{index + 1}</span><strong>{step.title}</strong><p>{step.text}</p></div>
            ))}
          </div>
        </section>

        <section className={styles.storySection} id="story">
          <div className={styles.storyVisual}>
            {storyImage && (
              <Image src={storyImage} alt={`${storyProduct.name}, handmade by Nidsscrochet`} fill sizes="(max-width: 800px) 100vw, 48vw" className={styles.storyImage} style={{ objectPosition: story?.position }} />
            )}
          </div>
          <div className={styles.storyCopy}>
            <h2>It began with one hook. Now it is many hands.</h2>
            <p>Nidsscrochet started in Mumbai in 2024, when Nidhi Tripathi picked up a hook to make slow, handmade gifts. Today more than 30 crochet artists, in Mumbai and across India, work with us, one stitch at a time, on every petal, ear and tiny jumper.</p>
            <p>What has not changed is how a piece begins: with you, telling us about somebody. You talk to the studio directly, and we make each piece only after it is ordered.</p>
            <Link href="/about" className={styles.textLink}>More about the studio <ArrowRight size={15} /></Link>
            <a href={INSTAGRAM_URL} data-cta="homepage_instagram_link" target="_blank" rel="noopener noreferrer" className={styles.textLink}><Instagram size={16} /> See what is on the hook now</a>
          </div>
        </section>

        {/* Featured general reviews only — chosen by hand in the admin
            "Customer love" tab. Hidden entirely until at least one exists. */}
        {reviews.length > 0 && (
          <section className={`${styles.section} ${styles.reviewSection}`} aria-labelledby="customer-love-heading">
            <div className={styles.centerHeading}>
              <h2 id="customer-love-heading">What people say when it arrives</h2>
            </div>
            <div className={styles.reviewGrid} data-count={reviews.length}>
              {reviews.map((review) => <TestimonialCard key={review._id} review={review} />)}
            </div>
            <div className={styles.reviewMore}>
              <Link href="/reviews" className={styles.textLink}>Read all reviews <ArrowRight size={15} /></Link>
            </div>
          </section>
        )}

        <section className={styles.section} id="shop">
          <div className={styles.sectionHeadingRow}>
            <div>
              <h2>The collections</h2>
            </div>
          </div>

          <div className={styles.categoryGrid}>
            {realCategories.map((category, index) => (
              <CategoryTile
                key={category._id}
                title={cleanCategoryName(category.name)}
                image={productImage(category.products[0])}
                className={index === 0 ? styles.categoryTall : ''}
                href={`/collections/${slugify(category.name)}`}
              />
            ))}
            <CategoryTile
              title="Gifts for someone special"
              image={productImage(products[3]) || productImage(products[0])}
              className={styles.categoryAccentTile}
              href="/gifts"
            />
          </div>
          {moreCategories.length > 0 && (
            <p className={styles.moreCollections}>
              Also handmade:{' '}
              {moreCategories.map((category, index) => (
                <span key={category._id}>
                  {index > 0 && ' · '}
                  <Link href={`/collections/${slugify(category.name)}`}>
                    {getCollectionSeo(category.name).anchor}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </section>

        <section className={styles.section} id="all-pieces">
          <div className={styles.sectionHeadingRow}>
            <div>
              <h2>{activeCategory === 'all' ? 'All pieces' : cleanCategoryName(activeCategory)}</h2>
            </div>
            {activeCategory !== 'all' && <button type="button" className={styles.textLink} onClick={() => setActiveCategory('all')}>View everything <ArrowRight size={15} /></button>}
          </div>

          <div className={styles.catalogueTools}>
            <label className={styles.catalogueSearch}>
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${products.length} handmade pieces`}
                aria-label="Search the pieces on this page"
                enterKeyHint="search"
                maxLength={60}
              />
              {searching && (
                <button type="button" className={styles.catalogueSearchClear} onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={15} />
                </button>
              )}
            </label>
            <div className={styles.catalogueChips} role="group" aria-label="Filter by collection">
              <button type="button" className={styles.catalogueChip} data-active={activeCategory === 'all'} onClick={() => setActiveCategory('all')}>All</button>
              {categories
                .filter((category) => products.some((product) => product.category === category.name))
                .map((category) => (
                  <button
                    key={category._id || category.name}
                    type="button"
                    className={styles.catalogueChip}
                    data-active={activeCategory === category.name}
                    onClick={() => setActiveCategory(category.name)}
                  >
                    {cleanCategoryName(category.name)}
                  </button>
                ))}
            </div>
          </div>

          {shownProducts.length > 0 ? (
            <>
              <div className={`${styles.productGrid} ${styles.catalogueGrid}`}>
                {shownProducts.map((product, index) => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    onAdd={handleAdd}
                    added={addedProductId === product._id}
                    hidden={index >= limit}
                  />
                ))}
                {!searching && <CommissionCard cta="homepage_grid_commission" />}
              </div>
              {searching ? (
                <p className={styles.catalogueCount} aria-live="polite">
                  {shownProducts.length} {shownProducts.length === 1 ? 'piece matches' : 'pieces match'} &ldquo;{query.trim()}&rdquo;
                </p>
              ) : (
                <div className={styles.catalogueMore}>
                  <p className={styles.catalogueCount} aria-live="polite">Showing {Math.min(limit, shownProducts.length)} of {shownProducts.length}</p>
                  {remaining > 0 && (
                    <button type="button" className={styles.catalogueMoreButton} onClick={() => setVisibleCount((count) => count + pageSize)}>
                      Show {Math.min(pageSize, remaining)} more {Math.min(pageSize, remaining) === 1 ? 'piece' : 'pieces'}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : searching ? (
            <div className={styles.emptyState}>
              <p>Nothing matches &ldquo;{query.trim()}&rdquo; yet, but most pieces can be made to order.</p>
              <a href={WHATSAPP_URL} data-cta="homepage_search_no_results" target="_blank" rel="noopener noreferrer" className={styles.primaryButton}>
                Ask us on WhatsApp <MessageCircle size={16} />
              </a>
            </div>
          ) : (
            <div className={styles.emptyState}>Nothing here just yet — more little things are being made.</div>
          )}
        </section>

        <section className={styles.faqSection}>
          <div className={styles.faqHeading}>
            <h2>Before you order</h2>
            <p>Need something else? Message us on WhatsApp and we’ll help.</p>
          </div>
          <div className={styles.faqList}>
            {homeFaqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}<ChevronRight size={18} /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

      </main>

      <SiteFooter onHome />
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();

    const optimizeImage = (url) => {
      if (!url || !url.includes('cloudinary')) return url;
      return url.replace('/upload/', '/upload/w_1000,q_82,f_auto/');
    };

    const [productsRaw, categoriesRaw, bannerRaw, reviewsRaw] = await Promise.all([
      Product.find({ active: true }).sort({ featured: -1, createdAt: -1 }).limit(100).lean(),
      Category.find({ active: true }).sort({ order: 1 }).lean(),
      Banner.findOne().sort({ updatedAt: -1 }).lean(),
      Testimonial.find({ approved: true, featured: true })
        .sort({ featuredAt: -1, createdAt: -1 })
        .limit(MAX_FEATURED_TESTIMONIALS)
        .select('name rating comment photo verifiedPurchase createdAt')
        .lean(),
    ]);

    const serialize = (doc) => ({
      ...doc,
      _id: doc._id.toString(),
      productId: doc.productId?.toString?.() || doc.productId || null,
      createdAt: doc.createdAt?.toISOString() || null,
      updatedAt: doc.updatedAt?.toISOString() || null,
    });

    const products = productsRaw.map((product) => {
      const serialized = serialize(product);
      if (serialized.image) serialized.image = optimizeImage(serialized.image);
      if (serialized.images) serialized.images = serialized.images.map(optimizeImage);
      return serialized;
    });

    const reviewAgg = await Review.aggregate([
      { $group: { _id: '$productId', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
    ]);
    const reviewMap = Object.fromEntries(reviewAgg.map((review) => [review._id.toString(), review]));
    products.forEach((product) => {
      product.averageRating = reviewMap[product._id]?.averageRating ? Math.round(reviewMap[product._id].averageRating * 10) / 10 : 0;
      product.reviewCount = reviewMap[product._id]?.reviewCount || 0;
    });

    return {
      props: {
        hero: heroForDay(products),
        story: storyForDay(products),
        initialProducts: JSON.parse(JSON.stringify(products)),
        initialCategories: JSON.parse(JSON.stringify(categoriesRaw.map(serialize))),
        initialBanner: JSON.parse(JSON.stringify(bannerRaw ? serialize(bannerRaw) : { text: '', active: false })),
        initialReviews: reviewsRaw.map(toPublicTestimonial),
      },
      revalidate: 300,
    };
  } catch (error) {
    // Throw so ISR keeps the last good homepage instead of caching one with an
    // empty product grid and no collection links.
    console.error('getStaticProps error:', error);
    throw error;
  }
}
