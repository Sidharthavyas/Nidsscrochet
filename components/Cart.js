import { useEffect, useState } from 'react';
import { useCart } from '@/context/CartContext';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Gift,
  Lock,
  PackageCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import CartItem from './CartItem';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/Cart.module.css';
import { whatsappUrl } from '../lib/contact';

const URGENT_WHATSAPP_URL = whatsappUrl('Hi Nidhi! I have a few pieces in my bag and need them by a specific date. Is that possible?');

const Cart = () => {
  const { items, getCartTotal, getShippingTotal, clearCart, appliedCoupon, applyCoupon, removeCoupon } = useCart();
  const router = useRouter();
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      document.body.style.height = '';
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      document.body.classList.remove('modal-open');
      document.body.classList.remove('no-scroll');
    }
  }, []);

  const cartTotal = getCartTotal();
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);

  const handleClearCart = () => {
    if (window.confirm('Remove every item from your bag?')) clearCart();
  };

  const handleApplyCoupon = async (event) => {
    event.preventDefault();
    setCouponError('');
    if (!couponCode.trim()) return;

    setIsValidating(true);
    try {
      const response = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode, orderValue: cartTotal }),
      });
      const data = await response.json();
      if (data.success) {
        applyCoupon(data.data);
        setCouponCode('');
      } else {
        setCouponError(data.message);
      }
    } catch {
      setCouponError('Could not validate that coupon. Please try again.');
    } finally {
      setIsValidating(false);
    }
  };

  let discountAmount = 0;
  if (appliedCoupon) {
    discountAmount = appliedCoupon.discountType === 'percentage'
      ? Math.floor(cartTotal * (appliedCoupon.discountValue / 100))
      : appliedCoupon.discountValue;
    if (discountAmount > cartTotal) discountAmount = cartTotal;
  }

  const shippingTotal = getShippingTotal();
  const orderTotal = cartTotal - discountAmount + shippingTotal;

  if (items.length === 0) {
    return (
      <main className={styles.cartPage}>
        <div className={styles.emptyCart}>
          <div className={styles.emptyIconCircle}><ShoppingBag size={30} /></div>
          <p className={styles.eyebrow}>Your bag</p>
          <h1 className={styles.emptyTitle}>A little empty, for now.</h1>
          <p className={styles.emptySubtitle}>Explore bouquets, forever flowers, plushies and thoughtful handmade gifts.</p>
          <Link href="/#shop" className={styles.emptyShopBtn}>Browse the collection <ArrowRight size={16} /></Link>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.cartPage}>
      <div className={styles.cartContainer}>
        <header className={styles.cartHeader}>
          <div>
            <p className={styles.eyebrow}>Saved for you</p>
            <h1 className={styles.cartTitle}>Your bag.</h1>
          </div>
          <p className={styles.cartSubtitle}>{itemCount} {itemCount === 1 ? 'handmade piece' : 'handmade pieces'}, ready for one final look.</p>
        </header>

        <div className={styles.cartGrid}>
          <section className={styles.itemsPanel}>
            <div className={styles.panelHeader}>
              <div>
                <span>Bag contents</span>
                <strong>{itemCount} {itemCount === 1 ? 'item' : 'items'}</strong>
              </div>
              <button type="button" onClick={handleClearCart} className={styles.clearBtn}><Trash2 size={14} /> Clear bag</button>
            </div>

            <div className={styles.itemsList}>
              {items.map((item) => <CartItem key={item.id} item={item} />)}
            </div>

            <div className={styles.cartActions}>
              <Link href="/#shop" className={styles.continueBtn}><ArrowLeft size={15} /> Continue shopping</Link>
              <span>Quantities update automatically.</span>
            </div>
          </section>

          <aside className={styles.summaryCard}>
            <div className={styles.summaryHeading}>
              <p className={styles.eyebrow}>At a glance</p>
              <h2>Order summary</h2>
            </div>

            <div className={styles.summaryRows}>
              <div className={styles.summaryRow}><span>Subtotal</span><strong>₹{cartTotal.toFixed(2)}</strong></div>
              <div className={styles.summaryRow}>
                <span>Shipping</span>
                <strong className={shippingTotal === 0 ? styles.free : ''}>{shippingTotal === 0 ? 'Free' : `₹${shippingTotal.toFixed(2)}`}</strong>
              </div>
              {appliedCoupon && (
                <div className={`${styles.summaryRow} ${styles.discountRow}`}>
                  <span>Discount · {appliedCoupon.code}</span><strong>−₹{discountAmount.toFixed(2)}</strong>
                </div>
              )}
            </div>

            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className={styles.couponForm}>
                <label htmlFor="coupon">Have a coupon?</label>
                <div className={styles.couponRow}>
                  <span className={styles.couponIcon}><Tag size={15} /></span>
                  <input id="coupon" type="text" value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} placeholder="Enter code" />
                  <button type="submit" disabled={isValidating || !couponCode.trim()}>{isValidating ? 'Checking…' : 'Apply'}</button>
                </div>
                {couponError && <p className={styles.couponError}>{couponError}</p>}
              </form>
            ) : (
              <div className={styles.couponApplied}>
                <span><Tag size={15} /><span><strong>{appliedCoupon.code}</strong><small>Coupon applied</small></span></span>
                <button type="button" onClick={removeCoupon} aria-label="Remove coupon"><X size={15} /></button>
              </div>
            )}

            <div className={styles.summaryDivider} />
            <div className={styles.totalRow}><span>Total</span><strong>₹{orderTotal.toFixed(2)}</strong></div>

            <button type="button" onClick={() => router.push('/checkout')} className={styles.checkoutBtn}>
              Continue to checkout <ArrowRight size={16} />
            </button>
            <p className={styles.secureText}><Lock size={13} /> Secure online payment and COD where available.</p>

            <div className={styles.summaryPerks}>
              <div><PackageCheck size={17} /><span><strong>Hand-packed</strong><small>Checked before dispatch</small></span></div>
              <div><Truck size={17} /><span><strong>Pan-India delivery</strong><small>Shipping shown above</small></span></div>
              <div><Gift size={17} /><span><strong>Gift-ready</strong><small>Made and packed with care</small></span></div>
              {/* Pieces are made to order; rush requests go to a person, not the checkout. */}
              <div><Clock size={17} /><span><strong>Need it by a date?</strong><small>Each piece is handmade to order. <a href={URGENT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Ask Nidhi on WhatsApp</a> before checkout.</small></span></div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default Cart;
