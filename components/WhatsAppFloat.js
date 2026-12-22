// components/WhatsAppFloat.js
// ---------------------------------------------------------------------------
// Floating "Message the studio" button, mounted once in _app.js.
//
// Why: most orders are agreed on WhatsApp, but the only WhatsApp link on a
// product page used to be a small text link under "Buy now" (zero taps from
// product pages in the analytics). A button that stays on screen fixes that.
//
// Tracking needs no code here: AnalyticsTracker classifies any <a> whose href
// is wa.me/<studio number>, so taps on this button show up in the admin
// "WhatsApp taps" numbers automatically.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { MessageCircle } from 'lucide-react';
import { whatsappUrl } from '../lib/contact';
import styles from '../styles/WhatsAppFloat.module.css';

// Screens where a floating button would get in the way (or is internal).
const HIDDEN_PREFIXES = [
  '/admin',
  '/checkout',
  '/cart',
  '/login',
  '/signup',
  '/order-success',
  '/orders',
  '/commission',
];

const DEFAULT_MESSAGE = "Hi Nidsscrochet! I found you on your website and have a question about a crochet piece.";

export default function WhatsAppFloat() {
  const router = useRouter();
  const path = router.asPath.split('?')[0].split('#')[0];
  const [productName, setProductName] = useState('');

  // On product pages, mention the piece being viewed so we know what the
  // enquiry is about without asking.
  useEffect(() => {
    if (!path.startsWith('/product/')) {
      setProductName('');
      return undefined;
    }
    const timer = setTimeout(() => {
      const heading = document.querySelector('main h1, h1');
      setProductName((heading?.textContent || '').trim().slice(0, 100));
    }, 50);
    return () => clearTimeout(timer);
  }, [path]);

  if (HIDDEN_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return null;
  }

  const message = productName
    ? `Hi Nidsscrochet! I'm interested in "${productName}". Is it available, and can you tell me more?`
    : DEFAULT_MESSAGE;

  return (
    <a
      href={whatsappUrl(message)}
      data-cta="floating_button"
      target="_blank"
      rel="noopener noreferrer"
      className={styles.float}
      // Product pages have their own order bar on phones.
      data-product={path.startsWith('/product/') || undefined}
      aria-label="Message the studio on WhatsApp"
    >
      <MessageCircle size={20} aria-hidden="true" />
      <span className={styles.label}>Message the studio</span>
    </a>
  );
}
