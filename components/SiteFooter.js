import Link from 'next/link';
import { Instagram, Mail, MessageCircle } from 'lucide-react';
import styles from '../styles/HomePremium.module.css';
import { WHATSAPP_CUSTOM_ORDER_MESSAGE, whatsappUrl } from '../lib/contact';
import { openCookieSettings } from '../lib/consent';

const WHATSAPP_URL = whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE);
const INSTAGRAM_URL = 'https://www.instagram.com/Nidsscrochet?igsh=cXp1NWFtNWplaHc3';

// The storefront footer, previously inline in pages/index.js. Markup and classes
// are unchanged; `onHome` keeps the in-page anchors working on the homepage and
// points them back to the homepage everywhere else.
export default function SiteFooter({ onHome = false }) {
  const anchor = (id) => (onHome ? `#${id}` : `/#${id}`);

  return (
    <footer className={styles.footer}>
      <div className={styles.footerTop}>
        <div>
          <Link href="/" className={styles.footerBrand}>Nidsscrochet<span>·</span></Link>
          <p>Crochet pieces made to order, by hand, by our artists across India.</p>
        </div>
        <div className={styles.footerLinks}>
          <Link href="/collections">Collections</Link>
          <Link href="/gifts">Handmade gifts</Link>
          <Link href="/gifts/valentines-day">Valentine&apos;s Day gifts</Link>
          <Link href="/gifts/birthday">Birthday gifts</Link>
          <Link href="/collections/flowers">Crochet flowers</Link>
          <Link href="/collections/plushies">Crochet plushies</Link>
          <a href={anchor('shop')}>Shop</a>
          <Link href="/commission">Commission a custom piece</Link>
          <Link href="/bulk-orders">Bulk &amp; corporate orders</Link>
          <Link href="/bulk-orders/wholesale">Wholesale for shops</Link>
          <Link href="/international">International orders</Link>
          <Link href="/send-gifts-to-india">Send gifts to India</Link>
          <Link href="/about">About us</Link>
          <Link href="/reviews">Customer reviews</Link>
          <Link href="/guides">Buying &amp; care guides</Link>
          <Link href="/guides/handmade-crochet-price-india">Price list</Link>
          <Link href="/guides/crochet-gifts-in-mumbai">Crochet in Mumbai</Link>
          <Link href="/orders">My orders</Link>
          <Link href="/shipping-and-returns">Shipping &amp; returns</Link>
          <Link href="/terms">Terms of Sale</Link>
          <Link href="/privacy-policy">Privacy</Link>
          <button type="button" className={styles.footerTextButton} onClick={openCookieSettings}>
            Cookie settings
          </button>
        </div>
        <div className={styles.footerContact}>
          <a href={INSTAGRAM_URL} data-cta="footer_instagram" target="_blank" rel="noopener noreferrer"><Instagram size={16} /> Instagram</a>
          <a href={WHATSAPP_URL} data-cta="footer_button" target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>
          <a href="mailto:business@nidsscrochet.in"><Mail size={16} /> Email us</a>
        </div>
      </div>
      <div className={styles.footerBottom}>
        <span>© {new Date().getFullYear()} Nidsscrochet</span>
        <span>Made by hand by our artists in Mumbai and across India</span>
      </div>
    </footer>
  );
}
