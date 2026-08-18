import { useMemo, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Heart,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { useCart } from '@/context/CartContext';
import styles from '../styles/HomePremium.module.css';

import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import Category from '../models/Category';
import Banner from '../models/Banner';
import Review from '../models/Review';

const WHATSAPP_URL = 'https://wa.me/919029562156?text=Hi%20Nidhi%21%20I%27d%20love%20to%20create%20a%20custom%20crochet%20piece.';
const INSTAGRAM_URL = 'https://www.instagram.com/Nidsscrochet?igsh=cXp1NWFtNWplaHc3';

const cleanCategoryName = (value = '') =>
  value
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .trim();

const productImage = (product) => product?.images?.[0] || product?.image || '';
const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const formatPrice = (value) => `₹${Math.round(numericPrice(value)).toLocaleString('en-IN')}`;

function ProductCard({ product, onAdd, added }) {
  const image = productImage(product);
  const hasSale = Boolean(product.salePrice && numericPrice(product.salePrice) < numericPrice(product.price));
  const available = product.stock > 0;

  return (
    <article className={styles.productCard}>
      <Link href={`/product/${product._id}`} className={styles.productImageLink} aria-label={`View ${product.name}`}>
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
          <Link href={`/product/${product._id}`} className={styles.productName} title={product.name}>{product.name}</Link>
        </div>
        <div className={styles.priceRow}>
          <span className={styles.productPrice}>{formatPrice(product.salePrice || product.price)}</span>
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

function CategoryTile({ title, eyebrow, image, className = '', onClick }) {
  return (
    <button type="button" className={`${styles.categoryTile} ${className}`} onClick={onClick}>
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
    </button>
  );
}

function ReviewCard({ review }) {
  return (
    <article className={styles.reviewCard}>
      <div className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} size={15} fill={index < review.rating ? 'currentColor' : 'none'} />
        ))}
      </div>
      <p className={styles.reviewQuote}>“{review.comment}”</p>
      <p className={styles.reviewName}>{review.name}</p>
    </article>
  );
}

