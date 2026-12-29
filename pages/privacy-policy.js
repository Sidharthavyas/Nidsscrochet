import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import {
  BUSINESS_ADDRESS,
  BUSINESS_EMAIL,
  BUSINESS_OWNER,
  BUSINESS_TEAM,
  BUSINESS_UDYAM,
  PHONE_DISPLAY,
  PHONE_HREF,
  WHATSAPP_DISPLAY,
  whatsappUrl,
} from "../lib/contact";
import { openCookieSettings } from "../lib/consent";
import { INTERNATIONAL_CARD_LINK_LIVE } from "../lib/policy";

const LAST_UPDATED = "22 December 2026";
const EFFECTIVE_DATE = "11 December 2026";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "information-collected", label: "Information We Collect" },
  { id: "how-we-use", label: "How We Use It" },
  { id: "third-parties", label: "Who We Share With" },
  { id: "transfers", label: "Data Outside India" },
  { id: "cookies", label: "Cookies & Storage" },
  { id: "data-retention", label: "How Long We Keep Data" },
  { id: "security", label: "Data Security" },
  { id: "your-rights", label: "Your Rights" },
  { id: "outside-india", label: "Customers Outside India" },
  { id: "children", label: "Children's Privacy" },
  { id: "grievance", label: "Grievance Officer" },
  { id: "changes", label: "Policy Changes" },
  { id: "contact", label: "Contact Us" },
];

