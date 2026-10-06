// pages/reviews.js
// "Customer Love" — general reviews about the Nidsscrochet experience.
// Product reviews stay on each product page; this page only reads the separate
// Testimonial collection and only ever shows approved entries.

import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Heart, MapPin, PackageCheck, Scissors, Star } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import TestimonialCard from '@/components/TestimonialCard';
import TestimonialForm from '@/components/TestimonialForm';
import home from '../styles/HomePremium.module.css';
import styles from '../styles/Reviews.module.css';
import { SITE_URL } from '../lib/slug';
import { BRAND, clampMeta } from '../lib/seo';
import {
  displayText,
  summarizeRatings,
  TESTIMONIALS_PAGE_SIZE,
  toPublicTestimonial,
} from '../lib/testimonials';

import connectDB from '../lib/mongodb';
import Testimonial from '../models/Testimonial';
import { safeJsonLd } from '../lib/jsonLd';

const CANONICAL = `${SITE_URL}/reviews`;
const PAGE_TITLE = `${BRAND} Reviews | Customer Love for Handmade Crochet Gifts`;
const PAGE_DESCRIPTION = clampMeta(
  'Read what customers say about Nidsscrochet — handmade crochet bouquets, forever flowers and custom gifts made by Nidhi in Mumbai and delivered across India.'
);

const REVIEW_FAQS = [
  {
    q: 'Who can leave a review?',
    a: 'Anyone who has received a Nidsscrochet piece — for themselves or as a gift. You don’t need an account. Add your order number and checkout email if you’d like a Verified purchase badge.',
  },
  {
    q: 'Why isn’t my review showing yet?',
    a: 'Every review is read by Nidhi before it goes live, so it can take a little while to appear. Nothing is edited — reviews are either published as written or not at all.',
  },
  {
    q: 'What does “Verified purchase” mean?',
    a: 'It means the review was matched to a completed Nidsscrochet order. Your order number and email are only used for that check and are never shown publicly.',
  },
  {
    q: 'Something wasn’t right with my order.',
    a: 'We’d really like to know. Message us on WhatsApp or email business@nidsscrochet.in so we can make it right, and feel free to share your honest review here too.',
  },
];

function buildSchema(reviews) {
  const organization = { '@type': 'Organization', '@id': `${SITE_URL}#organization`, name: BRAND, url: `${SITE_URL}/` };
  // Individual reviews only. No AggregateRating: Google does not accept
  // self-published ratings for a business about itself, and this page never
  // shows a number it hasn't earned.
  const reviewNodes = reviews.slice(0, 20).map((review) => ({
    '@type': 'Review',
    itemReviewed: organization,
    author: { '@type': 'Person', name: displayText(review.name) },
    reviewBody: displayText(review.comment),
    reviewRating: { '@type': 'Rating', ratingValue: review.rating, bestRating: 5, worstRating: 1 },
    ...(review.createdAt ? { datePublished: review.createdAt.slice(0, 10) } : {}),
  }));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${CANONICAL}#webpage`,
        url: CANONICAL,
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@id': `${SITE_URL}#website` },
        about: { '@id': `${SITE_URL}#organization` },
        ...(reviewNodes.length ? { mainEntity: { '@type': 'ItemList', itemListElement: reviewNodes.map((item, index) => ({ '@type': 'ListItem', position: index + 1, item })) } } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Customer reviews', item: CANONICAL },
        ],
      },
    ],
  };
}

function RatingSummary({ stats }) {
  const rounded = Math.round(stats.average);
  return (
    <div className={styles.summary}>
      <div className={home.stars} role="img" aria-label={`Rated ${stats.average} out of 5`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} size={20} fill={index < rounded ? 'currentColor' : 'none'} aria-hidden="true" />
        ))}
      </div>
      <p className={styles.summaryScore}><strong>{stats.average.toFixed(1)}</strong> out of 5</p>
      <p className={styles.summaryCount}>from {stats.count} customer reviews</p>
    </div>
  );
}

