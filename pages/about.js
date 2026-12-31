// pages/about.js
// Who Nidsscrochet is, in one place, for shoppers, Google and AI assistants.
// Only facts the owner has confirmed: no invented numbers, awards or motives,
// and never "everything is made in Mumbai" (artists work across India).

import Head from 'next/head';
import Link from 'next/link';
import Image from 'next/image';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import guideStyles from '../styles/Guide.module.css';
import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { SITE_URL, productPath } from '../lib/slug';
import { BRAND } from '../lib/seo';
import { BUSINESS_OWNER, BUSINESS_UDYAM, WHATSAPP_CUSTOM_ORDER_MESSAGE, WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';
import { SHIPPING_RATES_SENTENCE } from '../lib/policy';
import { shareImage } from '../lib/share';
import { safeJsonLd } from '../lib/jsonLd';

const INSTAGRAM_URL = 'https://www.instagram.com/nidsscrochet/';
const URL = `${SITE_URL}/about`;
const TITLE = `About ${BRAND} | Handmade Crochet Studio in Mumbai`;
const DESCRIPTION = `${BRAND} is a Mumbai crochet studio founded in 2024 by Nidhi Tripathi, with more than 30 artists across India. See who we are and how we work.`;
const PHOTOS = [
  'crochet-mixed-flower-bouquet-19-forever-flowers',
  'handmade-crochet-deer-plushie',
  'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu',
  'handmade-crochet-blue-and-white-mixed-flower-bouquet',
];

const FACTS = [
  ['Name', 'Nidsscrochet, written as one word'],
  ['Founded', '2024, in Mumbai, India'],
  ['Founder', 'Nidhi Tripathi, crochet artist'],
  ['Makers', 'More than 30 crochet artists, in Mumbai and across India'],
  ['What we make', 'Crochet bouquets, flowers, plushies, keychains, dolls and custom gifts'],
  ['Registered business', `Sole proprietorship of ${BUSINESS_OWNER}, ${BUSINESS_UDYAM}`],
  ['Making time', '7 to 14 working days for most pieces, because each is made to order'],
  ['Delivery', 'Across India. Orders from other countries are arranged on WhatsApp'],
];

const FAQS = [
  { q: 'What is Nidsscrochet?', a: 'Nidsscrochet is a handmade crochet studio in Mumbai, India. It makes crochet bouquets, flowers, plushies, keychains, dolls and custom gifts to order, and delivers across India.' },
  { q: 'Who founded Nidsscrochet?', a: 'Crochet artist Nidhi Tripathi founded Nidsscrochet in Mumbai in 2024. More than 30 crochet artists, in Mumbai and across India, now work with the studio.' },
  { q: 'Is Nidsscrochet really handmade?', a: 'Yes. Every piece is crocheted by hand after it is ordered, so small differences between two pieces are normal. Nothing is machine-made or bought in for resale.' },
  { q: 'How do I order and pay?', a: `Add a piece to your bag and check out securely with Razorpay: UPI, cards, netbanking and supported wallets. For a custom piece, message ${WHATSAPP_DISPLAY} on WhatsApp. We confirm the design, price and timeline before you order.` },
  { q: 'How do I contact Nidsscrochet?', a: `Message ${WHATSAPP_DISPLAY} on WhatsApp or write to business@nidsscrochet.in. You talk to the studio directly.` },
];

export default function AboutPage({ pieces = [] }) {
  const image = pieces[0]?.image;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': `${URL}#webpage`,
        url: URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'en-IN',
        isPartOf: { '@id': `${SITE_URL}#website` },
        mainEntity: { '@type': 'Organization', '@id': `${SITE_URL}#organization`, name: BRAND, url: `${SITE_URL}/` },
      },
      {
        '@type': 'Person',
        '@id': `${URL}#nidhi`,
        name: 'Nidhi Tripathi',
        jobTitle: 'Founder and Crochet Artist',
        url: URL,
        worksFor: { '@id': `${SITE_URL}#organization` },
        knowsAbout: ['Crochet', 'Amigurumi', 'Crochet flowers'],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'About', item: URL },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${URL}#faq`,
        mainEntity: FAQS.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
      },
    ],
  };
  const section = `${styles.copySection} ${guideStyles.section}`;

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={URL} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={URL} />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:image" content={image ? shareImage(image) : `${SITE_URL}/og-image.jpg`} />
        <meta property="og:site_name" content={BRAND} />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className={styles.breadcrumbCurrent}>About</span>
        </nav>

        <article className={guideStyles.about}>
          <header className={styles.header}>
            <p className={styles.kicker}>Our story</p>
            <h1>It began with one hook. Now it is many hands.</h1>
            <p className={styles.intro}>
              Nidsscrochet is a handmade crochet studio in Mumbai, India. Nidhi Tripathi started it in 2024 to make slow, handmade gifts.
              Today more than 30 crochet artists, in Mumbai and across India, work with us.
            </p>
          </header>

          {pieces.length > 0 && (
            <section className={section} aria-label="Pieces made by our artists">
              <div className={guideStyles.products}>
                {pieces.map((piece) => (
                  <Link key={piece.href} href={piece.href} className={styles.card}>
                    <div className={styles.imageFrame}>
                      <Image src={piece.image} alt={`${piece.name}, handmade by ${BRAND}`} fill sizes="(max-width: 560px) 50vw, 25vw" />
                    </div>
                    <h3 className={styles.cardName}>{piece.name}</h3>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className={section}>
            <h2>How we work</h2>
            <p>A piece begins with you, telling us about somebody. You talk to the studio directly on WhatsApp, and we agree the design, price and date before you pay.</p>
            <p>We make each piece only after it is ordered. That is why most pieces take 7 to 14 working days, and why the colours, size and small details can be yours.</p>
          </section>

          <section className={section}>
            <h2>What you can expect from us</h2>
            <ul className={guideStyles.list}>
              <li>Every piece is crocheted by hand. We do not resell machine-made or imported toys.</li>
              <li>{SHIPPING_RATES_SENTENCE}</li>
              <li>If a piece arrives damaged, we replace or refund it. <Link href="/shipping-and-returns">See how to report it</Link>.</li>
              <li>Pieces are made for you, so we cannot take them back for a change of mind.</li>
            </ul>
          </section>

          <section className={section}>
            <h2>Nidsscrochet at a glance</h2>
            <div className={guideStyles.tableWrap}>
              <table className={`${guideStyles.table} ${guideStyles.factTable}`}>
                <tbody>
                  {FACTS.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
                </tbody>
              </table>
            </div>
          </section>

          <section className={section} id="questions">
            <h2>Common questions</h2>
            <div className={styles.faqList}>
              {FAQS.map((item) => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}
            </div>
          </section>

          <section className={section}>
            <h2>Talk to the studio</h2>
            <p>Message us on WhatsApp, write to <a href="mailto:business@nidsscrochet.in">business@nidsscrochet.in</a>, or see new work on <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a>. You can also read <Link href="/reviews">what customers say</Link>.</p>
            <div className={styles.ctaRow}>
              <a href={whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE)} data-cta="about_whatsapp" target="_blank" rel="noopener noreferrer" className={styles.primaryButton}>
                Message the studio <MessageCircle size={16} />
              </a>
              <Link href="/commission" className={styles.secondaryButton}>Commission a piece</Link>
            </div>
          </section>
        </article>
      </main>

      <SiteFooter />
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();
    const docs = await Product.find({ slug: { $in: PHOTOS }, active: true }).select('_id slug name image images').lean();
    const pieces = PHOTOS.map((slug) => docs.find((doc) => doc.slug === slug && (doc.images?.[0] || doc.image)))
      .filter(Boolean)
      .map((doc) => ({ name: doc.name, image: doc.images?.[0] || doc.image, href: productPath(doc) }));
    return { props: { pieces }, revalidate: 3600 };
  } catch (error) {
    console.error('about page photos error:', error.message);
    return { props: { pieces: [] }, revalidate: 60 };
  }
}
