// pages/product/[id].js
//ProductPage
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../../styles/Product.module.css';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/Toast';
import { useAuth, useUser, SignedIn, SignedOut, SignInButton } from '@clerk/nextjs';
import Navbar from '@/components/Navbar';
import {
  ShoppingCart,
  Plus,
  Minus,
  Truck,
  CreditCard,
  ArrowRight,
  Scissors,
  Star,
  Gift,
  MessageCircle,
} from 'lucide-react';

import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import Review from '../../models/Review';
import Testimonial from '../../models/Testimonial';
import TestimonialCard from '@/components/TestimonialCard';
import { toPublicTestimonial } from '../../lib/testimonials';
import { SITE_URL, isObjectId, slugify, productPath } from '../../lib/slug';
import { PHONE_HREF, WHATSAPP_DISPLAY, whatsappUrl } from '../../lib/contact';
import { leadTimeFor, SHIPPING_RATES_SENTENCE, tierShippingFor } from '../../lib/shipping';
import {
  CITY,
  crochetPhrase,
  getCollectionSeo,
  productImageAlt,
  productSeoTitle,
} from '../../lib/seo';
import { safeJsonLd } from '../../lib/jsonLd';
import { extraCollectionsFor } from '../../lib/collectionMembership';
import { giftPagesForProduct } from '../../lib/gifts';
import { trackViewItem } from '../../lib/analyticsClient';
import { INTERNATIONAL_ORDER_SENTENCE, merchantReturnPolicySchema } from '../../lib/policy';

const moneyNumber = (value) => Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, '')) || 0;
const formatMoney = (value) => `₹${moneyNumber(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const hasValidSale = (product) => {
  const regular = moneyNumber(product?.price);
  const sale = moneyNumber(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular;
};
const effectivePrice = (product) => (hasValidSale(product) ? product.salePrice : product?.price);

// ================================================
// FORCE-UNLOCK SCROLLING — bulletproof helper
// ================================================
let __isScrollLocked = false;
let __scrollYBeforeLock = 0;

function lockScroll() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (__isScrollLocked) return;

  __isScrollLocked = true;
  __scrollYBeforeLock = window.scrollY || window.pageYOffset || 0;

  document.body.classList.add('modal-open');
  document.body.style.position = 'fixed';
  document.body.style.top = `-${__scrollYBeforeLock}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
}

function unlockScroll() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  document.body.classList.remove('modal-open');
  document.body.classList.remove('no-scroll');

  // Always cleanup inline lock styles (prevents "stuck scroll" if anything leaked)
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  document.body.style.height = '';
  document.body.style.touchAction = '';
  document.body.style.overscrollBehavior = '';
  document.documentElement.style.overflow = '';
  document.documentElement.style.height = '';
  document.documentElement.style.touchAction = '';
  document.documentElement.style.position = '';

  if (!__isScrollLocked) return;
  __isScrollLocked = false;

  // Restore the previous scroll position without relying on overflow:hidden
  window.scrollTo(0, __scrollYBeforeLock);
}

// ================================================
// MOBILE DETECTION HOOK
// ================================================
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint}px)`);
    setIsMobile(mql.matches);
    const handler = (e) => setIsMobile(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [breakpoint]);
  return isMobile;
}

// ================================================
// IMAGE LIGHTBOX (performance-safe)
// ================================================
function ImageLightbox({ images, currentIndex, onClose, imageAlt }) {
  const [activeIndex, setActiveIndex] = useState(currentIndex || 0);

  const touchStartRef = useRef(0);
  const touchEndRef = useRef(0);

  // Lock scroll on open, unlock on close (position-fixed technique)
  useEffect(() => {
    lockScroll();
    return () => unlockScroll();
  }, []);

  const handleNext = useCallback(() => {
    if (images.length > 1) {
      setActiveIndex((p) => (p + 1) % images.length);
    }
  }, [images.length]);

  const handlePrev = useCallback(() => {
    if (images.length > 1) {
      setActiveIndex((p) => (p - 1 + images.length) % images.length);
    }
  }, [images.length]);

  // Keyboard navigation (keep light)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, handleNext, handlePrev]);

  // Swipe support (do NOT prevent default vertical scroll)
  const handleTouchStartLB = useCallback((e) => {
    touchStartRef.current = e.targetTouches?.[0]?.clientX || 0;
  }, []);

  const handleTouchEndLB = useCallback(
    (e) => {
      touchEndRef.current = e.changedTouches?.[0]?.clientX || 0;
      const d = touchStartRef.current - touchEndRef.current;
      if (Math.abs(d) > 45) {
        if (d > 0) { handleNext(); } else { handlePrev(); }
      }
      touchStartRef.current = 0;
      touchEndRef.current = 0;
    },
    [handleNext, handlePrev]
  );

  return (
    <motion.div
      className={styles.lightboxOverlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Product image gallery"
    >
      {/* Top bar */}
      <div
        className={styles.lightboxTopBar}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.lightboxCounter}>
          {activeIndex + 1} / {images.length}
        </div>
        <div className={styles.lightboxActions}>
          <button
            type="button"
            className={styles.lightboxCloseBtn}
            onClick={onClose}
            aria-label="Close lightbox"
            autoFocus
          >
            ✕
          </button>
        </div>
      </div>

      {/* Main image */}
      <div
        className={styles.lightboxContent}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStartLB}
        onTouchEnd={handleTouchEndLB}
      >
        {images.length > 1 && (
          <button
            type="button"
            className={`${styles.lightboxNavBtn} ${styles.lightboxNavPrev}`}
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous image"
          >
            ‹
          </button>
        )}

        <AnimatePresence initial={false}>
          <motion.div
            key={activeIndex}
            className={styles.lightboxImageWrapper}
            initial={{ opacity: 0, y: 6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.2 }}
          >
            <div className={styles.lightboxImageContainer}>
              <Image
                src={images[activeIndex]}
                alt={imageAlt ? imageAlt(activeIndex) : `Product image ${activeIndex + 1}`}
                fill
                className={styles.lightboxImage}
                priority={activeIndex === 0}
                style={{ objectFit: 'contain', objectPosition: 'center' }}
                draggable={false}
              />
            </div>
          </motion.div>
        </AnimatePresence>

        {images.length > 1 && (
          <button
            type="button"
            className={`${styles.lightboxNavBtn} ${styles.lightboxNavNext}`}
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next image"
          >
            ›
          </button>
        )}
      </div>
    </motion.div>
  );
}

// ================================================
// SHARE MODAL
// ================================================
function ShareModal({ product, productUrl, onClose }) {
  const [copied, setCopied] = useState(false);

  // Lock scroll on open, support Escape, and restore scrolling on close.
  useEffect(() => {
    lockScroll();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
    };
  }, [onClose]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(productUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = productUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareText = `Check out this beautiful ${product.name} from Nidsscrochet! ${formatMoney(effectivePrice(product))}`;
  const enc = encodeURIComponent;

  const shareLinks = {
    whatsapp: `https://wa.me/?text=${enc(shareText)}%20${enc(productUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(productUrl)}`,
    twitter: `https://twitter.com/intent/tweet?text=${enc(shareText)}&url=${enc(productUrl)}`,
    pinterest: `https://pinterest.com/pin/create/button/?url=${enc(productUrl)}&media=${enc(product.images?.[0] || product.image)}&description=${enc(product.description)}`,
  };

  return (
    <motion.div
      className={styles.shareModalOverlay}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className={styles.shareModalContent}
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-product-title"
      >
        <button type="button" className={styles.shareModalClose} onClick={onClose} aria-label="Close share dialog" autoFocus>
          ✕
        </button>
        <h3 id="share-product-title" className={styles.shareModalTitle}>Share this product</h3>
        <div className={styles.shareOptions}>
          <button
            type="button"
            className={styles.shareOption}
            onClick={handleCopyLink}
          >
            <span className={styles.shareIcon}>
              {copied ? '✓' : '🔗'}
            </span>
            <span>{copied ? 'Copied!' : 'Copy Link'}</span>
          </button>
          <a
            href={shareLinks.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.shareOption} ${styles.whatsapp}`}
          >
            <span className={styles.shareIcon}>💬</span>
            <span>WhatsApp</span>
          </a>
          <a
            href={shareLinks.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.shareOption} ${styles.facebook}`}
          >
            <span className={styles.shareIcon}>📘</span>
            <span>Facebook</span>
          </a>
          <a
            href={shareLinks.twitter}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.shareOption} ${styles.twitter}`}
          >
            <span className={styles.shareIcon}>🐦</span>
            <span>Twitter</span>
          </a>
          <a
            href={shareLinks.pinterest}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.shareOption} ${styles.pinterest}`}
          >
            <span className={styles.shareIcon}>📌</span>
            <span>Pinterest</span>
          </a>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ================================================