export default function ReviewsPage({ initialReviews, initialHasMore, stats }) {
  const [reviews, setReviews] = useState(initialReviews || []);
  const [hasMore, setHasMore] = useState(Boolean(initialHasMore));
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadMore = async () => {
    setLoadingMore(true);
    setLoadError('');
    try {
      const next = page + 1;
      const response = await fetch(`/api/testimonials?page=${next}&limit=${TESTIMONIALS_PAGE_SIZE}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error();
      setReviews((current) => {
        const seen = new Set(current.map((review) => review._id));
        return [...current, ...data.testimonials.filter((review) => !seen.has(review._id))];
      });
      setHasMore(Boolean(data.hasMore));
      setPage(next);
    } catch {
      setLoadError('More reviews couldn’t load. Check your connection and try again.');
    } finally {
      setLoadingMore(false);
    }
  };

  const schema = buildSchema(reviews);
  // A real customer photo makes the best WhatsApp preview; otherwise the brand icon.
  const photoReview = reviews.find((review) => review.photoUrl);
  const ogImage = photoReview?.photoUrl || `${SITE_URL}/icon-512.png`;

  return (
    <>
      <Head>
        <title>{PAGE_TITLE}</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
        <link rel="canonical" href={CANONICAL} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="theme-color" content="#fffaf3" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={CANONICAL} />
        <meta property="og:title" content="Customer Love ♡ | Nidsscrochet reviews" />
        <meta property="og:description" content="Handmade with care, loved in real life. Read what Nidsscrochet customers say — and share your own experience." />
        <meta property="og:image" content={ogImage} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        <meta property="og:image:alt" content={photoReview ? 'Handmade crochet piece shared by a Nidsscrochet customer' : 'Nidsscrochet logo'} />
        <meta name="twitter:card" content={photoReview ? 'summary_large_image' : 'summary'} />
        <meta name="twitter:title" content="Customer Love ♡ | Nidsscrochet reviews" />
        <meta name="twitter:description" content="Read what Nidsscrochet customers say about their handmade crochet pieces." />
        <meta name="twitter:image" content={ogImage} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={home.page}>
        <section className={styles.hero}>
          <p className={home.eyebrow}><span /> Nidsscrochet reviews</p>
          <h1>Customer love <em>♡</em></h1>
          <p className={styles.heroLead}>
            Every piece is handmade with care.<br />Here’s what our customers have to say.
          </p>
          <p className={styles.heroSub}>
            Real words from people who’ve unwrapped a Nidsscrochet bouquet, plushie or custom gift — shared after their order arrived.
          </p>
          <div className={styles.heroActions}>
            <a href="#leave-a-review" className={home.primaryButton}>Leave a review ♡</a>
            {reviews.length > 0 && <a href="#all-reviews" className={home.secondaryButton}>Read reviews</a>}
          </div>
          {stats && <RatingSummary stats={stats} />}
        </section>

        <section className={home.trustStrip} aria-label="About these reviews">
          <span><Scissors size={15} aria-hidden="true" /> Handmade by Nidhi</span>
          <span><MapPin size={15} aria-hidden="true" /> Made in Mumbai</span>
          <span><PackageCheck size={15} aria-hidden="true" /> Pan-India delivery</span>
          <span><Heart size={15} aria-hidden="true" /> Written by real customers</span>
        </section>

        <section className={`${home.section} ${styles.gridSection}`} id="all-reviews" aria-labelledby="all-reviews-heading">
          <div className={home.centerHeading}>
            <p className={home.sectionKicker}>In their words</p>
            <h2 id="all-reviews-heading">Made by hand. <em>Loved in real life.</em></h2>
          </div>

          {reviews.length > 0 ? (
            <>
              <div className={styles.wall}>
                {reviews.map((review, index) => (
                  <TestimonialCard key={review._id} review={review} showDate priorityImage={index < 2} />
                ))}
              </div>
              {(hasMore || loadError) && (
                <div className={styles.loadMoreRow}>
                  {loadError && <p className={styles.formError} role="alert">{loadError}</p>}
                  {hasMore && (
                    <button type="button" className={home.secondaryButton} onClick={loadMore} disabled={loadingMore}>
                      {loadingMore ? 'Loading…' : 'Show more reviews'}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className={`${home.emptyState} ${styles.emptyWall}`}>
              <p>The first reviews are on their way.</p>
              <p>Got your order? You could be the very first to share how it felt.</p>
              <a href="#leave-a-review" className={home.textLink}>Leave a review <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
          )}
        </section>

        <section className={`${home.customSection} ${styles.writeSection}`} id="leave-a-review" aria-labelledby="leave-a-review-heading">
          <div className={home.customDecor} aria-hidden="true">♡</div>
          <div className={home.customCopy}>
            <p className={home.sectionKicker}>Got your Nidsscrochet order?</p>
            <h2 id="leave-a-review-heading">We’d love to hear <em>from you.</em></h2>
            <p>Tell us how you liked it. Your review helps another customer choose their perfect handmade piece — and it truly makes Nidhi’s day.</p>
            <ul className={styles.writeNotes}>
              <li>Takes about a minute</li>
              <li>No account needed</li>
              <li>A photo of your piece is always welcome</li>
            </ul>
          </div>
          <TestimonialForm />
        </section>

        <section className={home.faqSection} aria-labelledby="review-faq-heading">
          <div className={home.faqHeading}>
            <p className={home.sectionKicker}>About reviews</p>
            <h2 id="review-faq-heading">A few honest <em>answers.</em></h2>
            <p>Browse the pieces everyone’s talking about in our <Link href="/collections" className={styles.inlineLink}>collections</Link>.</p>
          </div>
          <div className={home.faqList}>
            {REVIEW_FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}<ChevronRight size={18} aria-hidden="true" /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();
    const filter = { approved: true };
    const [docs, total, agg] = await Promise.all([
      Testimonial.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(TESTIMONIALS_PAGE_SIZE)
        .select('name rating comment photo verifiedPurchase createdAt')
        .lean(),
      Testimonial.countDocuments(filter),
      Testimonial.aggregate([{ $match: filter }, { $group: { _id: null, average: { $avg: '$rating' } } }]),
    ]);

    return {
      props: {
        initialReviews: docs.map(toPublicTestimonial),
        initialHasMore: total > docs.length,
        stats: summarizeRatings(total, agg[0]?.average),
      },
      revalidate: 300,
    };
  } catch (error) {
    console.error('[reviews] getStaticProps error:', error?.message || error);
    return { props: { initialReviews: [], initialHasMore: false, stats: null }, revalidate: 60 };
  }
}
