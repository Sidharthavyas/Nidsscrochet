// pages/bulk-orders.js
// Bulk & corporate orders landing page. Separate from the shop: nothing here
// changes product pages, the bag or checkout. Content: lib/bulkOrders.js
// (owner-confirmed facts only). Metadata: lib/seo.js BULK_ORDERS_SEO.
// Enquiries go by email (/api/bulk-enquiry) or WhatsApp — visitor's choice.

import { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowRight, Check, Mail, MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/BulkOrders.module.css';
import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { BRAND, BULK_ORDERS_SEO } from '../lib/seo';
import { SITE_URL, productPath } from '../lib/slug';
import { safeJsonLd } from '../lib/jsonLd';
import { BUSINESS_EMAIL, WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';
import { shareImage } from '../lib/share';
import {
  AUDIENCES,
  BULK_FAQS,
  BULK_PATH,
  BULK_PRODUCT_SLUGS,
  BULK_SEGMENTS,
  BULK_TERMS,
  CAPABILITIES,
  ENQUIRY_AUDIENCES,
  ENQUIRY_PRODUCTS,
  PROCESS,
  WHY_US,
  MIN_ORDER_FROM,
} from '../lib/bulkOrders';

const PAGE_URL = `${SITE_URL}${BULK_PATH}`;
const AUDIENCE_TO_OPTION = { corporate: 'Corporate gifting', toys: 'Toy / gaming company', business: 'Toy shop / gift store (resale)' };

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

function buildWhatsAppMessage(form) {
  const lines = ['Hi Nidsscrochet! I have a bulk / business enquiry.'];
  if (form.company) lines.push(`Company: ${form.company}`);
  if (form.audience) lines.push(`Type: ${form.audience}`);
  if (form.products.length) lines.push(`Interested in: ${form.products.join(', ')}`);
  if (form.quantity) lines.push(`Approx. quantity: ${form.quantity}`);
  if (form.deadline) lines.push(`Needed by: ${form.deadline}`);
  if (form.message) lines.push(form.message);
  if (form.name) lines.push(`— ${form.name}`);
  return lines.join('\n');
}

const EMPTY_FORM = { name: '', company: '', email: '', phone: '', audience: '', products: [], quantity: '', deadline: '', message: '', website: '' };

export default function BulkOrders({ products }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const formRef = useRef(null);
  const router = useRouter();

  // Bulk landing pages link here as /bulk-orders?type=<segment>#enquiry, so the
  // buyer type arrives already chosen.
  useEffect(() => {
    if (!router.isReady) return;
    const segment = BULK_SEGMENTS.find((s) => s.slug === router.query.type);
    if (segment) setForm((prev) => (prev.audience ? prev : { ...prev, audience: segment.option }));
  }, [router.isReady, router.query.type]);

  const photo = (slug) => products[slug] || null;
  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));
  const toggleProduct = (value) => setForm((prev) => ({
    ...prev,
    products: prev.products.includes(value) ? prev.products.filter((p) => p !== value) : [...prev.products, value],
  }));

  const startEnquiry = (audienceKey) => {
    if (audienceKey) setForm((prev) => ({ ...prev, audience: AUDIENCE_TO_OPTION[audienceKey] || prev.audience }));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (event) => {
    event.preventDefault();
    setStatus({ state: 'sending', message: '' });
    try {
      const response = await fetch('/api/bulk-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.message || 'Something went wrong.');
      setStatus({ state: 'sent', message: '' });
      setForm(EMPTY_FORM);
    } catch (error) {
      setStatus({ state: 'error', message: error.message || 'Something went wrong. Please try WhatsApp instead.' });
    }
  };

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: BULK_ORDERS_SEO.title,
        description: BULK_ORDERS_SEO.description,
        inLanguage: 'en-IN',
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}#website` },
        about: { '@id': `${PAGE_URL}#service` },
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
      },
      {
        '@type': 'Service',
        '@id': `${PAGE_URL}#service`,
        name: 'Custom and bulk crochet orders',
        serviceType: 'Custom crochet manufacturing and bulk gifting',
        description: 'Handmade crochet keychains, plushies and mascots, forever flowers, bouquets and custom designs made in bulk for businesses, in their colours and designs.',
        provider: { '@type': 'Organization', '@id': `${SITE_URL}#organization`, name: BRAND, url: `${SITE_URL}/` },
        areaServed: { '@type': 'Country', name: 'India' },
        audience: AUDIENCES.map((a) => ({ '@type': 'BusinessAudience', audienceType: a.title })),
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Bulk crochet products',
          itemListElement: CAPABILITIES.map((c) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Product', name: c.title, description: c.text },
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Bulk & corporate orders', item: PAGE_URL },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${PAGE_URL}#faq`,
        mainEntity: BULK_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };

  const heroPhotos = [photo('bunny-in-bloom-custom-crochet-bouquet'), photo('handmade-crochet-deer-plushie'), photo('handmade-crochet-sunflower-bouquet-keychain')];

  return (
    <>
      <Head>
        <title>{BULK_ORDERS_SEO.title}</title>
        <meta name="description" content={BULK_ORDERS_SEO.description} />
        <link rel="canonical" href={PAGE_URL} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={PAGE_URL} />
        <meta property="og:title" content={BULK_ORDERS_SEO.title} />
        <meta property="og:description" content={BULK_ORDERS_SEO.description} />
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
          <span aria-current="page">Bulk &amp; corporate orders</span>
        </nav>

        {/* ---------- Hero ---------- */}
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>{BULK_ORDERS_SEO.kicker}</p>
            <h1>{BULK_ORDERS_SEO.h1}</h1>
            <p className={styles.lead}>
              Nidsscrochet makes handmade crochet keychains, plushies and mascots, forever flowers and
              custom pieces for companies, toy and gift shops, brands and events. Every piece is crocheted by
              hand by our artists in Mumbai and across India, in your colours and to your design, with wholesale prices for
              shops that resell.
            </p>
            <div className={styles.ctaRow}>
              <button type="button" className={styles.primaryButton} onClick={() => startEnquiry()}>
                Send a bulk enquiry <ArrowRight size={16} />
              </button>
              <a
                className={styles.secondaryButton}
                href={whatsappUrl('Hi Nidsscrochet! I have a bulk / business enquiry.')}
                data-cta="bulk_orders_hero_button"
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} /> WhatsApp {WHATSAPP_DISPLAY}
              </a>
            </div>
            <p className={styles.smallNote}>From {MIN_ORDER_FROM} pieces · paid samples available · delivered across India</p>
          </div>
          <div className={styles.heroCollage} aria-hidden="true">
            {heroPhotos.map((product, index) => (
              <div key={product?.slug || index} className={styles.heroTile} data-index={index}>
                <ProductPhoto product={product} sizes="(max-width: 900px) 45vw, 22vw" priority={index === 0} />
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Audiences ---------- */}
        <section className={styles.section} aria-labelledby="who-heading">
          <p className={styles.kicker}>Who we make for</p>
          <h2 id="who-heading">Crochet for businesses of every kind</h2>
          <div className={styles.audienceGrid}>
            {AUDIENCES.map((audience) => (
              <article key={audience.key} className={styles.audienceCard}>
                <div className={styles.audiencePhotos}>
                  {audience.slugs.map((slug) => (
                    <div key={slug} className={styles.audiencePhoto}>
                      <ProductPhoto product={photo(slug)} sizes="(max-width: 700px) 30vw, 12vw" />
                    </div>
                  ))}
                </div>
                <h3>{audience.title}</h3>
                <p className={styles.who}>{audience.who}</p>
                <p>{audience.text}</p>
                <ul className={styles.checkList}>
                  {audience.examples.map((example) => (
                    <li key={example}><Check size={14} /> {example}</li>
                  ))}
                </ul>
                <button type="button" className={styles.textButton} onClick={() => startEnquiry(audience.key)}>
                  Enquire about {audience.title.toLowerCase()} <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- Buyer-specific pages ---------- */}
        <section className={styles.section} aria-labelledby="segments-heading">
          <p className={styles.kicker}>Find your fit</p>
          <h2 id="segments-heading">Bulk orders by type</h2>
          <div className={styles.segmentGrid}>
            {BULK_SEGMENTS.map((segment) => (
              <Link key={segment.slug} href={`${BULK_PATH}/${segment.slug}`} className={styles.segmentCard}>
                <strong>{segment.nav} →</strong>
                <span>{segment.description}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ---------- Terms ---------- */}
        <section className={styles.section} aria-labelledby="terms-heading">
          <p className={styles.kicker}>At a glance</p>
          <h2 id="terms-heading">Bulk order terms</h2>
          <table className={styles.terms}>
            <tbody>
              {BULK_TERMS.map(([label, value]) => (
                <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* ---------- What we make ---------- */}
        <section className={styles.section} aria-labelledby="make-heading">
          <p className={styles.kicker}>What we can make</p>
          <h2 id="make-heading">Handmade pieces, made to your brief</h2>
          <div className={styles.capabilityGrid}>
            {CAPABILITIES.map((capability) => {
              const product = photo(capability.slug);
              return (
                <article key={capability.title} className={styles.capabilityCard}>
                  <div className={styles.capabilityPhoto}>
                    <ProductPhoto product={product} sizes="(max-width: 700px) 50vw, 25vw" />
                  </div>
                  <h3>{capability.title}</h3>
                  <p>{capability.text}</p>
                  {product?.href && <Link href={product.href} className={styles.photoCredit}>Shown: {product.name}</Link>}
                </article>
              );
            })}
          </div>
        </section>

        {/* ---------- Why us + process ---------- */}
        <section className={`${styles.section} ${styles.twoCol}`}>
          <div>
            <p className={styles.kicker}>Why work with us</p>
            <h2>A maker, not a middleman</h2>
            <div className={styles.whyList}>
              {WHY_US.map((item) => (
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
          </div>
        </section>

        {/* ---------- Enquiry ---------- */}
        <section className={styles.enquiry} id="enquiry" ref={formRef} aria-labelledby="enquiry-heading">
          <div className={styles.enquiryIntro}>
            <p className={styles.kicker}>Bulk enquiry</p>
            <h2 id="enquiry-heading">Tell us what you need</h2>
            <p>
              Share the product, rough quantity, colours and date. We will reply with what can be made,
              the price and the timeline — before anything is made. Prefer to chat? Send the same details
              on WhatsApp.
            </p>
            <div className={styles.contactRows}>
              <a href={whatsappUrl('Hi Nidsscrochet! I have a bulk / business enquiry.')} data-cta="bulk_orders_contact_link" target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> {WHATSAPP_DISPLAY}
              </a>
              <a href={`mailto:${BUSINESS_EMAIL}?subject=${encodeURIComponent('Bulk enquiry')}`}>
                <Mail size={16} /> {BUSINESS_EMAIL}
              </a>
            </div>
          </div>

          {status.state === 'sent' ? (
            <div className={styles.formDone} role="status">
              <Check size={22} />
              <h3>Thank you — your enquiry is on its way.</h3>
              <p>We will reply by email. For anything urgent, message on WhatsApp at {WHATSAPP_DISPLAY}.</p>
              <button type="button" className={styles.textButton} onClick={() => setStatus({ state: 'idle', message: '' })}>
                Send another enquiry
              </button>
            </div>
          ) : (
            <form className={styles.form} onSubmit={submit} noValidate>
              <div className={styles.fieldRow}>
                <label>
                  Your name *
                  <input required value={form.name} onChange={set('name')} autoComplete="name" maxLength={100} />
                </label>
                <label>
                  Company / organisation
                  <input value={form.company} onChange={set('company')} autoComplete="organization" maxLength={120} />
                </label>
              </div>
              <div className={styles.fieldRow}>
                <label>
                  Email *
                  <input required type="email" value={form.email} onChange={set('email')} autoComplete="email" maxLength={254} />
                </label>
                <label>
                  Phone / WhatsApp
                  <input type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" maxLength={30} />
                </label>
              </div>
              <label>
                Type of business
                <select value={form.audience} onChange={set('audience')}>
                  <option value="">Choose one</option>
                  {ENQUIRY_AUDIENCES.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <fieldset className={styles.chips}>
                <legend>Interested in</legend>
                {ENQUIRY_PRODUCTS.map((option) => (
                  <label key={option} className={styles.chip} data-checked={form.products.includes(option)}>
                    <input type="checkbox" checked={form.products.includes(option)} onChange={() => toggleProduct(option)} />
                    {option}
                  </label>
                ))}
              </fieldset>
              <div className={styles.fieldRow}>
                <label>
                  Approximate quantity
                  <input value={form.quantity} onChange={set('quantity')} placeholder="e.g. 50 keychains" maxLength={60} />
                </label>
                <label>
                  Needed by
                  <input value={form.deadline} onChange={set('deadline')} placeholder="e.g. 15 December" maxLength={40} />
                </label>
              </div>
              <label>
                What do you need? *
                <textarea
                  required
                  rows={5}
                  value={form.message}
                  onChange={set('message')}
                  placeholder="Colours, design or reference, occasion, delivery city…"
                  maxLength={2000}
                />
              </label>
              {/* Honeypot: hidden from people, tempting to bots */}
              <label className={styles.honeypot} aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </label>

              {status.state === 'error' && <p className={styles.formError} role="alert">{status.message}</p>}

              <div className={styles.formActions}>
                <button type="submit" className={styles.primaryButton} disabled={status.state === 'sending'}>
                  <Mail size={16} /> {status.state === 'sending' ? 'Sending…' : 'Send by email'}
                </button>
                <a
                  className={styles.secondaryButton}
                  href={whatsappUrl(buildWhatsAppMessage(form))}
                  data-cta="bulk_orders_form_button"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={16} /> Send on WhatsApp instead
                </a>
              </div>
              <p className={styles.smallNote}>
                Your details are used only to reply to this enquiry. See our <Link href="/privacy-policy">Privacy Policy</Link>.
              </p>
            </form>
          )}
        </section>

        {/* ---------- FAQ ---------- */}
        <section className={styles.section} aria-labelledby="faq-heading">
          <p className={styles.kicker}>Questions</p>
          <h2 id="faq-heading">Bulk order FAQs</h2>
          <div className={styles.faqList}>
            {BULK_FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Individual shoppers: straight back to the shop */}
        <section className={styles.shopNote}>
          <p>Buying a gift for yourself or someone special?</p>
          <Link href="/collections" className={styles.textButton}>Shop the handmade collection <ArrowRight size={14} /></Link>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

export async function getStaticProps() {
  try {
    await connectDB();
    const docs = await Product.find({ slug: { $in: BULK_PRODUCT_SLUGS }, active: true })
      .select('_id slug name image images')
      .lean();
    const products = Object.fromEntries(docs.map((doc) => [doc.slug, {
      slug: doc.slug,
      name: doc.name,
      image: doc.images?.[0] || doc.image || null,
      href: productPath(doc),
    }]));
    return { props: { products }, revalidate: 3600 };
  } catch (error) {
    // Throw so ISR keeps the last good page instead of caching one without photos.
    console.error('bulk-orders getStaticProps error:', error);
    throw error;
  }
}
