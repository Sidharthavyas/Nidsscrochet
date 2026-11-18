import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Heart,
  Instagram,
  MapPin,
  MessageCircle,
  PackageCheck,
  Scissors,
  Search,
  X,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import TestimonialCard from '@/components/TestimonialCard';
import { useCart } from '@/context/CartContext';
import styles from '../styles/HomePremium.module.css';
import { productPath, slugify, SITE_URL } from '../lib/slug';
import { PHONE_SCHEMA, WHATSAPP_CUSTOM_ORDER_MESSAGE, WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';

import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import Category from '../models/Category';
import Banner from '../models/Banner';
import Review from '../models/Review';
import Testimonial from '../models/Testimonial';
import { MAX_FEATURED_TESTIMONIALS, toPublicTestimonial } from '../lib/testimonials';
import { safeJsonLd } from '../lib/jsonLd';
import { INTERNATIONAL_COUNTRY_CODES, INTERNATIONAL_ORDER_SENTENCE, POLICY_URL } from '../lib/policy';
import { SHIPPING_RATES_SENTENCE } from '../lib/shipping';
import { getCollectionSeo } from '../lib/seo';
import { buildSearchIndex, searchProducts } from '../lib/search';

const WHATSAPP_URL = whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE);
const INSTAGRAM_URL = 'https://www.instagram.com/Nidsscrochet?igsh=cXp1NWFtNWplaHc3';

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
          {product.featured && <span className={styles.productBadge}>Loved</span>}
          {!available && <span className={styles.soldBadge}>Sold out</span>}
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

      <button
        type="button"
        className={`${styles.addButton} ${added ? styles.addedButton : ''}`}
        disabled={!available}
        onClick={() => onAdd(product)}
      >
        {added ? <><Check size={16} /> Added to bag</> : available ? <>Add to bag <ArrowRight size={15} /></> : 'Sold out'}
      </button>
    </article>
  );
}

function CategoryTile({ title, eyebrow, image, className = '', href }) {
  return (
    <Link href={href} className={`${styles.categoryTile} ${className}`}>
      {image ? (
        <Image src={image} alt="" fill sizes="(max-width: 700px) 100vw, 50vw" className={styles.categoryImage} />
      ) : (
        <div className={styles.categoryFallback} />
      )}
      <span className={styles.categoryOverlay} />
      <span className={styles.categoryCopy}>
        <span className={styles.categoryEyebrow}>{eyebrow}</span>
        <span className={styles.categoryTitle}>{title}</span>
        <span className={styles.categoryArrow}>Explore <ArrowRight size={14} /></span>
      </span>
    </Link>
  );
}