export default function PrivacyPolicy() {
  const [activeSection, setActiveSection] = useState("overview");

  const scrollTo = (id) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <Head>
        <title>Privacy Policy | Nidsscrochet</title>
        <meta
          name="description"
          content="How Nidsscrochet collects, uses and protects your personal data under India's DPDP Act 2023, the EU and UK GDPR and the privacy laws of our customers' countries, including cookies, international orders, your rights and our Grievance Officer."
        />
        <link rel="canonical" href="https://www.nidsscrochet.in/privacy-policy" />
        <meta property="og:image" content="https://www.nidsscrochet.in/og-image.jpg" />
        <meta name="robots" content="index, follow" />
      </Head>

      <style>{`
        /* Privacy Policy — restyled to the premium storefront design system.
           Tokens mirror styles/globals.css. Class names are unchanged so all
           content markup below is untouched. */
        .pp-root {
          --pp-ink: #3b1725;
          --pp-body: #5a3f49;
          --pp-muted: #806b73;
          --pp-rose: #b93561;
          --pp-rose-deep: #84203f;
          --pp-blush: #f8e3e8;
          --pp-cream: #fffaf3;
          --pp-paper: #fffdf9;
          --pp-butter: #f3bf43;
          --pp-line: rgba(59, 23, 37, 0.13);
          --pp-soft-line: rgba(59, 23, 37, 0.075);
          --pp-serif: Georgia, 'Times New Roman', serif;
          font-family: 'Poppins', ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background:
            radial-gradient(circle at 4% 4%, rgba(243, 191, 67, 0.09), transparent 26rem),
            radial-gradient(circle at 96% 18%, rgba(185, 53, 97, 0.06), transparent 27rem),
            var(--pp-cream);
          color: var(--pp-ink);
          min-height: 100vh;
        }

        /* ── NAV ── */
        .pp-nav {
          min-height: 68px;
          display: flex;
          align-items: center;
          gap: 12px;
          position: sticky;
          top: 0;
          z-index: 100;
          padding: 0 24px;
          border-bottom: 1px solid var(--pp-soft-line);
          background: rgba(255, 250, 243, 0.9);
          backdrop-filter: blur(18px);
        }
        .pp-nav-brand {
          font-family: var(--pp-serif);
          font-style: italic;
          font-weight: 500;
          font-size: 1.5rem;
          letter-spacing: -0.05em;
          color: var(--pp-ink);
          text-decoration: none;
        }
        .pp-nav-sep { color: var(--pp-line); font-size: 18px; }
        .pp-nav-page { font-size: 0.78rem; font-weight: 600; color: var(--pp-muted); }
        .pp-nav-back {
          margin-left: auto;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-height: 38px;
          padding: 0 14px;
          border: 1px solid var(--pp-line);
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.64);
          color: var(--pp-ink);
          font-size: 0.74rem;
          font-weight: 750;
          text-decoration: none;
          transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
        }
        .pp-nav-back:hover { transform: translateY(-1px); border-color: rgba(59,23,37,0.22); background: #fff; }

        /* ── HERO ── */
        .pp-hero {
          position: relative;
          overflow: hidden;
          padding: 78px 24px 56px;
          text-align: center;
          border-bottom: 1px solid var(--pp-soft-line);
          background:
            radial-gradient(circle at 78% 24%, rgba(243, 191, 67, 0.20), transparent 12rem),
            linear-gradient(150deg, #f7e6ea 0%, var(--pp-cream) 62%);
        }
        .pp-hero::before {
          content: '';
          position: absolute;
          top: -80px; right: -70px;
          width: 260px; height: 260px;
          border-radius: 50%;
          border: 1px solid rgba(132, 32, 63, 0.10);
        }
        .pp-hero::after {
          content: '';
          position: absolute;
          bottom: -90px; left: -50px;
          width: 210px; height: 210px;
          border-radius: 50%;
          border: 1px solid rgba(132, 32, 63, 0.08);
        }
        .pp-hero-badge {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 20px;
          color: var(--pp-rose-deep);
          font-size: 0.66rem;
          font-weight: 800;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          background: none;
          border: 0;
          padding: 0;
        }
        .pp-hero-badge::before {
          content: '';
          width: 19px; height: 1px;
          background: currentColor;
        }
        .pp-hero h1 {
          position: relative;
          font-family: var(--pp-serif);
          font-size: clamp(2.6rem, 6vw, 4.6rem);
          font-weight: 500;
          letter-spacing: -0.055em;
          line-height: 1.02;
          color: var(--pp-ink);
          margin-bottom: 18px;
        }
        .pp-hero h1 em { font-style: italic; color: var(--pp-rose); }
        .pp-hero-meta {
          position: relative;
          font-size: 0.78rem;
          color: var(--pp-muted);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 16px;
          flex-wrap: wrap;
          margin-top: 6px;
        }
        .pp-hero-meta span { display: flex; align-items: center; gap: 6px; }
        .pp-hero-meta .dot { width: 4px; height: 4px; border-radius: 50%; background: var(--pp-rose); display: inline-block; }

        /* ── LAYOUT ── */
        .pp-layout {
          max-width: 1100px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 244px 1fr;
          gap: 0;
          padding: 54px 24px;
        }
        @media (max-width: 768px) {
          .pp-layout { grid-template-columns: 1fr; padding: 34px 16px; }
          .pp-sidebar { display: none; }
        }

        /* ── SIDEBAR ── */
        .pp-sidebar { position: sticky; top: 88px; align-self: start; padding-right: 34px; }
        .pp-sidebar-title {
          font-size: 0.62rem;
          font-weight: 800;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--pp-rose-deep);
          margin-bottom: 14px;
        }
        .pp-sidebar nav { display: flex; flex-direction: column; gap: 2px; }
        .pp-sidebar-link {
          font-size: 0.8rem;
          color: var(--pp-muted);
          text-decoration: none;
          padding: 9px 13px;
          border-radius: 11px;
          border: 1px solid transparent;
          transition: all 0.18s ease;
          cursor: pointer;
          background: none;
          text-align: left;
          font-family: inherit;
          font-weight: 600;
          display: block;
          width: 100%;
        }
        .pp-sidebar-link:hover { color: var(--pp-ink); background: rgba(255,255,255,0.7); }
        .pp-sidebar-link.active {
          color: var(--pp-rose-deep);
          background: var(--pp-blush);
          border-color: rgba(132, 32, 63, 0.14);
          font-weight: 750;
        }

        /* ── CONTENT ── */
        .pp-content { min-width: 0; }
        .pp-section { margin-bottom: 58px; scroll-margin-top: 96px; }
        .pp-section-header { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
        .pp-section-icon {
          width: 44px; height: 44px;
          border-radius: 14px;
          background: var(--pp-blush);
          display: flex; align-items: center; justify-content: center;
          font-size: 20px;
          flex-shrink: 0;
        }
        .pp-section h2 {
          font-family: var(--pp-serif);
          font-size: clamp(1.5rem, 3vw, 1.9rem);
          font-weight: 500;
          letter-spacing: -0.03em;
          color: var(--pp-ink);
        }
        .pp-section p {
          font-size: 0.92rem;
          line-height: 1.85;
          color: var(--pp-body);
          margin-bottom: 14px;
        }
        .pp-section p:last-child { margin-bottom: 0; }
        .pp-section strong { color: var(--pp-ink); }
        .pp-section a { color: var(--pp-rose); text-decoration: underline; text-underline-offset: 3px; }

        /* ── CARDS ── */
        .pp-card {
          background: var(--pp-paper);
          border: 1px solid var(--pp-soft-line);
          border-radius: 18px;
          padding: 20px 22px;
          margin-bottom: 14px;
          box-shadow: 0 4px 14px rgba(59, 23, 37, 0.045);
        }
        .pp-card-title {
          font-size: 0.72rem;
          font-weight: 800;
          color: var(--pp-rose-deep);
          letter-spacing: 0.06em;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .pp-card p { margin-bottom: 0 !important; }
        .pp-info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
          margin-bottom: 14px;
        }

        /* ── CHIPS ── */
        .pp-chip-list { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
        .pp-chip {
          background: var(--pp-blush);
          border: 1px solid rgba(132, 32, 63, 0.16);
          color: var(--pp-rose-deep);
          font-size: 0.72rem;
          font-weight: 600;
          padding: 5px 13px;
          border-radius: 9999px;
        }

        /* ── TABLE ── */
        .pp-table-wrap { overflow-x: auto; border-radius: 16px; border: 1px solid var(--pp-soft-line); margin: 14px 0; }
        .pp-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
        .pp-table thead { background: #f7f0ea; }
        .pp-table th {
          padding: 13px 16px;
          text-align: left;
          font-size: 0.62rem;
          font-weight: 800;
          letter-spacing: 0.09em;
          text-transform: uppercase;
          color: var(--pp-rose-deep);
          white-space: nowrap;
        }
        .pp-table td { padding: 13px 16px; color: var(--pp-body); line-height: 1.6; border-top: 1px solid var(--pp-soft-line); }
        .pp-table tr:last-child td { border-bottom: none; }
        .pp-table tbody tr:hover { background: rgba(248, 227, 232, 0.35); }

        /* ── HIGHLIGHT / WARNING ── */
        .pp-highlight {
          background: var(--pp-blush);
          border: 1px solid rgba(132, 32, 63, 0.16);
          border-radius: 14px;
          padding: 18px 20px;
          margin: 16px 0;
        }
        .pp-highlight-title {
          font-size: 0.68rem;
          font-weight: 800;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--pp-rose-deep);
          margin-bottom: 8px;
        }
        .pp-highlight p { font-size: 0.86rem !important; color: var(--pp-body) !important; margin-bottom: 0 !important; }
        .pp-warning {
          background: #fff8ec;
          border: 1px solid #f3d488;
          border-radius: 14px;
          padding: 16px 20px;
          margin: 16px 0;
        }
        .pp-warning p { font-size: 0.86rem !important; color: #6b4a00 !important; margin-bottom: 0 !important; }

        /* ── RIGHTS LIST ── */
        .pp-rights-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 12px;
          margin: 16px 0;
        }
        .pp-right-card {
          background: var(--pp-paper);
          border: 1px solid var(--pp-soft-line);
          border-radius: 14px;
          padding: 16px 18px;
          box-shadow: 0 4px 14px rgba(59, 23, 37, 0.045);
        }
        .pp-right-icon { font-size: 22px; margin-bottom: 8px; display: block; }
        .pp-right-title { font-size: 0.82rem; font-weight: 800; color: var(--pp-ink); margin-bottom: 4px; }
        .pp-right-desc { font-size: 0.76rem; color: var(--pp-muted); line-height: 1.6; }

        /* ── GRIEVANCE OFFICER ── */
        .pp-grievance-card {
          background: var(--pp-paper);
          border: 1px solid rgba(132, 32, 63, 0.18);
          border-radius: 20px;
          padding: 28px;
          display: grid;
          grid-template-columns: auto 1fr;
          gap: 20px;
          align-items: start;
          box-shadow: 0 12px 34px rgba(59, 23, 37, 0.07);
        }
        .pp-grievance-avatar {
          width: 58px; height: 58px;
          border-radius: 50%;
          background: var(--pp-blush);
          display: flex; align-items: center; justify-content: center;
          font-family: var(--pp-serif);
          font-size: 22px;
          color: var(--pp-rose-deep);
          font-weight: 600;
          flex-shrink: 0;
        }
        .pp-grievance-name { font-size: 1.05rem; font-weight: 800; color: var(--pp-ink); margin-bottom: 2px; }
        .pp-grievance-role {
          font-size: 0.68rem;
          color: var(--pp-rose-deep);
          font-weight: 800;
          letter-spacing: 0.09em;
          text-transform: uppercase;
          margin-bottom: 14px;
        }
        .pp-grievance-details { display: flex; flex-direction: column; gap: 7px; }
        .pp-grievance-row { display: flex; align-items: center; gap: 10px; font-size: 0.84rem; color: var(--pp-body); }
        .pp-grievance-row a { color: var(--pp-rose); text-decoration: none; }
        .pp-grievance-row a:hover { text-decoration: underline; }

        /* ── DIVIDER ── */
        .pp-divider { height: 1px; background: linear-gradient(90deg, transparent, rgba(132,32,63,0.18), transparent); margin: 34px 0; }

        /* ── FOOTER ── */
        .pp-footer {
          background: var(--pp-ink);
          color: #cdbbc1;
          text-align: center;
          padding: 40px 24px;
          font-size: 0.8rem;
          line-height: 1.7;
        }
        .pp-footer a { color: #f4c0d1; text-decoration: none; }
        .pp-footer a:hover { text-decoration: underline; }
        .pp-footer-links { display: flex; justify-content: center; gap: 24px; flex-wrap: wrap; margin-bottom: 16px; }
      `}</style>

      <div className="pp-root">
        {/* NAV */}
        <div className="pp-nav">
          <Link href="/" className="pp-nav-brand">Nidsscrochet</Link>
          <span className="pp-nav-sep">/</span>
          <span className="pp-nav-page">Privacy Policy</span>
          <Link href="/" className="pp-nav-back">← Back to Shop</Link>
        </div>

        {/* HERO */}
        <div className="pp-hero">
          <div className="pp-hero-badge">Legal &amp; Privacy</div>
          <h1>Your Privacy <em>Matters</em> to Us</h1>
          <div className="pp-hero-meta">
            <span>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" style={{display:'inline'}}>
                <rect x="1" y="4" width="14" height="11" rx="2" stroke="#c44070" strokeWidth="1.5"/>
                <path d="M5 4V3a3 3 0 1 1 6 0v1" stroke="#c44070" strokeWidth="1.5"/>
              </svg>
              Effective: {EFFECTIVE_DATE}
            </span>
            <span className="dot" />
            <span>Last updated: {LAST_UPDATED}</span>
            <span className="dot" />
            <span>DPDP Act 2023 &amp; GDPR</span>
          </div>
        </div>

        {/* LAYOUT */}
        <div className="pp-layout">
          {/* SIDEBAR */}
          <div className="pp-sidebar">
            <div className="pp-sidebar-title">Contents</div>
            <nav>
              {sections.map((s) => (
                <button
                  key={s.id}
                  className={`pp-sidebar-link${activeSection === s.id ? " active" : ""}`}
                  onClick={() => scrollTo(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </nav>
          </div>

          {/* CONTENT */}
          <div className="pp-content">

            {/* 1. OVERVIEW */}
            <section className="pp-section" id="overview">
              <div className="pp-section-header">
                <div className="pp-section-icon">🌸</div>
                <h2>Overview</h2>
              </div>
              <p>
                Welcome to <strong>Nidsscrochet</strong> ("we", "our", or "us"), a handmade crochet studio run by <strong>{BUSINESS_TEAM}</strong>. The business is registered as a sole proprietorship of <strong>{BUSINESS_OWNER}</strong> (Udyam Registration {BUSINESS_UDYAM}), {BUSINESS_ADDRESS}. Our website is <a href="https://www.nidsscrochet.in" style={{color:'#c44070'}}>www.nidsscrochet.in</a>.
              </p>
              <p>
                This Privacy Policy explains what personal data we collect when you visit our website, order from us or contact us, why we use it, who we share it with and the rights you have. We are the <strong>Data Fiduciary</strong> under India&apos;s <strong>Digital Personal Data Protection Act, 2023</strong> (&quot;DPDP Act&quot;) and the <strong>controller</strong> under the EU and UK <strong>General Data Protection Regulation</strong> (&quot;GDPR&quot;) for visitors and customers in the EU and UK. This policy also follows the <strong>Information Technology Act, 2000</strong>, the <strong>SPDI Rules, 2011</strong> and the <strong>Consumer Protection (E-Commerce) Rules, 2020</strong>. Customers in other countries keep the rights their own privacy laws give them; see <a href="#outside-india" style={{color:'#c44070'}}>Customers Outside India</a>.
              </p>
              <div className="pp-highlight">
                <div className="pp-highlight-title">Plain Language Summary</div>
                <p>
                  We use your details to make, deliver and support your order. Analytics cookies are used only if you accept them. We never sell your data, we run no advertising, and you can ask us to see, correct or delete your data at any time.
                </p>
              </div>
            </section>

            <div className="pp-divider" />

            {/* 2. INFORMATION COLLECTED */}
            <section className="pp-section" id="information-collected">
              <div className="pp-section-header">
                <div className="pp-section-icon">📋</div>
                <h2>Information We Collect</h2>
              </div>
              <p>We collect the following personal data:</p>

              <div className="pp-card">
                <div className="pp-card-title">A. Account information (via Clerk)</div>
                <p>If you create an account or sign in with Google, we receive your <strong>name, email address and profile picture</strong> from Clerk, our sign-in provider. If you save your details at checkout, we also keep your <strong>name, email, phone and address</strong> in your profile so you don&apos;t have to type them again.</p>
              </div>

              <div className="pp-card">
                <div className="pp-card-title">B. Order and delivery details</div>
                <p>To place an order we collect your <strong>name, email address, phone number, delivery address and any order notes</strong>. Each order also records the items, prices, shipping charge, any coupon and the payment status.</p>
              </div>

              <div className="pp-card">
                <div className="pp-card-title">C. Payment information</div>
                <p>Online payments are processed by <strong>Razorpay</strong>. We never receive or store your card number, CVV, UPI ID or banking credentials. We keep only the Razorpay order ID, payment ID and payment status. Cash on Delivery orders involve no payment data.</p>
                <p><strong>Orders from outside India</strong> are paid by bank transfer through our international payment provider, <strong>Infinity</strong>{INTERNATIONAL_CARD_LINK_LIVE ? <>, or by card through a <strong>Cashfree</strong> payment link</> : null}. We receive the payer&apos;s name, the amount and the payment reference, never your bank login or full card number.</p>
              </div>

              <div className="pp-card">
                <div className="pp-card-title">D. Reviews and testimonials</div>
                <p>For a product review we store your name, rating, review text and account ID. For a shop testimonial we store the name you enter, your rating, review, optional photo and, if you verify a purchase, the matched order number. The email you type to verify an order is used only for that check and is not stored. A one-way hash of your IP address is stored to stop spam. Your name, review and photo are shown publicly.</p>
              </div>

              <div className="pp-card">
                <div className="pp-card-title">E. Website usage (only with your consent for cookies)</div>
                <p><strong>If you accept analytics cookies</strong>, <strong>Google Analytics</strong> and our own visit counter record which pages and products you view, approximate location (country, state and city, worked out by our host from your network connection; your IP address itself is not stored), device type, how you first found us and how you arrived this time (for example from Google or ChatGPT), and actions such as adding to cart, starting checkout, purchases and taps on WhatsApp links. Our counter uses a random analytics ID, not your name. We also keep a record of when you accepted or withdrew, and which version of this notice you saw.</p>
                <p><strong>If you reject analytics cookies, or never choose</strong>, nothing is stored on your device for analytics and no ID is created. We only add 1 to an anonymous daily count for the page, contact button or shopping step (adding to bag, starting checkout) and your country, which cannot be linked to you or to your other visits. Withdrawing consent later deletes the analytics records stored under your ID. Shopping and messaging us work the same whatever you choose.</p>
                <p><strong>Browser privacy signals:</strong> if your browser sends <strong>Global Privacy Control</strong> or <strong>Do Not Track</strong> and you have not made a choice, we treat it as &quot;Reject analytics&quot;: no analytics cookies are set and the banner is not shown. If you turn on Global Privacy Control after accepting analytics, the newer signal wins and analytics stops. You can still change this in Cookie settings.</p>
              </div>

              <div className="pp-card">
                <div className="pp-card-title">F. WhatsApp, Instagram and email messages</div>
                <p>If you contact us on <strong>WhatsApp ({WHATSAPP_DISPLAY})</strong>, <strong>Instagram (@Nidsscrochet)</strong> or email, we use your messages and contact details to reply, quote and arrange your order, including international orders. WhatsApp and Instagram are run by Meta under their own privacy policies.</p>
                <p><strong>International orders</strong> are arranged only on WhatsApp, Instagram or email, never through website checkout. To ship abroad we give the courier your name, delivery address and phone number, together with an invoice describing the items and their value, which the courier passes to the customs authority of your country as customs law requires.</p>
              </div>
            </section>

            <div className="pp-divider" />

            {/* 3. HOW WE USE */}
            <section className="pp-section" id="how-we-use">
              <div className="pp-section-header">
                <div className="pp-section-icon">🎯</div>
                <h2>How We Use Your Information</h2>
              </div>

              <div className="pp-table-wrap" role="region" aria-label="Table" tabIndex={0}>
                <table className="pp-table">
                  <thead>
                    <tr>
                      <th>Purpose</th>
                      <th>Data used</th>
                      <th>Basis under the DPDP Act</th>
                      <th>Basis under GDPR</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Make, deliver and support your order; send order emails</td>
                      <td>Name, contact details, address, order details</td>
                      <td>Your consent and the purpose you gave the data for</td>
                      <td>Contract</td>
                    </tr>
                    <tr>
                      <td>Take and verify payments; refunds</td>
                      <td>Razorpay order and payment IDs</td>
                      <td>Purpose you gave the data for; legal obligation</td>
                      <td>Contract; legal obligation</td>
                    </tr>
                    <tr>
                      <td>Keep tax and accounting records</td>
                      <td>Order and payment records</td>
                      <td>Compliance with law</td>
                      <td>Legal obligation</td>
                    </tr>
                    <tr>
                      <td>Your account and order history</td>
                      <td>Account ID, profile, orders</td>
                      <td>Consent</td>
                      <td>Contract</td>
                    </tr>
                    <tr>
                      <td>Publish reviews and testimonials</td>
                      <td>Name, review, rating, photo</td>
                      <td>Consent (you choose to submit)</td>
                      <td>Consent</td>
                    </tr>
                    <tr>
                      <td>Website analytics with cookies</td>
                      <td>Pseudonymous IDs, pages, actions</td>
                      <td>Consent (cookie banner)</td>
                      <td>Consent</td>
                    </tr>
                    <tr>
                      <td>Cookieless visit counts; security, fraud and spam prevention</td>
                      <td>Page, country, device; hashed IP for spam checks</td>
                      <td>Not personal data / purpose you gave the data for</td>
                      <td>Legitimate interests (running a safe shop)</td>
                    </tr>
                    <tr>
                      <td>International orders: payment, shipping and customs clearance</td>
                      <td>Name, address, phone, parcel contents and value, payment reference</td>
                      <td>Purpose you gave the data for; compliance with law (customs, export and foreign-exchange rules)</td>
                      <td>Contract; legal obligation</td>
                    </tr>
                    <tr>
                      <td>Reply to enquiries and custom or international orders</td>
                      <td>Contact details, messages</td>
                      <td>Consent (you contact us)</td>
                      <td>Steps before a contract; legitimate interests</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="pp-warning">
                <p>
                  <strong>No marketing without your permission.</strong> We do not send promotional emails, SMS or WhatsApp messages unless you have explicitly opted in, and we never sell or rent your data.
                </p>
              </div>
            </section>

            <div className="pp-divider" />

            {/* 4. THIRD PARTIES */}
            <section className="pp-section" id="third-parties">
              <div className="pp-section-header">
                <div className="pp-section-icon">🔗</div>
                <h2>Who We Share Data With</h2>
              </div>
              <p>
                We share personal data only with the service providers below, only for the purpose described, and only as much as each needs. They act on our behalf as data processors.
              </p>

              <div className="pp-info-grid">
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Clerk — Sign-in (USA)</div>
                  <p>Accounts and Google sign-in: name, email, profile picture. <a href="https://clerk.com/legal/privacy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Clerk Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Razorpay — Payments (India)</div>
                  <p>Processes online payments; PCI-DSS compliant. We never receive your card data. <a href="https://razorpay.com/privacy/" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Razorpay Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Resend — Order emails (USA)</div>
                  <p>Sends order confirmation emails using your email address and order details. <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Resend Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Render — Hosting (servers in Singapore; US company)</div>
                  <p>Runs the website and keeps short-lived request logs for security and debugging. <a href="https://render.com/privacy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Render Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Cloudflare — Network &amp; security (global)</div>
                  <p>Delivers the website quickly and blocks attacks; it sees your IP address and the pages requested. <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Cloudflare Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Infinity — International payments (India)</div>
                  <p>Receives bank transfers from customers outside India and pays them out to our Indian bank account. It receives the payer&apos;s name, amount and payment reference.</p>
                </div>
                {INTERNATIONAL_CARD_LINK_LIVE && (
                  <div className="pp-card" style={{marginBottom:0}}>
                    <div className="pp-card-title">Cashfree — International card links (India)</div>
                    <p>Processes card payments from customers outside India through a payment link; we never receive your card data. <a href="https://www.cashfree.com/privacypolicy/" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Cashfree Privacy Policy →</a></p>
                  </div>
                )}
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">MongoDB Atlas — Database (servers in Mumbai, India; US company)</div>
                  <p>Stores orders, profiles, reviews, analytics and catalogue data on encrypted cloud servers in AWS Mumbai (ap-south-1). <a href="https://www.mongodb.com/legal/privacy/privacy-policy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>MongoDB Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Google Analytics — only with consent (USA)</div>
                  <p>Website analytics, loaded only after you accept analytics cookies. Advertising features are switched off. <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Google Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Cloudinary — Images</div>
                  <p>Stores product images and any photo you add to a testimonial. <a href="https://cloudinary.com/privacy" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Cloudinary Privacy Policy →</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Couriers, customs and Meta</div>
                  <p>Couriers and shipping platforms, in India and abroad, receive your name, phone and address to deliver your order; for international parcels the invoice also goes to the customs authority of your country. WhatsApp and Instagram messages are handled by Meta. <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Meta Privacy Policy →</a></p>
                </div>
              </div>

              <p style={{marginTop:'16px'}}>
                We may also disclose data where Indian law or a lawful order requires it.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 5. INTERNATIONAL TRANSFERS */}
            <section className="pp-section" id="transfers">
              <div className="pp-section-header">
                <div className="pp-section-icon">🌍</div>
                <h2>Data Stored Outside India</h2>
              </div>
              <p>
                Some of our providers store or process data outside India, mainly in <strong>Singapore</strong> (Render&apos;s servers) and the <strong>United States</strong> (Clerk, Resend and Google), and through Cloudflare&apos;s global network. Our main database (MongoDB Atlas) is stored in <strong>Mumbai, India</strong>; MongoDB, a US company, may access it from abroad only to operate and support the service. The DPDP Act allows these transfers except to countries the Government of India restricts; we will stop any transfer that becomes restricted.
              </p>
              <p>
                If you are in the EU or UK, your data is processed in India, where we are based, and in the United States. Where our providers offer the European Commission&apos;s Standard Contractual Clauses or the EU–US / UK–US Data Privacy Framework, we rely on those; otherwise the transfer is necessary to carry out the order you asked us for.
              </p>
              <p>
                If you order from outside India, your delivery details necessarily travel with your parcel to the courier and customs authority of your country; that transfer is necessary to deliver what you ordered.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 6. COOKIES */}
            <section className="pp-section" id="cookies">
              <div className="pp-section-header">
                <div className="pp-section-icon">🍪</div>
                <h2>Cookies &amp; Local Storage</h2>
              </div>

              <p>
                Strictly necessary storage keeps your login, cart and checkout working and is always on. <strong>Analytics cookies are used only if you click &quot;Accept analytics&quot;</strong> in the cookie banner. You can change your choice at any time:
              </p>
              <p>
                <button type="button" onClick={openCookieSettings} className="pp-sidebar-link" style={{display:'inline-block', width:'auto', border:'1px solid #c44070', borderRadius:'999px', padding:'6px 14px', color:'#c44070'}}>
                  Open cookie settings
                </button>
              </p>

              <div className="pp-table-wrap" role="region" aria-label="Table" tabIndex={0}>
                <table className="pp-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Purpose</th>
                      <th>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Clerk session cookies</strong></td>
                      <td>Necessary</td>
                      <td>Keep you signed in securely</td>
                      <td>Session / as set by Clerk</td>
                    </tr>
                    <tr>
                      <td><strong>guestCart</strong>, <strong>appliedCoupon</strong>, <strong>checkoutIntent</strong> (local storage)</td>
                      <td>Necessary</td>
                      <td>Remember your bag, coupon and checkout step</td>
                      <td>Until cleared or checkout completes</td>
                    </tr>
                    <tr>
                      <td><strong>orderAccess</strong> (session storage)</td>
                      <td>Necessary</td>
                      <td>Let a guest see their own order confirmation</td>
                      <td>Until the tab is closed</td>
                    </tr>
                    <tr>
                      <td><strong>nidss_consent</strong> (local storage)</td>
                      <td>Necessary</td>
                      <td>Remember your cookie choice (a &quot;yes&quot; is asked again after 180 days)</td>
                      <td>Until cleared or the policy changes</td>
                    </tr>
                    <tr>
                      <td><strong>nidss_erase_pending</strong> (local storage), <strong>nidss_erase</strong> (cookie)</td>
                      <td>Necessary</td>
                      <td>Only if deleting your analytics data after you withdrew consent did not finish: lets us retry the deletion. Used for nothing else</td>
                      <td>Until the deletion completes (cookie: at most 30 days)</td>
                    </tr>
                    <tr>
                      <td><strong>nidss:ck</strong>, <strong>nidss:oc:*</strong>, <strong>nidss:ga-purchase:*</strong> (session storage)</td>
                      <td>Analytics — only with consent</td>
                      <td>Avoid counting the same checkout or order twice</td>
                      <td>Until the tab is closed</td>
                    </tr>
                    <tr>
                      <td><strong>_ga</strong>, <strong>_ga_*</strong></td>
                      <td>Analytics — only with consent</td>
                      <td>Google Analytics visitor and session measurement</td>
                      <td>Up to 2 years</td>
                    </tr>
                    <tr>
                      <td><strong>nidss_av</strong></td>
                      <td>Analytics — only with consent</td>
                      <td>Our own visit counter: a random analytics ID and how you first found us</td>
                      <td>180 days</td>
                    </tr>
                    <tr>
                      <td><strong>nidss_as</strong></td>
                      <td>Analytics — only with consent</td>
                      <td>Our own visit counter: session and how you arrived</td>
                      <td>30 minutes</td>
                    </tr>
                    <tr>
                      <td><strong>nidss_internal</strong></td>
                      <td>Staff only</td>
                      <td>Set only on the owner&apos;s own devices so their visits are not counted</td>
                      <td>1 year</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="pp-highlight">
                <div className="pp-highlight-title">No advertising cookies</div>
                <p>We do not use advertising, retargeting or cross-site tracking cookies, and no ad networks run on this site.</p>
              </div>
            </section>

            <div className="pp-divider" />

            {/* 7. DATA RETENTION */}
            <section className="pp-section" id="data-retention">
              <div className="pp-section-header">
                <div className="pp-section-icon">🗂️</div>
                <h2>How Long We Keep Data</h2>
              </div>

              <div className="pp-table-wrap" role="region" aria-label="Table" tabIndex={0}>
                <table className="pp-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Kept for</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Account and saved profile</td>
                      <td>Until you ask us to delete it</td>
                      <td>Your account</td>
                    </tr>
                    <tr>
                      <td>Orders and payment IDs</td>
                      <td>At least 7 years</td>
                      <td>Tax, accounting and consumer-dispute requirements</td>
                    </tr>
                    <tr>
                      <td>Reviews and testimonials</td>
                      <td>Until you or we remove them</td>
                      <td>Published content</td>
                    </tr>
                    <tr>
                      <td>Our own analytics events (with consent)</td>
                      <td>Deleted automatically after 400 days, or straight away if you withdraw consent (retried automatically if that deletion fails)</td>
                      <td>Comparing seasons year on year</td>
                    </tr>
                    <tr>
                      <td>Anonymous daily page, button and shopping-step counts</td>
                      <td>Kept; they contain no personal data</td>
                      <td>Long-term trends</td>
                    </tr>
                    <tr>
                      <td>Record of your cookie choice</td>
                      <td>2 years after your last choice</td>
                      <td>Showing that consent was given or withdrawn</td>
                    </tr>
                    <tr>
                      <td>Google Analytics data</td>
                      <td>Up to 14 months</td>
                      <td>Google Analytics retention setting</td>
                    </tr>
                    <tr>
                      <td>WhatsApp / Instagram / email conversations</td>
                      <td>As long as needed for your order or enquiry</td>
                      <td>Customer support</td>
                    </tr>
                    <tr>
                      <td>Server request logs</td>
                      <td>Short-term (days to weeks, as set by Render and Cloudflare)</td>
                      <td>Security and debugging</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p>
                When data is no longer needed it is deleted or anonymised. Records the law requires us to keep cannot be erased before that period ends.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 8. SECURITY */}
            <section className="pp-section" id="security">
              <div className="pp-section-header">
                <div className="pp-section-icon">🔒</div>
                <h2>Data Security</h2>
              </div>
              <p>
                We take reasonable security safeguards, as required by the DPDP Act and Rule 8 of the SPDI Rules, including:
              </p>

              <div className="pp-chip-list">
                <span className="pp-chip">HTTPS (TLS) and HSTS across the site</span>
                <span className="pp-chip">Payments handled by Razorpay; no card data stored</span>
                <span className="pp-chip">Signed verification of every payment and webhook</span>
                <span className="pp-chip">Server-side price checks</span>
                <span className="pp-chip">Protected admin access and rate limiting</span>
                <span className="pp-chip">Input sanitisation on every form</span>
                <span className="pp-chip">Content Security Policy headers</span>
                <span className="pp-chip">Guest orders protected by private access tokens</span>
                <span className="pp-chip">Encrypted database storage</span>
              </div>

              <div className="pp-warning">
                <p>
                  <strong>If a breach happens:</strong> no system is 100% secure. If a personal data breach affects you, we will tell you without delay, in plain language, what happened and what you can do. We will report it to the Data Protection Board of India (with full details within 72 hours), and to any other authority whose law applies, such as an EU or UK supervisory authority or Saudi Arabia&apos;s SDAIA, within the time that law sets.
                </p>
              </div>
            </section>

            <div className="pp-divider" />

            {/* 9. YOUR RIGHTS */}
            <section className="pp-section" id="your-rights">
              <div className="pp-section-header">
                <div className="pp-section-icon">⚖️</div>
                <h2>Your Rights</h2>
              </div>
              <p>
                Under the <strong>DPDP Act, 2023</strong> (and, if you are in the EU or UK, the <strong>GDPR</strong>) you can:
              </p>

              <div className="pp-rights-grid">
                <div className="pp-right-card">
                  <span className="pp-right-icon">👁️</span>
                  <div className="pp-right-title">Access</div>
                  <div className="pp-right-desc">Get a summary of the personal data we hold about you and who we have shared it with.</div>
                </div>
                <div className="pp-right-card">
                  <span className="pp-right-icon">✏️</span>
                  <div className="pp-right-title">Correction</div>
                  <div className="pp-right-desc">Correct or complete inaccurate data. Saved checkout details can also be edited at your next checkout.</div>
                </div>
                <div className="pp-right-card">
                  <span className="pp-right-icon">🗑️</span>
                  <div className="pp-right-title">Erasure</div>
                  <div className="pp-right-desc">Ask us to delete your data, except records the law requires us to keep.</div>
                </div>
                <div className="pp-right-card">
                  <span className="pp-right-icon">🚫</span>
                  <div className="pp-right-title">Withdraw consent</div>
                  <div className="pp-right-desc">Withdraw any consent as easily as you gave it — for cookies, use &quot;Cookie settings&quot; in the footer.</div>
                </div>
                <div className="pp-right-card">
                  <span className="pp-right-icon">🧑‍🤝‍🧑</span>
                  <div className="pp-right-title">Nominate</div>
                  <div className="pp-right-desc">Under the DPDP Act, nominate someone to exercise your rights if you die or become unable to.</div>
                </div>
                <div className="pp-right-card">
                  <span className="pp-right-icon">📣</span>
                  <div className="pp-right-title">Complain</div>
                  <div className="pp-right-desc">Raise a grievance with us first; if unresolved, complain to the Data Protection Board of India.</div>
                </div>
              </div>

              <p style={{marginTop:'16px'}}>
                <strong>EU and UK residents</strong> also have the rights to data portability, to restrict processing and to object to processing based on legitimate interests, and may complain to their local data protection authority (in the UK, the Information Commissioner&apos;s Office).
              </p>
              <p>
                To use any right, contact our Grievance Officer below. We may need to confirm your identity, and we will respond within <strong>30 days</strong>. We give these rights to every customer, whichever country you live in.
              </p>
              <p>
                <strong>Which details are required?</strong> Your name, phone, email and delivery address are needed to make and deliver an order, and customs law needs them for parcels sent abroad; without them we cannot complete the order. Everything else, such as reviews, a saved profile or analytics consent, is optional. <strong>No automated decisions:</strong> we do not make decisions about you by automated means alone, and we do not profile you.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 9b. OUTSIDE INDIA */}
            <section className="pp-section" id="outside-india">
              <div className="pp-section-header">
                <div className="pp-section-icon">🗺️</div>
                <h2>Customers Outside India</h2>
              </div>
              <p>
                We are a small studio in India that ships to customers in other countries. Wherever you live, the rights in this policy apply to you, we never sell or rent your data, we do not share it for advertising, and we send no marketing emails or messages without your opt-in. Where the privacy law of your country applies to us, you can also complain to its regulator:
              </p>
              <div className="pp-table-wrap" role="region" aria-label="Table" tabIndex={0}>
                <table className="pp-table">
                  <thead>
                    <tr>
                      <th>Where you live</th>
                      <th>Main law</th>
                      <th>Where you can complain</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>European Union</td>
                      <td>GDPR; ePrivacy rules on cookies</td>
                      <td>Your national data protection authority (<a href="https://www.edpb.europa.eu/about-edpb/about-edpb/members_en" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>list</a>)</td>
                    </tr>
                    <tr>
                      <td>United Kingdom</td>
                      <td>UK GDPR, Data Protection Act 2018, PECR</td>
                      <td>Complain to us first (we acknowledge within 30 days), then the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>ICO</a></td>
                    </tr>
                    <tr>
                      <td>United States</td>
                      <td>California CalOPPA and state privacy laws; COPPA</td>
                      <td>Your state Attorney General, or the <a href="https://reportfraud.ftc.gov" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>FTC</a></td>
                    </tr>
                    <tr>
                      <td>Canada</td>
                      <td>PIPEDA; Quebec Law 25</td>
                      <td><a href="https://www.priv.gc.ca" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>Office of the Privacy Commissioner</a>; in Quebec, the <a href="https://www.cai.gouv.qc.ca" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>CAI</a></td>
                    </tr>
                    <tr>
                      <td>Australia</td>
                      <td>Privacy Act 1988</td>
                      <td><a href="https://www.oaic.gov.au" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>OAIC</a></td>
                    </tr>
                    <tr>
                      <td>United Arab Emirates</td>
                      <td>Federal Decree-Law 45 of 2021 (PDPL)</td>
                      <td>The UAE federal data protection authority</td>
                    </tr>
                    <tr>
                      <td>Saudi Arabia</td>
                      <td>Personal Data Protection Law (PDPL)</td>
                      <td><a href="https://sdaia.gov.sa" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>SDAIA</a></td>
                    </tr>
                    <tr>
                      <td>Singapore</td>
                      <td>Personal Data Protection Act 2012</td>
                      <td><a href="https://www.pdpc.gov.sg" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>PDPC</a></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                <strong>California and the USA:</strong> we do not sell personal information or share it for cross-context behavioural advertising, and we honour Global Privacy Control and Do Not Track signals as described under Cookies. We do not knowingly collect data from children under 13.
              </p>
              <p>
                <strong>Quebec:</strong> the person in charge of the protection of personal information is our Grievance Officer, named below.
              </p>
              <p>
                <strong>Marketing:</strong> we do not send promotional emails, SMS or WhatsApp broadcasts to customers abroad (or in India) unless you have opted in, in line with India&apos;s rules, the EU and UK ePrivacy rules, Canada&apos;s anti-spam law (CASL) and the US CAN-SPAM Act. Every promotional message would include an easy way to stop it.
              </p>
              <p>
                <strong>Consumer rights:</strong> if you live outside India, you keep any consumer rights the law of your country gives you that cannot be taken away by agreement. See our <Link href="/terms" style={{color:'#c44070'}}>Terms of Sale</Link>.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 10. CHILDREN */}
            <section className="pp-section" id="children">
              <div className="pp-section-header">
                <div className="pp-section-icon">🧒</div>
                <h2>Children&apos;s Privacy</h2>
              </div>
              <p>
                Our website is not directed at anyone under <strong>18</strong>. We do not knowingly collect personal data from children; orders for a child must be placed by a parent or guardian. Every order requires the buyer to confirm they are 18 or older, and we keep a record of that confirmation with the order. If you believe a child has given us personal data, contact our Grievance Officer and we will delete it.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 11. GRIEVANCE OFFICER */}
            <section className="pp-section" id="grievance">
              <div className="pp-section-header">
                <div className="pp-section-icon">📮</div>
                <h2>Grievance Officer</h2>
              </div>
              <p>
                Under the <strong>DPDP Act</strong>, <strong>Rule 5(9) of the SPDI Rules</strong> and the <strong>Consumer Protection (E-Commerce) Rules, 2020</strong>, our Grievance Officer, who also answers questions about your personal data (and acts as the person in charge of the protection of personal information under Quebec law), is:
              </p>

              <div className="pp-grievance-card">
                <div className="pp-grievance-avatar">{BUSINESS_OWNER.charAt(0)}</div>
                <div>
                  <div className="pp-grievance-name">{BUSINESS_OWNER}</div>
                  <div className="pp-grievance-role">Grievance Officer &amp; Proprietor</div>
                  <div className="pp-grievance-details">
                    <div className="pp-grievance-row">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2 4l6 5 6-5M2 4h12v9a1 1 0 01-1 1H3a1 1 0 01-1-1V4z" stroke="#c44070" strokeWidth="1.4"/></svg>
                      <span>Email: <a href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a></span>
                    </div>
                    <div className="pp-grievance-row">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 1.5C4.41 1.5 1.5 4.41 1.5 8c0 1.16.3 2.26.84 3.2L1.5 14.5l3.3-.84A6.5 6.5 0 108 1.5z" stroke="#c44070" strokeWidth="1.4"/></svg>
                      <span>WhatsApp: <a href={whatsappUrl()} data-cta="privacy_contact_link">{WHATSAPP_DISPLAY}</a></span>
                    </div>
                    <div className="pp-grievance-row">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 9.5A1.5 1.5 0 108 6.5 1.5 1.5 0 008 9.5zM8 2C5.24 2 3 4.24 3 7c0 3.75 5 9 5 9s5-5.25 5-9c0-2.76-2.24-5-5-5z" stroke="#c44070" strokeWidth="1.4"/></svg>
                      <span>Address: {BUSINESS_ADDRESS}</span>
                    </div>
                  </div>
                </div>
              </div>

              <p style={{marginTop:'16px'}}>
                Grievances are acknowledged within <strong>48 hours</strong> and resolved within <strong>30 days</strong>. If you are not satisfied, you may approach the <strong>Data Protection Board of India</strong> for privacy matters, or the <strong>National Consumer Helpline</strong> at <a href="tel:1800-11-4000" style={{color:'#c44070'}}>1800-11-4000</a> / <a href="https://consumerhelpline.gov.in" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>consumerhelpline.gov.in</a> for consumer matters.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 12. CHANGES */}
            <section className="pp-section" id="changes">
              <div className="pp-section-header">
                <div className="pp-section-icon">🔄</div>
                <h2>Policy Changes</h2>
              </div>
              <p>
                We will update this policy when our practices or the law change, and change the &quot;Last updated&quot; date above. For material changes we will place a notice on the homepage, email account holders where appropriate, and ask for fresh consent where the law requires it.
              </p>
            </section>

            <div className="pp-divider" />

            {/* 13. CONTACT */}
            <section className="pp-section" id="contact">
              <div className="pp-section-header">
                <div className="pp-section-icon">💌</div>
                <h2>Contact Us</h2>
              </div>
              <p>
                Questions about this policy or your data? Reach us through any of these:
              </p>

              <div className="pp-info-grid">
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Email</div>
                  <p><a href={`mailto:${BUSINESS_EMAIL}`} style={{color:'#c44070'}}>{BUSINESS_EMAIL}</a><br/><span style={{fontSize:'12px', color:'#7a5060'}}>For formal / legal requests</span></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">WhatsApp</div>
                  <p><a href={whatsappUrl()} data-cta="privacy_contact_link" style={{color:'#c44070'}}>{WHATSAPP_DISPLAY}</a><br/><span style={{fontSize:'12px', color:'#7a5060'}}>Fastest response</span></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Instagram DM</div>
                  <p><a href="https://www.instagram.com/Nidsscrochet" data-cta="privacy_contact_instagram" target="_blank" rel="noopener noreferrer" style={{color:'#c44070'}}>@Nidsscrochet</a></p>
                </div>
                <div className="pp-card" style={{marginBottom:0}}>
                  <div className="pp-card-title">Phone</div>
                  <p><a href={PHONE_HREF} data-cta="privacy_contact_call" style={{color:'#c44070'}}>{PHONE_DISPLAY}</a></p>
                </div>
              </div>

              <p style={{marginTop:'16px', fontSize:'13px', color:'#7a5060'}}>
                This policy is governed by the laws of India, and the courts in <strong>Mumbai, Maharashtra</strong> have jurisdiction. This does not take away any right you have under the data protection law of the country you live in. See also our <Link href="/terms" style={{color:'#c44070'}}>Terms of Sale</Link> and <Link href="/shipping-and-returns" style={{color:'#c44070'}}>Shipping &amp; Returns</Link>.
              </p>
            </section>

          </div>
        </div>

        {/* FOOTER */}
        <div className="pp-footer">
          <div className="pp-footer-links">
            <Link href="/">Home</Link>
            <Link href="/cart">Cart</Link>
            <Link href="/orders">My Orders</Link>
            <Link href="/terms">Terms of Sale</Link>
            <Link href="/shipping-and-returns">Shipping &amp; Returns</Link>
            <a href="https://www.instagram.com/Nidsscrochet" data-cta="privacy_contact_instagram" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href={whatsappUrl()} data-cta="privacy_contact_link" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
          <p>© {new Date().getFullYear()} Nidsscrochet by Nidhi Tripathi. All rights reserved.</p>
          <p style={{marginTop:'6px', fontSize:'12px', opacity:0.7}}>
            {BUSINESS_ADDRESS} · DPDP Act 2023 · EU &amp; UK GDPR · IT Act 2000 &amp; SPDI Rules 2011 · Consumer Protection (E-Commerce) Rules 2020
          </p>
        </div>
      </div>
    </>
  );
}