// PRODUCT PAGE
// ================================================
export default function ProductPage({
  product,
  error,
  reviews: initialReviews,
  reviewStats: initialStats,
  relatedProducts = [],
  storeReviews = [],
}) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { showToast } = useToast();
  const isMobile = useIsMobile();

  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showShareModal, setShowShareModal] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [addedToCart, setAddedToCart] = useState(false);
  const addedTimerRef = useRef(null); 

  // Reviews
  const [reviews, setReviews] = useState(initialReviews || []);
  const [reviewStats, setReviewStats] = useState(() => {
    const def = {
      averageRating: 0,
      reviewCount: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    };
    if (!initialStats) return def;
    return {
      averageRating: initialStats.averageRating || 0,
      reviewCount: initialStats.reviewCount || 0,
      distribution:
        initialStats.distribution &&
          typeof initialStats.distribution === 'object'
          ? { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0, ...initialStats.distribution }
          : def.distribution,
    };
  });

  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const reviewSectionRef = useRef(null);

  const productImages = useMemo(() => {
    if (!product) return [];
    return product.images && product.images.length > 0
      ? product.images
      : [product.image];
  }, [product]);
const handleAddToCart = useCallback(() => {
  if (!product || product.stock <= 0) return;
  // Guard: if already showing "Added" state, don't re-fire
  if (addedTimerRef.current) return;
  addToCart(
    {
      ...product,
      _id: product._id,
      name: product.name,
      price: product.price,
      salePrice: hasValidSale(product) ? product.salePrice : null,
      image: productImages[0],
      shipping_charges: product.shipping_charges,
      cod_available: product.cod_available,
    },
    quantity
  );
  setAddedToCart(true);
  addedTimerRef.current = setTimeout(() => {
    setAddedToCart(false);
    addedTimerRef.current = null;
  }, 4000);
  // Show global toast — stay on page, no redirect
  showToast({
    message: `${product.name} added to cart`,
    link: '/cart',
    linkText: 'View Cart →',
    duration: 3500,
  });
}, [addToCart, product, productImages, quantity, showToast]);