export default function Home({ initialProducts, initialCategories, initialBanner, initialReviews }) {
  const products = useMemo(() => initialProducts || [], [initialProducts]);
  const categories = useMemo(() => initialCategories || [], [initialCategories]);
  const banner = initialBanner || { text: '', active: false };
  const reviews = initialReviews || [];
  const { addToCart } = useCart();
  const [addedProductId, setAddedProductId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  const heroProduct = useMemo(() => {
    const preferred = products.find((p) => /daisy|bouquet|flower|bloom/i.test(`${p.name} ${p.category}`) && productImage(p));
    return preferred || products.find((p) => productImage(p)) || null;
  }, [products]);

  const secondHeroProduct = useMemo(() => {
    return products.find((p) => p._id !== heroProduct?._id && /bouquet|flower|rose|bloom/i.test(`${p.name} ${p.category}`) && productImage(p))
      || products.find((p) => p._id !== heroProduct?._id && productImage(p))
      || null;
  }, [products, heroProduct]);

  const featuredProducts = useMemo(() => {
    const featured = products.filter((p) => p.featured && productImage(p));
    const pool = featured.length >= 4 ? featured : products.filter((p) => productImage(p));
    return pool
      .slice()
      .sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))
      .slice(0, 4);
  }, [products]);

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

  const under800 = useMemo(() => products.filter((product) => {
    const price = numericPrice(effectivePrice(product));
    return price > 0 && price <= 800;
  }), [products]);

  const catalogueProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    if (activeCategory === 'under-800') return under800;
    return products.filter((product) => product.category === activeCategory);
  }, [activeCategory, products, under800]);

  // "All pieces": instant search over the catalogue already on the page (same
  // matching as the navbar search: synonyms, prefixes, one-letter typos) plus a
  // "Show more" button — 8 at a time on phones, 12 on larger screens.
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(12);
  const [visibleCount, setVisibleCount] = useState(12);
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
    const apply = () => setPageSize(phone.matches ? 8 : 12);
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
      a: 'Yes. Every piece is crocheted by hand by our small team of artisans in Mumbai using yarn and handwork, not mass-production machinery. Small variations between pieces are normal and expected.',
    },
    {
      q: 'How long do custom crochet orders take?',
      a: 'Custom pieces usually take around 7 to 14 days depending on complexity and current order volume. Bulk and corporate orders need more advance notice.',
    },
    {
      q: 'Is crosia the same as crochet?',
      a: 'Yes. Crosia is the common Indian word for crochet, used for both the craft and its hook. Nidsscrochet makes handmade crosia flowers, bouquets, plushies and keychains, all crocheted by hand in Mumbai.',
    },
    {
      q: 'What is Nidsscrochet?',
      a: 'Nidsscrochet is a handmade crochet studio founded in 2024 by Nidhi Tripathi in Mumbai, India, and now run with a small team of artisans. It sells crochet bouquets, forever flowers, amigurumi plushies, keychains and custom handmade gifts, with delivery across India and international orders arranged on WhatsApp.',
    },
  ];

  // A single @graph with stable @ids. This is what search engines and AI answer
  // engines use to understand "who is this business" rather than guessing.
  // Real product photography converts far better on WhatsApp/Instagram than a
  // text card, so prefer the hero image and fall back to the branded OG file.
  const ogImage = productImage(heroProduct) || `${SITE_URL}/og-image.jpg`;

  const storeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}#organization`,
        name: 'Nidsscrochet',
        alternateName: ['Nidss Crochet', 'Nids Crochet', 'Nidsscrochet by Nidhi Tripathi', 'nidsscrochet.in'],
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
          name: 'Nidhi Tripathi',
          jobTitle: 'Founder and Crochet Artist',
        },
        email: 'business@nidsscrochet.in',
        telephone: PHONE_SCHEMA,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Mumbai',
          addressRegion: 'Maharashtra',
          addressCountry: 'IN',
        },
        // Official profiles, as clean URLs (no share-tracking parameters), so
        // search engines and AI assistants can tie them to this business.
        sameAs: [
          'https://www.instagram.com/nidsscrochet/',
          'https://www.youtube.com/@nidsscrochet',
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
          'Handcrafted crochet bouquets, forever flowers, plushies and custom gifts made by hand in Mumbai, India, delivered across India, with international orders on request.',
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
        // results, and they help it treat "nidsscrochet" as a brand rather than
        // a misspelling of "kids crochet".
        name: 'Nidsscrochet',
        alternateName: ['Nidss Crochet', 'Nids Crochet', 'nidsscrochet.in'],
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
        <title>Nidsscrochet | Handmade Crochet Flowers, Plushies & Custom Gifts</title>
        <meta name="description" content="Shop handmade crochet bouquets, forever flowers, plushies and custom gifts from our Mumbai studio. Delivered across India; international orders on request." />
        <meta name="keywords" content="Nidsscrochet, crochet shop Mumbai, handmade crochet India, crochet bouquet, forever flowers, crochet plushies, custom crochet gifts" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        <link rel="canonical" href="https://www.nidsscrochet.in/" />
        <meta name="author" content="Nidhi Tripathi" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="theme-color" content="#fffaf3" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.nidsscrochet.in/" />
        <meta property="og:title" content="Nidsscrochet | Crochet pieces made to be loved for years" />
        <meta property="og:description" content="Handmade bouquets, forever flowers, plushies and custom crochet gifts from our Mumbai studio." />
        <meta property="og:image" content={ogImage} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Handmade crochet bouquets and plushies by Nidsscrochet, Mumbai" />
        <meta property="og:site_name" content="Nidsscrochet" />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Nidsscrochet | Handmade crochet gifts" />
        <meta name="twitter:description" content="Crochet bouquets, forever flowers, plushies and custom gifts handmade in Mumbai." />
        <meta name="twitter:image" content={ogImage} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(storeSchema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        {banner.active && banner.text && (
          <div className={styles.saleBanner}><Sparkles size={14} /> {banner.text}</div>
        )}

        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span /> Handmade in Mumbai · Est. 2024</p>
            <h1>Crochet pieces made to be <em>loved</em> for years.</h1>
            <p className={styles.heroDescription}>
              Handmade bouquets, forever flowers and soft little keepsakes, crocheted by hand in Mumbai. Thoughtful gifts, custom colours and delivery across India — outside India? Just ask.
            </p>
            <div className={styles.heroActions}>
              <a href="#loved-most" className={styles.primaryButton}>Shop bestsellers <ArrowRight size={16} /></a>
              <a href="#custom" className={styles.secondaryButton}>Create a custom piece</a>
            </div>
            <div className={styles.heroNote}>
              <span className={styles.noteDots}><i>♡</i><i>✿</i><i>○</i></span>
              <span>Made slowly, packed with care.<br />No machines. No mass production.</span>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <div className={styles.heroSticker}><strong>100% handmade</strong><span>one stitch<br />at a time</span></div>
            {heroProduct && productImage(heroProduct) ? (
              <Link href={productPath(heroProduct)} className={styles.heroImageWrap}>
                <Image src={productImage(heroProduct)} alt={heroProduct.name} fill priority sizes="(max-width: 900px) 100vw, 52vw" className={styles.heroImage} />
              </Link>
            ) : <div className={styles.heroImageWrap} />}
            <span className={styles.heroLabel}>Forever flowers ♡</span>
            {secondHeroProduct && productImage(secondHeroProduct) && (
              <Link href={productPath(secondHeroProduct)} className={styles.heroInset}>
                <Image src={productImage(secondHeroProduct)} alt={secondHeroProduct.name} fill sizes="220px" className={styles.heroInsetImage} />
              </Link>
            )}
          </div>
        </section>

        <section className={styles.trustStrip} aria-label="Store benefits">
          <span><Scissors size={15} /> Handmade in Mumbai</span>
          <span><MapPin size={15} /> Made in Mumbai</span>
          <span><PackageCheck size={15} /> Pan-India delivery</span>
          <span><ShieldCheck size={15} /> Secure Razorpay checkout</span>
        </section>

        <section className={styles.section} id="shop">
          <div className={styles.sectionHeadingRow}>
            <div>
              <p className={styles.sectionKicker}>Find your favourite</p>
              <h2>Shop by <em>feeling.</em></h2>
            </div>
            <p className={styles.sectionIntro}>Little things that stay long after the occasion is over.</p>
          </div>

          <div className={styles.categoryGrid}>
            {realCategories.map((category, index) => (
              <CategoryTile
                key={category._id}
                title={cleanCategoryName(category.name)}
                eyebrow={index === 0 ? 'For gifting' : index === 1 ? 'Made to keep' : 'Soft & sweet'}
                image={productImage(category.products[0])}
                className={index === 0 ? styles.categoryTall : ''}
                href={`/collections/${slugify(category.name)}`}
              />
            ))}
            <CategoryTile
              title="Gifts under ₹800"
              eyebrow="Tiny treasures"
              image={productImage(under800[0]) || productImage(products[3])}
              className={styles.categoryAccentTile}
              href="/collections/gifts-under-800"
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

        <section className={`${styles.section} ${styles.lovedSection}`} id="loved-most">
          <div className={styles.sectionHeadingRow}>
            <div>
              <p className={styles.sectionKicker}>The ones everyone asks about</p>
              <h2>Loved <em>most.</em></h2>
            </div>
            <button type="button" className={styles.textLink} onClick={() => chooseCategory('all')}>See all pieces <ArrowRight size={15} /></button>
          </div>
          <div className={styles.productGrid}>
            {featuredProducts.map((product) => (
              <ProductCard key={product._id} product={product} onAdd={handleAdd} added={addedProductId === product._id} />
            ))}
          </div>
        </section>

        <section className={styles.customSection} id="custom">
          <div className={styles.customDecor}>♡</div>
          <div className={styles.customCopy}>
            <p className={styles.sectionKicker}>Made especially for you</p>
            <h2>Have something specific <em>in mind?</em></h2>
            <p>Choose the flower, colours, character or occasion. Share your idea with us and we’ll turn it into a crochet piece that feels unmistakably yours.</p>
            <a href={WHATSAPP_URL} data-cta="homepage_custom_order_button" target="_blank" rel="noopener noreferrer" className={styles.primaryButton}>
              Start a custom order <MessageCircle size={16} />
            </a>
          </div>
          <div className={styles.customFacts}>
            <div><span>01</span><strong>Send your idea</strong><p>A reference, colour palette or simply the occasion.</p></div>
            <div><span>02</span><strong>We plan it together</strong><p>We confirm the design, timeline and price with you.</p></div>
            <div><span>03</span><strong>Made by hand</strong><p>Your piece is crocheted, checked and packed with care.</p></div>
          </div>
        </section>

        <section className={styles.storySection} id="story">
          <div className={styles.storyVisual}>
            {secondHeroProduct && productImage(secondHeroProduct) && (
              <Image src={productImage(secondHeroProduct)} alt="A handmade Nidsscrochet creation" fill sizes="(max-width: 800px) 100vw, 48vw" className={styles.storyImage} />
            )}
            <span className={styles.storyTag}><Heart size={14} fill="currentColor" /> Made one by one</span>
          </div>
          <div className={styles.storyCopy}>
            <p className={styles.sectionKicker}>Behind every stitch</p>
            <h2>Made slowly,<br />by <em>hand.</em></h2>
            <p>Nidhi started Nidsscrochet in 2024 with a crochet hook and a love for slow, handmade gifts. Today it is a small studio of Mumbai artisans, and every bouquet, plushie and keepsake is shaped by hand using soft yarn, patient stitches and the kind of attention mass-made gifts simply cannot have.</p>
            <div className={styles.storyList}>
              <span><Scissors size={17} /> 100% handcrafted</span>
              <span><Sparkles size={17} /> Custom colours available</span>
              <span><Heart size={17} /> Thoughtful gifting</span>
            </div>
            <a href={INSTAGRAM_URL} data-cta="homepage_instagram_link" target="_blank" rel="noopener noreferrer" className={styles.textLink}><Instagram size={16} /> See what we’re making</a>
          </div>
        </section>

        {/* Featured general reviews only — chosen by hand in the admin
            "Customer love" tab. Hidden entirely until at least one exists. */}
        {reviews.length > 0 && (
          <section className={`${styles.section} ${styles.reviewSection}`} aria-labelledby="customer-love-heading">
            <div className={styles.centerHeading}>
              <p className={styles.sectionKicker}>Customer love</p>
              <h2 id="customer-love-heading">Made by hand. <em>Loved in real life.</em></h2>
            </div>
            <div className={styles.reviewGrid} data-count={reviews.length}>
              {reviews.map((review) => <TestimonialCard key={review._id} review={review} />)}
            </div>
            <div className={styles.reviewMore}>
              <Link href="/reviews" className={styles.textLink}>Read all reviews <ArrowRight size={15} /></Link>
            </div>
          </section>
        )}

        <section className={styles.section} id="all-pieces">
          <div className={styles.sectionHeadingRow}>
            <div>
              <p className={styles.sectionKicker}>The whole little world</p>
              <h2>{activeCategory === 'all' ? 'All pieces.' : activeCategory === 'under-800' ? 'Gifts under ₹800.' : `${cleanCategoryName(activeCategory)}.`}</h2>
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
              {under800.length > 0 && (
                <button type="button" className={styles.catalogueChip} data-active={activeCategory === 'under-800'} onClick={() => setActiveCategory('under-800')}>Under ₹800</button>
              )}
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
            <p className={styles.sectionKicker}>Before you order</p>
            <h2>A few useful <em>things.</em></h2>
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

        <section className={styles.instagramSection}>
          <div>
            <p className={styles.sectionKicker}>More from the studio</p>
            <h2>Follow the stitches.</h2>
          </div>
          <a href={INSTAGRAM_URL} data-cta="homepage_instagram_button" target="_blank" rel="noopener noreferrer" className={styles.secondaryButton}><Instagram size={16} /> @Nidsscrochet</a>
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
      Product.find({ active: true }).sort({ featured: -1, createdAt: -1 }).limit(40).lean(),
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