export default function Home({ initialProducts, initialCategories, initialBanner, initialReviews }) {
  const products = initialProducts || [];
  const categories = initialCategories || [];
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

  const under500 = useMemo(() => products.filter((product) => numericPrice(product.salePrice || product.price) > 0 && numericPrice(product.salePrice || product.price) <= 500), [products]);

  const catalogueProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    if (activeCategory === 'under-500') return under500;
    return products.filter((product) => product.category === activeCategory);
  }, [activeCategory, products, under500]);

  const handleAdd = (product) => {
    if (product.stock <= 0) return;
    addToCart(product, 1);
    setAddedProductId(product._id);
    window.setTimeout(() => setAddedProductId(null), 1400);
  };

  const chooseCategory = (category) => {
    setActiveCategory(category);
    window.setTimeout(() => document.getElementById('all-pieces')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const storeSchema = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'Nidsscrochet',
    url: 'https://www.nidsscrochet.in/',
    description: 'Handcrafted crochet bouquets, forever flowers, plushies and custom gifts made by Nidhi in Mumbai.',
    telephone: '+91-9029562156',
    email: 'business@nidsscrochet.in',
    areaServed: 'IN',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Mumbai',
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    sameAs: [INSTAGRAM_URL],
  };

  return (
    <>
      <Head>
        <title>Nidsscrochet | Handmade Crochet Flowers, Plushies & Custom Gifts</title>
        <meta name="description" content="Shop handmade crochet bouquets, forever flowers, plushies and thoughtful custom gifts by Nidhi in Mumbai, with pan-India delivery." />
        <meta name="keywords" content="Nidsscrochet, crochet shop Mumbai, handmade crochet India, crochet bouquet, forever flowers, crochet plushies, custom crochet gifts" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        <link rel="canonical" href="https://www.nidsscrochet.in/" />
        <meta name="author" content="Nidhi Tripathi" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="theme-color" content="#fffaf3" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.nidsscrochet.in/" />
        <meta property="og:title" content="Nidsscrochet | Crochet pieces made to be loved for years" />
        <meta property="og:description" content="Handmade bouquets, forever flowers, plushies and custom crochet gifts by Nidhi in Mumbai." />
        <meta property="og:image" content="https://www.nidsscrochet.in/og-image.jpg" />
        <meta property="og:site_name" content="Nidsscrochet" />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Nidsscrochet | Handmade crochet gifts" />
        <meta name="twitter:description" content="Crochet bouquets, forever flowers, plushies and custom gifts handmade in Mumbai." />
        <meta name="twitter:image" content="https://www.nidsscrochet.in/og-image.jpg" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(storeSchema) }} />
      </Head>

      <Navbar showSearch products={products} />

      <main className={styles.page}>
        {banner.active && banner.text && (
          <div className={styles.saleBanner}><Sparkles size={14} /> {banner.text}</div>
        )}

        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span /> Handmade in Mumbai · Est. 2023</p>
            <h1>Crochet pieces made to be <em>loved</em> for years.</h1>
            <p className={styles.heroDescription}>
              Handmade bouquets, forever flowers and soft little keepsakes by Nidhi. Thoughtful gifts, custom colours and pan-India delivery.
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
              <Link href={`/product/${heroProduct._id}`} className={styles.heroImageWrap}>
                <Image src={productImage(heroProduct)} alt={heroProduct.name} fill priority sizes="(max-width: 900px) 100vw, 52vw" className={styles.heroImage} />
              </Link>
            ) : <div className={styles.heroImageWrap} />}
            <span className={styles.heroLabel}>Forever flowers ♡</span>
            {secondHeroProduct && productImage(secondHeroProduct) && (
              <Link href={`/product/${secondHeroProduct._id}`} className={styles.heroInset}>
                <Image src={productImage(secondHeroProduct)} alt={secondHeroProduct.name} fill sizes="220px" className={styles.heroInsetImage} />
              </Link>
            )}
          </div>
        </section>

        <section className={styles.trustStrip} aria-label="Store benefits">
          <span><Scissors size={15} /> Handmade by Nidhi</span>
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
                onClick={() => chooseCategory(category.name)}
              />
            ))}
            <CategoryTile
              title="Gifts under ₹500"
              eyebrow="Tiny treasures"
              image={productImage(under500[0]) || productImage(products[3])}
              className={styles.categoryAccentTile}
              onClick={() => chooseCategory('under-500')}
            />
          </div>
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
            <p>Choose the flower, colours, character or occasion. Share your idea with Nidhi and we’ll turn it into a crochet piece that feels unmistakably yours.</p>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={styles.primaryButton}>
              Start a custom order <MessageCircle size={16} />
            </a>
          </div>
          <div className={styles.customFacts}>
            <div><span>01</span><strong>Send your idea</strong><p>A reference, colour palette or simply the occasion.</p></div>
            <div><span>02</span><strong>We plan it together</strong><p>Nidhi confirms the design, timeline and price with you.</p></div>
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
            <p>Nidsscrochet is Nidhi’s small crochet studio in Mumbai. Every bouquet, plushie and keepsake is shaped by hand using soft yarn, patient stitches and the kind of attention mass-made gifts simply cannot have.</p>
            <div className={styles.storyList}>
              <span><Scissors size={17} /> 100% handcrafted</span>
              <span><Sparkles size={17} /> Custom colours available</span>
              <span><Heart size={17} /> Thoughtful gifting</span>
            </div>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={styles.textLink}><Instagram size={16} /> See what we’re making</a>
          </div>
        </section>

        {reviews.length > 0 && (
          <section className={`${styles.section} ${styles.reviewSection}`}>
            <div className={styles.centerHeading}>
              <p className={styles.sectionKicker}>Customer love</p>
              <h2>Made by hand. <em>Loved in real life.</em></h2>
            </div>
            <div className={styles.reviewGrid}>
              {reviews.map((review) => <ReviewCard key={review._id} review={review} />)}
            </div>
          </section>
        )}

        <section className={styles.section} id="all-pieces">
          <div className={styles.sectionHeadingRow}>
            <div>
              <p className={styles.sectionKicker}>The whole little world</p>
              <h2>{activeCategory === 'all' ? 'All pieces.' : activeCategory === 'under-500' ? 'Gifts under ₹500.' : `${cleanCategoryName(activeCategory)}.`}</h2>
            </div>
            {activeCategory !== 'all' && <button type="button" className={styles.textLink} onClick={() => setActiveCategory('all')}>View everything <ArrowRight size={15} /></button>}
          </div>
          {catalogueProducts.length > 0 ? (
            <div className={`${styles.productGrid} ${styles.catalogueGrid}`}>
              {catalogueProducts.map((product) => (
                <ProductCard key={product._id} product={product} onAdd={handleAdd} added={addedProductId === product._id} />
              ))}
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
            <details><summary>How do I order from Nidsscrochet?<ChevronRight size={18} /></summary><p>Add a piece to your bag and check out securely with Razorpay. UPI, cards, netbanking and supported wallets are available. For custom pieces, message us directly on WhatsApp or Instagram.</p></details>
            <details><summary>Do you deliver across India?<ChevronRight size={18} /></summary><p>Yes. We deliver pan-India. The checkout uses your existing shipping rules: ₹80 below ₹500, ₹50 for ₹500–₹799, and free shipping from ₹800. Products explicitly set to free shipping in admin remain free.</p></details>
            <details><summary>Can I request a custom design?<ChevronRight size={18} /></summary><p>Absolutely. Send your idea, reference image, colour preferences and occasion through WhatsApp or Instagram. Custom pieces usually need extra making time.</p></details>
            <details><summary>Are all pieces handmade?<ChevronRight size={18} /></summary><p>Yes. Nidsscrochet pieces are crocheted by Nidhi using yarn and handwork rather than mass-production machinery.</p></details>
            <details><summary>How long do custom orders take?<ChevronRight size={18} /></summary><p>Custom pieces usually need around 7–14 days to make, depending on complexity and current order volume. Bulk orders need more advance notice.</p></details>
          </div>
        </section>

        <section className={styles.instagramSection}>
          <div>
            <p className={styles.sectionKicker}>More from the studio</p>
            <h2>Follow the stitches.</h2>
          </div>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={styles.secondaryButton}><Instagram size={16} /> @Nidsscrochet</a>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerTop}>
          <div>
            <Link href="/" className={styles.footerBrand}>Nidsscrochet<span>·</span></Link>
            <p>Small-batch crochet pieces, handmade in Mumbai and sent with care.</p>
          </div>
          <div className={styles.footerLinks}>
            <a href="#shop">Shop</a>
            <a href="#custom">Custom orders</a>
            <a href="#story">Our story</a>
            <Link href="/orders">My orders</Link>
            <Link href="/privacy-policy">Privacy</Link>
          </div>
          <div className={styles.footerContact}>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><Instagram size={16} /> Instagram</a>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>
            <a href="mailto:business@nidsscrochet.in"><Mail size={16} /> Email us</a>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <span>© {new Date().getFullYear()} Nidsscrochet</span>
          <span>Made with care by Nidhi Tripathi · Mumbai, India</span>
        </div>
      </footer>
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
      Review.find({ comment: { $exists: true, $ne: '' }, rating: { $gte: 4 } }).sort({ createdAt: -1 }).limit(3).lean(),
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
        initialReviews: JSON.parse(JSON.stringify(reviewsRaw.map(serialize))),
      },
      revalidate: 300,
    };
  } catch (error) {
    console.error('getStaticProps error:', error);
    return {
      props: {
        initialProducts: [],
        initialCategories: [],
        initialBanner: { text: '', active: false },
        initialReviews: [],
      },
      revalidate: 60,
    };
  }
}