// Buy Now — skip cart, go straight to checkout
const handleBuyNow = useCallback(() => {
  if (!product || product.stock <= 0) return;
  addToCart(
    {
      ...product,
      _id: product._id,
      name: product.name,
      price: product.price,
      salePrice: hasValidSale(product) ? product.salePrice : null,
      image: productImages[0],
      shipping_charges: product.shipping_charges,
      cod_available: product.cod_available,
    },
    quantity
  );
  router.push('/checkout');
}, [addToCart, product, productImages, quantity, router]);


  // GA4 view_item with the catalogue ID (same item_id as add_to_cart/purchase).
  const viewedProductId = product?._id ? String(product._id) : '';
  useEffect(() => {
    if (!viewedProductId || !product) return;
    trackViewItem({
      productId: viewedProductId,
      productName: product.name,
      category: product.category,
      price: effectivePrice(product),
    });
    // Once per product page, not on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedProductId]);

  // Unlock scrolling on mount + route changes/unload
  useEffect(() => {
    unlockScroll();

    const handleRouteChange = () => {
      unlockScroll();
      setLightboxOpen(false);
      setShowShareModal(false);
    };

    router.events.on('routeChangeStart', handleRouteChange);
    router.events.on('routeChangeComplete', handleRouteChange);
    window.addEventListener('pagehide', unlockScroll);
    window.addEventListener('beforeunload', unlockScroll);

    return () => {
      unlockScroll();
      router.events.off('routeChangeStart', handleRouteChange);
      router.events.off('routeChangeComplete', handleRouteChange);
      window.removeEventListener('pagehide', unlockScroll);
      window.removeEventListener('beforeunload', unlockScroll);
    };
  }, [router]);

  // Review submit
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess(false);

    // Use Clerk user name if available, otherwise use manual input
    const submittedName = user?.firstName
      ? `${user.firstName}${user.lastName ? ' ' + user.lastName : ''}`.trim()
      : reviewName.trim();

    if (!submittedName) {
      setReviewError('Please enter your name');
      return;
    }
    if (reviewRating === 0) {
      setReviewError('Please select a star rating');
      return;
    }

    setReviewSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product._id,
          name: submittedName,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setReviewError(data.message || 'Failed to submit review');
        return;
      }

      const newReviews = [data.review, ...reviews];
      setReviews(newReviews);

      const totalRatings = newReviews.reduce((s, r) => s + r.rating, 0);
      const newDist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      newReviews.forEach((r) => {
        newDist[r.rating] = (newDist[r.rating] || 0) + 1;
      });
      setReviewStats({
        averageRating:
          Math.round((totalRatings / newReviews.length) * 10) / 10,
        reviewCount: newReviews.length,
        distribution: newDist,
      });

      setReviewName('');
      setReviewRating(0);
      setReviewComment('');
      setReviewSuccess(true);
      setTimeout(() => setReviewSuccess(false), 4000);
    } catch {
      setReviewError('Something went wrong. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  // Fallback / loading
  if (router.isFallback) {
    return (
      <div className={styles.mainContainer}>
        <div style={{ textAlign: 'center', padding: '5rem 2rem' }}>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className={styles.mainContainer}>
        <div style={{ textAlign: 'center', padding: '5rem 2rem' }}>
          <h1>Product Not Found</h1>
          <Link href="/" className={styles.retryButton}>
            Go Back Home
          </Link>
        </div>
      </div>
    );
  }

  const fullDescription = String(product.description || '').trim();
  const normalizedDescription = fullDescription.replace(/\s+/g, ' ').trim();
  const shortDescription = (() => {
    if (!normalizedDescription) return 'A handmade crochet piece by Nidsscrochet.';
    if (normalizedDescription.length <= 180) return normalizedDescription;

    const firstSentence = normalizedDescription.match(/^.*?[.!?](?=\s|$)/)?.[0]?.trim();
    if (firstSentence && firstSentence.length <= 180) return firstSentence;

    const preview = normalizedDescription.slice(0, 181);
    const lastSpace = preview.lastIndexOf(' ');
    return `${preview.slice(0, lastSpace > 110 ? lastSpace : 180).trim()}…`;
  })();
  const seoDescription = (() => {
    // The title already carries the name and price, so the snippet leads with
    // what the piece actually is. The blurb is trimmed to leave room for the
    // fixed tail (price, where it is made, delivery) so that part is never cut
    // at ~158 characters. "International orders on request" invites leads
    // without promising every country.
    const tail = `${formatMoney(effectivePrice(product))} · Premium handmade gift · Pan-India delivery from ${CITY}; international orders on request.`;
    const room = 158 - tail.length - 1;
    let blurb = shortDescription.replace(/…$/, '');
    if (blurb.length > room) {
      const cut = blurb.slice(0, room);
      const lastSpace = cut.lastIndexOf(' ');
      const trimmed = cut.slice(0, lastSpace > room / 2 ? lastSpace : room - 1).replace(/[,;:\s]+$/, '');
      // A cut that lands right after a full sentence needs no ellipsis ("tulip.…").
      blurb = /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}…`;
    } else if (!/[.!?…]$/.test(blurb)) {
      blurb = `${blurb}.`;
    }
    return `${blurb} ${tail}`;
  })();
  const canonicalPath = productPath(product);
  const productUrl = `${SITE_URL}${canonicalPath}`;
  const collectionSeo = getCollectionSeo(product.category);
  // "crochet plushies" / "custom crochet gifts" — never "crochet custom crochet gifts".
  const crochetPlural = crochetPhrase(collectionSeo.plural.toLowerCase());
  const crochetSingular = crochetPhrase(collectionSeo.singular);
  const crochetPluralTitle = (() => {
    const phrase = crochetPhrase(collectionSeo.plural);
    return phrase.charAt(0).toUpperCase() + phrase.slice(1);
  })();
  const categorySlug = slugify(product.category);
  const categoryUrl = `${SITE_URL}/collections/${categorySlug}`;
  // Other collections this piece belongs to (a plushie filed under "Custom"
  // still belongs on /collections/plushies) — see lib/collectionMembership.js.
  const alsoInCollections = extraCollectionsFor(product, categorySlug);
  // Gift pages this piece is listed on (lib/gifts.js), for the "Perfect gift
  // for" line: links product pages into the premium gift pages.
  const giftPages = giftPagesForProduct(product);
  // No priceValidUntil/validFrom: prices have no real expiry, and Google treats
  // invented offer dates as inaccurate data (C10, Dec 2026).

  // Product-specific Q&A. Written as literal questions people type into Google
  // and ask ChatGPT — this is what gets pulled into AI answers and "People also ask".
  const lead = leadTimeFor(product);
  const productFaqs = [
    {
      q: `Is the ${product.name} handmade?`,
      a: `Yes. Every ${product.name} is crocheted by hand by our artisans in Mumbai, India. No machines and no mass production are involved, so small variations between pieces are normal and part of the character.`,
    },
    {
      q: `How much does the ${product.name} cost?`,
      a: `The ${product.name} costs ${formatMoney(effectivePrice(product))}${hasValidSale(product) ? ` (reduced from ${formatMoney(product.price)})` : ''}. ${
        product.shipping_charges === 0
          ? 'Shipping is free on this piece.'
          : product.shipping_charges > 0
            ? `Shipping is ₹${product.shipping_charges}.`
            : SHIPPING_RATES_SENTENCE
      }`,
    },
    {
      q: `How long does delivery take within India?`,
      a: `Each piece is crocheted to order by hand and dispatched in ${lead.min}–${lead.max} working days, then typically arrives in 3–7 days depending on your city. Nidsscrochet ships pan-India from Mumbai. Need it by a date? Message us on WhatsApp before ordering.`,
    },
    {
      q: `Can I order the ${product.name} from outside India?`,
      a: INTERNATIONAL_ORDER_SENTENCE,
    },
    {
      q: `Can I get the ${product.name} in different colours?`,
      a: `Yes. Custom colours and variations are available. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the colours or reference you have in mind and we will confirm the design, price and timeline before you order.`,
    },
    {
      q: `How do I care for a ${crochetSingular}?`,
      a: product.careInstructions
        || 'Keep it away from direct water and harsh sunlight. Dust it gently with a soft dry brush or a lint roller. If it needs more, spot-clean with a barely damp cloth and let it air dry flat.',
    },
    ...(product.cod_available
      ? [{
          q: `Is Cash on Delivery available for the ${product.name}?`,
          a: `Yes, Cash on Delivery is available on this piece. You can also pay securely online with UPI, cards, netbanking or wallets through Razorpay.`,
        }]
      : []),
  ];
  const whatsappCustomUrl = whatsappUrl(`Hi Nidsscrochet! I'm interested in customizing ${product.name}. Can we discuss colours or a variation?`);
  const whatsappUrgentUrl = whatsappUrl(`Hi Nidsscrochet! I'd like the ${product.name}, but I need it by a specific date. Is that possible?`);

  const handleShare = async () => {
    const shareData = {
      title: `${product.name} | Nidsscrochet`,
      text: `Check out this beautiful ${product.name} from Nidsscrochet! ${formatMoney(effectivePrice(product))}`,
      url: productUrl,
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err.name !== 'AbortError') setShowShareModal(true);
      }
    } else {
      setShowShareModal(true);
    }
  };

  const nextImage = () =>
    setCurrentImageIndex((p) => (p + 1) % productImages.length);
  const prevImage = () =>
    setCurrentImageIndex(
      (p) => (p - 1 + productImages.length) % productImages.length
    );

  const handleImageClick = (index) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const getSalePercent = () => {
    const regular = moneyNumber(product.price);
    const sale = moneyNumber(product.salePrice);
    if (regular > 0 && sale > 0 && sale < regular) {
      return Math.round(((regular - sale) / regular) * 100);
    }
    return 0;
  };

  return (
    <>
      <Head>
        <title>{productSeoTitle(product, collectionSeo, formatMoney(effectivePrice(product)))}</title>

        <meta
          name="description"
          content={seoDescription}
        />
        <meta
          name="keywords"
          content={`${product.name}, ${crochetPlural}, handmade ${crochetSingular}, ${crochetPlural} ${CITY}, buy ${crochetSingular} online India, Nidsscrochet`}
        />
        <link rel="canonical" href={productUrl} />
        <meta
          name="robots"
          content="index, follow, max-image-preview:large"
        />
        <meta name="author" content="Nidsscrochet" />

        <meta property="og:type" content="product" />
        <meta property="og:url" content={productUrl} />
        <meta
          property="og:title"
          content={`${product.name} | Nidsscrochet`}
        />
        <meta
          property="og:description"
          content={`${shortDescription} ${formatMoney(effectivePrice(product))}.`}
        />
        <meta property="og:image" content={productImages[0]} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="1200" />
        <meta
          property="og:image:alt"
          content={productImageAlt(product, 0, collectionSeo.singular)}
        />
        <meta property="og:site_name" content="Nidsscrochet" />
        <meta property="og:locale" content="en_IN" />
        <meta
          property="product:price:amount"
          content={String(moneyNumber(effectivePrice(product)))}
        />
        <meta property="product:price:currency" content="INR" />
        <meta
          property="product:availability"
          content={product.stock > 0 ? 'in stock' : 'out of stock'}
        />
        <meta property="product:brand" content="Nidsscrochet" />
        <meta property="product:condition" content="new" />
        <meta property="product:category" content={product.category} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="twitter:title"
          content={`${product.name} — ${formatMoney(effectivePrice(product))} | Nidsscrochet`}
        />
        <meta
          name="twitter:description"
          content={shortDescription}
        />
        <meta name="twitter:image" content={productImages[0]} />
        <meta
          name="twitter:image:alt"
          content={productImageAlt(product, 0, collectionSeo.singular)}
        />

        {/* SAFETY: safeJsonLd escapes <, > and & so no value can close the script tag */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Product',
                  '@id': `${productUrl}#product`,
                  name: product.name,
                  description: product.description,
                  image: productImages,
                  // The database id: always 24 characters (Google's sku limit
                  // is 50; some slugs are longer) and never changes on rename.
                  sku: String(product._id),
                  productID: String(product._id),
                  brand: {
                    '@type': 'Brand',
                    name: 'Nidsscrochet',
                  },
                  manufacturer: {
                    '@type': 'Organization',
                    name: 'Nidsscrochet',
                    url: 'https://www.nidsscrochet.in',
                  },
                  category: crochetPluralTitle,
                  // Only a material actually recorded for this piece.
                  ...(product.material ? { material: product.material } : {}),
                  ...(product.dimensions ? { size: product.dimensions } : {}),
                  countryOfOrigin: 'IN',
                  isHandmadeOrHandcrafted: true,
                  offers: {
                    '@type': 'Offer',
                    url: productUrl,
                    priceCurrency: 'INR',
                    price:
                      String(moneyNumber(effectivePrice(product))),
                    availability:
                      product.stock > 0
                        ? 'https://schema.org/InStock'
                        : 'https://schema.org/OutOfStock',
                    itemCondition:
                      'https://schema.org/NewCondition',
                    seller: {
                      '@type': 'Organization',
                      name: 'Nidsscrochet',
                      url: SITE_URL,
                    },
                    // Google Merchant listings need these two or the rich result
                    // shows warnings and can be dropped entirely.
                    shippingDetails: {
                      '@type': 'OfferShippingDetails',
                      shippingRate: {
                        '@type': 'MonetaryAmount',
                        // null means "use the tier" (lib/shipping.js), not a fixed amount.
                        value:
                          product.shipping_charges ??
                          tierShippingFor(moneyNumber(effectivePrice(product))),
                        currency: 'INR',
                      },
                      shippingDestination: {
                        '@type': 'DefinedRegion',
                        addressCountry: 'IN',
                      },
                      deliveryTime: {
                        '@type': 'ShippingDeliveryTime',
                        handlingTime: {
                          '@type': 'QuantitativeValue',
                          minValue: leadTimeFor(product).min,
                          maxValue: leadTimeFor(product).max,
                          unitCode: 'DAY',
                        },
                        transitTime: {
                          '@type': 'QuantitativeValue',
                          minValue: 3,
                          maxValue: 7,
                          unitCode: 'DAY',
                        },
                      },
                    },
                    // Must match the visible policy page (lib/policy.js).
                    hasMerchantReturnPolicy: merchantReturnPolicySchema,
                  },
                  ...(reviewStats.reviewCount > 0
                    ? {
                      aggregateRating: {
                        '@type': 'AggregateRating',
                        ratingValue:
                          reviewStats.averageRating.toString(),
                        reviewCount:
                          reviewStats.reviewCount.toString(),
                        bestRating: '5',
                        worstRating: '1',
                      },
                      // Individual reviews let Google show quote snippets and give
                      // answer engines something concrete to cite.
                      review: reviews.slice(0, 10).map((r) => ({
                        '@type': 'Review',
                        reviewRating: {
                          '@type': 'Rating',
                          ratingValue: r.rating?.toString(),
                          bestRating: '5',
                          worstRating: '1',
                        },
                        author: { '@type': 'Person', name: r.name },
                        datePublished: r.createdAt
                          ? new Date(r.createdAt).toISOString().slice(0, 10)
                          : undefined,
                        reviewBody: r.comment || undefined,
                      })),
                    }
                    : {}),
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    {
                      '@type': 'ListItem',
                      position: 1,
                      name: 'Home',
                      item: 'https://www.nidsscrochet.in',
                    },
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: 'Collections',
                      item: `${SITE_URL}/collections`,
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: product.category,
                      item: categoryUrl,
                    },
                    {
                      '@type': 'ListItem',
                      position: 4,
                      name: product.name,
                      item: productUrl,
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  '@id': `${productUrl}#faq`,
                  mainEntity: productFaqs.map((item) => ({
                    '@type': 'Question',
                    name: item.q,
                    acceptedAnswer: {
                      '@type': 'Answer',
                      text: item.a,
                    },
                  })),
                },
              ],
            }),
          }}
        />
      </Head>

      <main className={styles.mainContainer}>
        {/* ============ NAVBAR ============ */}
        <Navbar />

        {/* ============ BREADCRUMBS ============ */}
        <div className={styles.productPageContainer}>
          <div className={styles.breadcrumbs}>
            <Link href="/" className={styles.breadcrumbLink}>
              Home
            </Link>
            <span className={styles.breadcrumbSeparator}>/</span>
            <Link href="/collections" className={styles.breadcrumbLink}>
              Collections
            </Link>
            <span className={styles.breadcrumbSeparator}>/</span>
            <Link
              href={`/collections/${categorySlug}`}
              className={styles.breadcrumbLink}
            >
              {product.category}
            </Link>
            <span className={styles.breadcrumbSeparator}>/</span>
            <span className={styles.breadcrumbCurrent}>
              {product.name}
            </span>
          </div>
        </div>

        {/* ============ PRODUCT GRID ============ */}
        <div className={styles.productPageContainer}>
          <div className={styles.productDetailGrid}>
            {/* —— Image Gallery —— */}
            <div className={styles.modalImageCarousel}>
              {/* Lightweight crossfade between images */}
              <AnimatePresence initial={false}>
                <motion.button
                  type="button"
                  key={currentImageIndex}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className={styles.modalImage}
                  onClick={() => handleImageClick(currentImageIndex)}
                  aria-label={`Open ${product.name} image ${currentImageIndex + 1} in gallery`}
                  style={{ cursor: 'pointer', touchAction: 'pan-y pinch-zoom' }}
                >
                  <Image
                    src={productImages[currentImageIndex]}
                    alt={productImageAlt(product, currentImageIndex, collectionSeo.singular)}
                    fill
                    className={styles.modalImg}
                    priority={currentImageIndex === 0}
                    sizes="(max-width: 768px) 100vw, 50vw"
                    style={{
                      objectFit: 'contain',
                      objectPosition: 'center',
                    }}
                  />
                </motion.button>
              </AnimatePresence>

              {productImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className={`${styles.carouselBtn} ${styles.carouselBtnPrev}`}
                    aria-label="Previous product image"
                    onClick={(e) => {
                      e.stopPropagation();
                      prevImage();
                    }}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className={`${styles.carouselBtn} ${styles.carouselBtnNext}`}
                    aria-label="Next product image"
                    onClick={(e) => {
                      e.stopPropagation();
                      nextImage();
                    }}
                  >
                    →
                  </button>
                  <div className={styles.carouselDots}>
                    {productImages.map((_, idx) => (
                      <button
                        type="button"
                        key={idx}
                        aria-label={`Show product image ${idx + 1}`}
                        aria-current={idx === currentImageIndex ? 'true' : undefined}
                        className={`${styles.carouselDot} ${idx === currentImageIndex
                          ? styles.carouselDotActive
                          : ''
                          }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentImageIndex(idx);
                        }}
                      />
                    ))}
                  </div>
                </>
              )}

              {productImages.length > 1 && (
                <div className={styles.thumbnailRow}>
                  {productImages.map((img, idx) => (
                    <button
                      type="button"
                      key={idx}
                      aria-label={`Show ${product.name} image ${idx + 1}`}
                      aria-current={idx === currentImageIndex ? 'true' : undefined}
                      className={`${styles.thumbnailButton} ${idx === currentImageIndex
                        ? styles.thumbnailActive
                        : ''
                        }`}
                      onClick={() => setCurrentImageIndex(idx)}
                    >
                      <Image
                        src={img}
                        alt={`${product.name} — handmade ${crochetSingular}, photo ${idx + 1}`}
                        width={70}
                        height={70}
                        sizes="70px"
                        style={{ objectFit: 'cover' }}
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.imageCounter}>
                {currentImageIndex + 1} / {productImages.length}
              </div>
            </div>

            {/* —— Product Details —— */}
            <div className={styles.modalDetails}>
              <span className={styles.modalCategory}>
                {product.category}
              </span>
              <h1>{product.name}</h1>
              {reviewStats.reviewCount > 0 ? (
                <button
                  type="button"
                  className={styles.ratingLink}
                  onClick={() => reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  <span className={styles.ratingStars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span key={star} className={star <= Math.round(reviewStats.averageRating) ? styles.starFilled : styles.starEmpty}>★</span>
                    ))}
                  </span>
                  {`${reviewStats.averageRating.toFixed(1)} · ${reviewStats.reviewCount} ${reviewStats.reviewCount === 1 ? 'review' : 'reviews'}`}
                </button>
              ) : (
                // No reviews for this exact piece yet: an empty grey star row reads
                // as "nobody has bought this". Point at the shop's real reviews instead.
                <Link
                  href="/reviews"
                  className={styles.ratingLink}
                  style={{ textDecoration: 'none' }}
                >
                  See what customers say about Nidsscrochet →
                </Link>
              )}
              <p className={styles.modalDescription}>
                {shortDescription}
              </p>
              {fullDescription && normalizedDescription !== shortDescription && (
                <details className={styles.descriptionDetails}>
                  <summary>More about this piece</summary>
                  <p>{fullDescription}</p>
                </details>
              )}

              {/* Price */}
              <div className={styles.modalPriceSection}>
                <div className={styles.priceWrapper}>
                  <span className={styles.priceLabel}>Price</span>
                  {hasValidSale(product) ? (
                    <div className={styles.priceSaleRow}>
                      <span className={styles.modalPrice}>{formatMoney(product.salePrice)}</span>
                      <span className={styles.oldPrice}>{formatMoney(product.price)}</span>
                      {getSalePercent() > 0 && <span className={styles.saleBadge}>{getSalePercent()}% off</span>}
                    </div>
                  ) : (
                    <span className={styles.modalPrice}>
                      {formatMoney(product.price)}
                    </span>
                  )}
                </div>
                <span className={styles.modalStock}>
                  {product.stock > 0 ? (
                    <>
                      <span className={styles.stockDot}>●</span>
                      {product.stock} in stock
                    </>
                  ) : (
                    <>
                      <span className={styles.stockDotOut}>●</span>
                      Out of stock
                    </>
                  )}
                </span>
              </div>

              {/* Features */}
              <div className={styles.productFeatures}>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}><Scissors size={16} /></span>
                  <span>Handcrafted</span>
                </div>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}><Star size={16} /></span>
                  <span>Premium Quality</span>
                </div>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}><Gift size={16} /></span>
                  <span>Gift Ready</span>
                </div>
              </div>

              {/* Shipping & COD */}
              <div className={styles.shippingInfoMain}>
                <div
                  className={`${styles.shippingBadgeMain} ${product.shipping_charges > 0
                    ? ''
                    : styles.freeShipping
                    }`}
                >
                  <Truck size={18} />
                  <span>
                    {product.shipping_charges === 0
                      ? 'Free shipping'
                      : product.shipping_charges > 0
                        ? `₹${product.shipping_charges} shipping`
                        : 'Shipping calculated in bag'}
                  </span>
                </div>
                {product.cod_available && (
                  <div className={styles.codBadgeMain}>
                    <CreditCard size={18} />
                    <span>Cash on Delivery Available</span>
                  </div>
                )}
              </div>

              {/* Cart */}
              <div className={styles.cartSection}>
                <div className={styles.quantityRow}>
                  <span className={styles.quantityLabel}>Quantity</span>
                  <div className={styles.quantityControls}>
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className={styles.quantityButton}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={15} />
                    </button>
                    <span className={styles.quantityValue}>{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.min(quantity + 1, product.stock))}
                      className={styles.quantityButton}
                      aria-label="Increase quantity"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`${styles.modalBtn} ${styles.modalBtnPrimary} ${addedToCart ? styles.addedButton : ''}`}
                  disabled={product.stock <= 0 || addedToCart}
                  aria-label={addedToCart ? 'Added to cart' : 'Add to cart'}
                >
                  <ShoppingCart size={18} />
                  {addedToCart ? 'Added to bag' : product.stock <= 0 ? 'Out of stock' : 'Add to bag'}
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  className={styles.buyNowBtn}
                  disabled={product.stock <= 0}
                  aria-label="Buy now — go directly to checkout"
                  id="buy-now-btn"
                >
                  Buy now <ArrowRight size={17} />
                </button>

                <a
                  href={whatsappCustomUrl}
                  data-cta="product_customise_button"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.customHelpLink}
                >
                  <MessageCircle size={16} />
                  <span><strong>Want custom colours or a variation?</strong> Ask us on WhatsApp</span>
                </a>

                {/* Every piece is handmade to order, so set expectations here and
                    route rush requests to a person rather than promising them. */}
                <a
                  href={whatsappUrgentUrl}
                  data-cta="product_urgent_button"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.customHelpLink}
                >
                  <MessageCircle size={16} />
                  <span><strong>Need it sooner or by a date?</strong> Each piece is handmade and takes {lead.text} to make. Message us before ordering and we&apos;ll tell you what&apos;s possible.</span>
                </a>

                {/* Next click for shoppers who want a different size or colour
                    (Dec 2026: most product visits ended on one page). */}
                <p className={styles.customHelpLink} style={{ display: 'block' }}>
                  Looking for more sizes or custom colours?{' '}
                  <Link href={`/collections/${categorySlug}`} data-cta="product_collection_link">
                    Explore all {collectionSeo.anchor} →
                  </Link>
                  {alsoInCollections.map((slug) => (
                    <span key={slug}>
                      {' · '}
                      <Link href={`/collections/${slug}`} data-cta="product_also_in_link">
                        {getCollectionSeo(slug).anchor} →
                      </Link>
                    </span>
                  ))}
                </p>
                {giftPages.length > 0 && (
                  <p className={styles.customHelpLink} style={{ display: 'block' }}>
                    Perfect gift for:{' '}
                    {giftPages.map((page, index) => (
                      <span key={page.slug}>
                        {index > 0 && ' · '}
                        <Link href={`/gifts/${page.slug}`} data-cta="product_gift_link">
                          {page.nav.replace(/^for your /i, '').replace(/^./, (c) => c.toUpperCase())}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
              </div>

              {/* Secondary product actions */}
              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={handleShare}
                  className={`${styles.modalBtn} ${styles.modalBtnShare}`}
                >
                  <span className={styles.btnIcon}>🔗</span>
                  Share this Product
                </button>

                <a
                  href={PHONE_HREF}
                  data-cta="product_call_button"
                  className={`${styles.modalBtn} ${styles.modalBtnSecondary}`}
                >
                  <span className={styles.btnIcon}>📞</span>
                  Call Us
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* ============ PRODUCT DETAILS TABLE (SEO / AEO) ============ */}
        <section className={styles.specSection} aria-labelledby="product-details-heading">
          <h2 id="product-details-heading" className={styles.specTitle}>
            {product.name} — details
          </h2>
          <table className={styles.specTable}>
            <tbody>
              <tr>
                <th scope="row">Product</th>
                <td>{product.name}</td>
              </tr>
              <tr>
                <th scope="row">Category</th>
                <td>
                  <Link href={`/collections/${categorySlug}`}>
                    {crochetPluralTitle} in {CITY}
                  </Link>
                  {alsoInCollections.map((slug) => (
                    <span key={slug}>
                      {' · '}
                      <Link href={`/collections/${slug}`}>{getCollectionSeo(slug).anchor}</Link>
                    </span>
                  ))}
                </td>
              </tr>
              <tr>
                <th scope="row">Price</th>
                <td>
                  {formatMoney(effectivePrice(product))}
                  {hasValidSale(product) && (
                    <span className={styles.specStrike}> (was {formatMoney(product.price)})</span>
                  )}
                </td>
              </tr>
              <tr>
                <th scope="row">Material</th>
                <td>{product.material || 'Cotton or acrylic yarn (message us for the exact yarn used in this piece)'}</td>
              </tr>
              {product.dimensions && (
                <tr>
                  <th scope="row">Approximate size</th>
                  <td>{product.dimensions}</td>
                </tr>
              )}
              <tr>
                <th scope="row">Made by</th>
                <td>Nidsscrochet artisans, by hand in Mumbai, India</td>
              </tr>
              <tr>
                <th scope="row">Dispatch time</th>
                <td>{lead.text} (made to order)</td>
              </tr>
              <tr>
                <th scope="row">Delivery</th>
                <td>Pan-India, typically 3–7 days after dispatch</td>
              </tr>
              <tr>
                <th scope="row">Payment</th>
                <td>
                  UPI, cards, netbanking and wallets via Razorpay
                  {product.cod_available ? ' · Cash on Delivery available' : ''}
                </td>
              </tr>
              <tr>
                <th scope="row">Availability</th>
                <td>{product.stock > 0 ? `In stock (${product.stock} available)` : 'Currently sold out — made to order on request'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* ============ PRODUCT FAQ (AEO) ============ */}
        <section className={styles.faqSectionProduct} aria-labelledby="product-faq-heading">
          <h2 id="product-faq-heading" className={styles.specTitle}>
            Questions about the {product.name}
          </h2>
          <div className={styles.faqListProduct}>
            {productFaqs.map((item) => (
              <details key={item.q} className={styles.faqItemProduct}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ============ RELATED PRODUCTS (internal linking) ============ */}
        {relatedProducts.length > 0 && (
          <section className={styles.relatedSection} aria-labelledby="related-heading">
            <h2 id="related-heading" className={styles.specTitle}>
              More handmade {crochetPlural}
            </h2>
            <div className={styles.relatedGrid}>
              {relatedProducts.map((item) => (
                <Link
                  key={item._id}
                  href={productPath(item)}
                  className={styles.relatedCard}
                >
                  <div className={styles.relatedImageWrap}>
                    <Image
                      src={item.images?.[0] || item.image}
                      alt={`${item.name} — handmade ${crochetSingular} by Nidsscrochet, ${CITY}`}
                      fill
                      sizes="(max-width: 768px) 45vw, 22vw"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                  <span className={styles.relatedName}>{item.name}</span>
                  <span className={styles.relatedPrice}>
                    {formatMoney(effectivePrice(item))}
                  </span>
                </Link>
              ))}
            </div>
            <p style={{ marginTop: '1.25rem', fontWeight: 600 }}>
              <Link href={`/collections/${categorySlug}`}>
                See all {collectionSeo.anchor} handmade in {CITY} →
              </Link>
            </p>
            {collectionSeo.related?.length > 0 && (
              <p style={{ marginTop: '0.5rem' }}>
                Also handmade:{' '}
                {collectionSeo.related.map((slug, index) => (
                  <span key={slug}>
                    {index > 0 && ' · '}
                    <Link href={`/collections/${slug}`}>{getCollectionSeo(slug).anchor}</Link>
                  </span>
                ))}
              </p>
            )}
          </section>
        )}

        {/* ============ REVIEWS SECTION ============ */}
        <div className={styles.reviewSection} ref={reviewSectionRef}>
          <h2 className={styles.reviewSectionTitle}>
            Customer Reviews
          </h2>

          {/* Review Summary */}
          <div className={styles.reviewSummary}>
            <div className={styles.reviewSummaryLeft}>
              <div className={styles.reviewBigRating}>
                {reviewStats.reviewCount > 0
                  ? reviewStats.averageRating.toFixed(1)
                  : '—'}
              </div>
              <div className={styles.reviewBigStars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    className={
                      star <=
                        Math.round(reviewStats.averageRating)
                        ? styles.starFilled
                        : styles.starEmpty
                    }
                  >
                    ★
                  </span>
                ))}
              </div>
              <div className={styles.reviewTotalCount}>
                {reviewStats.reviewCount}{' '}
                {reviewStats.reviewCount === 1
                  ? 'review'
                  : 'reviews'}
              </div>
            </div>

            {/* ★ FIX 7: star bars — animate only once when scrolled into view */}
            <div className={styles.reviewSummaryRight}>
              {[5, 4, 3, 2, 1].map((star) => {
                const dist = reviewStats.distribution || {
                  5: 0,
                  4: 0,
                  3: 0,
                  2: 0,
                  1: 0,
                };
                const count =
                  typeof dist[star] === 'number' ? dist[star] : 0;
                const pct =
                  reviewStats.reviewCount > 0
                    ? (count / reviewStats.reviewCount) * 100
                    : 0;
                return (
                  <div key={star} className={styles.starBarRow}>
                    <span className={styles.starBarLabel}>
                      {star}★
                    </span>
                    <div className={styles.starBarTrack}>
                      {isMobile ? (
                        <div
                          className={styles.starBarFill}
                          style={{ width: `${pct}%` }}
                        />
                      ) : (
                        <motion.div
                          className={styles.starBarFill}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${pct}%` }}
                          viewport={{ once: true, margin: '-50px' }}
                          transition={{
                            duration: 0.6,
                            delay: (5 - star) * 0.08,
                          }}
                        />
                      )}
                    </div>
                    <span className={styles.starBarCount}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Review Form — gated behind auth */}
          <div className={styles.reviewFormWrapper}>
            <h3 className={styles.reviewFormTitle}>Write a Review</h3>

            {/* Only show form to signed-in users */}
            <SignedOut>
              <div className={styles.signInPrompt}>
                <p>Sign in to share your experience with this product.</p>
                <SignInButton mode="modal">
                  <button type="button" className={styles.reviewSubmitBtn}>Sign in to review</button>
                </SignInButton>
              </div>
            </SignedOut>

            <SignedIn>
            <form
              onSubmit={handleReviewSubmit}
              className={styles.reviewForm}
            >
              {/* Name is auto-filled from Clerk profile — shown as read-only */}
              <div className={styles.reviewFormRow}>
                <label className={styles.reviewLabel}>
                  Your Name
                </label>
                <input
                  type="text"
                  className={`${styles.reviewInput} ${user?.firstName ? styles.profileInput : ''}`}
                  value={user?.firstName ? `${user.firstName}${user.lastName ? ' ' + user.lastName : ''}`.trim() : reviewName}
                  readOnly={!!(user?.firstName)}
                  onChange={(e) => !user?.firstName && setReviewName(e.target.value)}
                  placeholder="Enter your name"
                  maxLength={80}
                />
                {user?.firstName && <span className={styles.profileHint}>Auto-filled from your profile</span>}
              </div>

              <div className={styles.reviewFormRow}>
                <label className={styles.reviewLabel}>Rating</label>
                <div className={styles.starSelector}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      className={`${styles.starSelectBtn} ${star <= (reviewHover || reviewRating)
                        ? styles.starSelectActive
                        : ''
                        }`}
                      onClick={() => setReviewRating(star)}
                      onMouseEnter={() => setReviewHover(star)}
                      onMouseLeave={() => setReviewHover(0)}
                    >
                      ★
                    </button>
                  ))}
                  {reviewRating > 0 && (
                    <span className={styles.ratingText}>
                      {
                        [
                          '',
                          'Poor',
                          'Fair',
                          'Good',
                          'Very Good',
                          'Excellent',
                        ][reviewRating]
                      }
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.reviewFormRow}>
                <label className={styles.reviewLabel}>
                  Your Review{' '}
                  <span className={styles.optionalLabel}>
                    (optional)
                  </span>
                </label>
                <textarea
                  className={styles.reviewTextarea}
                  placeholder="Share your experience with this product..."
                  value={reviewComment}
                  onChange={(e) =>
                    setReviewComment(e.target.value)
                  }
                  maxLength={1000}
                  rows={4}
                />
                <div className={styles.charCount}>
                  {reviewComment.length}/1000
                </div>
              </div>

              {reviewError && (
                <div
                  className={styles.reviewAlert}
                  data-type="error"
                >
                  {reviewError}
                </div>
              )}
              {reviewSuccess && (
                <div
                  className={styles.reviewAlert}
                  data-type="success"
                >
                  ✓ Thank you for your review!
                </div>
              )}

              <button
                type="submit"
                className={styles.reviewSubmitBtn}
                disabled={reviewSubmitting}
              >
                {reviewSubmitting
                  ? 'Submitting...'
                  : 'Submit Review'}
              </button>
            </form>
            </SignedIn>
          </div>

          {/* ★ FIX 8: review cards — no animation on mobile for smooth scrolling */}
          {reviews.length > 0 ? (
            <div className={styles.reviewList}>
              {reviews.map((review, idx) => {
                const cardContent = (
                  <>
                    <div className={styles.reviewCardHeader}>
                      <div className={styles.reviewAvatar}>
                        {review.name?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <div className={styles.reviewMeta}>
                        <span className={styles.reviewAuthor}>
                          {review.name}
                        </span>
                        <span className={styles.reviewDate}>
                          {new Date(review.createdAt).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className={styles.reviewCardStars}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={
                              star <= review.rating
                                ? styles.starFilled
                                : styles.starEmpty
                            }
                          >
                            ★
                          </span>
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className={styles.reviewComment}>
                        {review.comment}
                      </p>
                    )}
                  </>
                );

                return isMobile ? (
                  <div
                    key={review._id || idx}
                    className={styles.reviewCard}
                  >
                    {cardContent}
                  </div>
                ) : (
                  <motion.div
                    key={review._id || idx}
                    className={styles.reviewCard}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-30px' }}
                    transition={{
                      duration: 0.3,
                      delay: Math.min(idx * 0.05, 0.3),
                    }}
                  >
                    {cardContent}
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className={styles.noReviews}>
              {storeReviews.length > 0 ? (
                <>
                  <p>
                    No reviews for this piece yet — here is what customers say
                    about Nidsscrochet:
                  </p>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '16px',
                      marginTop: '16px',
                      textAlign: 'left',
                    }}
                  >
                    {storeReviews.map((review) => (
                      <TestimonialCard key={review._id} review={review} />
                    ))}
                  </div>
                  <p style={{ marginTop: '14px' }}>
                    <Link href="/reviews">Read all customer reviews →</Link>
                  </p>
                </>
              ) : (
                <>
                  <span>✨</span>
                  <p>
                    No reviews yet. Be the first to review this
                    product!
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Modals — only mount when needed */}
        <AnimatePresence>
          {showShareModal && (
            <ShareModal
              product={product}
              productUrl={productUrl}
              onClose={() => setShowShareModal(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {lightboxOpen && (
            <ImageLightbox
              images={productImages}
              currentIndex={lightboxIndex}
              onClose={() => setLightboxOpen(false)}
              imageAlt={(index) => productImageAlt(product, index, collectionSeo.singular)}
            />
          )}
        </AnimatePresence>
      </main>
    </>
  );
}

// ================================================
// STATIC GENERATION — pre-render every product page as HTML
// ================================================
export async function getStaticPaths() {
  try {
    await connectDB();
    const products = await Product.find({ active: true })
      .select('_id slug')
      .lean();

    // Pre-render the pretty slug URLs only. Old ObjectId URLs still resolve at
    // request time via fallback: 'blocking' and are 301'd to the slug below.
    const paths = products
      .map((p) => p.slug || p._id.toString())
      .filter(Boolean)
      .map((id) => ({ params: { id } }));

    return { paths, fallback: 'blocking' };
  } catch (err) {
    console.error('getStaticPaths error:', err);
    return { paths: [], fallback: 'blocking' };
  }
}

export async function getStaticProps({ params }) {
  const { id } = params;

  try {
    await connectDB();

    // Look up by slug first; fall back to ObjectId for legacy links.
    let product = await Product.findOne({ slug: id, active: true }).lean();

    if (!product && isObjectId(id)) {
      product = await Product.findOne({ _id: id, active: true }).lean();

      // Legacy /product/<objectid> URL -> 301 to /product/<slug>.
      // Permanent redirects pass ranking signals to the new URL.
      if (product?.slug) {
        return {
          redirect: {
            destination: `/product/${product.slug}`,
            permanent: true,
          },
        };
      }
    }

    if (!product) {
      return { notFound: true, revalidate: 60 };
    }

    const [reviewsRaw, relatedRaw, storeReviewsRaw] = await Promise.all([
      // Public fields only: the reviewer's account ID must never reach page props.
      Review.find({ productId: product._id }).select('-clerkUserId').sort({ createdAt: -1 }).lean(),
      Product.find({
        active: true,
        category: product.category,
        _id: { $ne: product._id },
      })
        .select('_id slug name price salePrice image images')
        .sort({ featured: -1, createdAt: -1 })
        .limit(4)
        .lean(),
      // Shop-wide featured testimonials, used only when this piece has no
      // reviews of its own (avoids an empty "0 reviews" trust gap).
      Testimonial.find({ approved: true, featured: true })
        .sort({ featuredAt: -1, createdAt: -1 })
        .limit(3)
        .select('name rating comment photo verifiedPurchase createdAt')
        .lean(),
    ]);

    const reviewCount = reviewsRaw.length;
    let averageRating = 0;
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    if (reviewCount > 0) {
      let total = 0;
      reviewsRaw.forEach((r) => {
        total += r.rating;
        distribution[r.rating] = (distribution[r.rating] || 0) + 1;
      });
      averageRating = Math.round((total / reviewCount) * 10) / 10;
    }

    return {
      props: {
        product: JSON.parse(JSON.stringify(product)),
        reviews: JSON.parse(JSON.stringify(reviewsRaw)),
        relatedProducts: JSON.parse(JSON.stringify(relatedRaw)),
        storeReviews:
          reviewCount === 0
            ? JSON.parse(JSON.stringify(storeReviewsRaw.map(toPublicTestimonial).filter(Boolean)))
            : [],
        reviewStats: { averageRating, reviewCount, distribution },
        error: null,
      },
      revalidate: 120,
    };
  } catch (err) {
    // Re-throw instead of returning an error page: during ISR revalidation a
    // thrown error keeps serving the last good HTML, whereas returned props
    // would cache a 200 "Product Not Found" page (a soft 404 for Google).
    // An uncached URL gets a 500, which crawlers retry rather than drop.
    console.error('Error fetching product:', err);
    throw err;
  }
}
