import { useState, useEffect, useRef } from 'react';
import { useCart } from '@/context/CartContext';
import { useUser } from '@clerk/nextjs';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Script from 'next/script';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Lock,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserRound,
} from 'lucide-react';
import styles from '../styles/Checkout.module.css';
import { INDIAN_STATES, formatIndianAddress, isValidPincode, splitIndianAddress } from '../lib/address';
import { whatsappUrl } from '../lib/contact';

// Helper: wait for the Razorpay SDK, which is loaded only on this page (see the
// <Script> below) so the rest of the site doesn't download it.
function loadRazorpaySDK() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const maxWait = 10000; // 10 seconds
    const interval = 200;
    let waited = 0;
    const timer = setInterval(() => {
      if (window.Razorpay) { clearInterval(timer); resolve(); }
      waited += interval;
      if (waited >= maxWait) { clearInterval(timer); reject(new Error('Razorpay SDK failed to load. Please refresh and try again.')); }
    }, interval);
  });
}

export default function Checkout() {
  const { items, isHydrated, getOrderSummary, allItemsSupportCOD, clearCart, appliedCoupon } = useCart();
  const { isLoaded, isSignedIn, user } = useUser();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const address = formatIndianAddress({ addressLine, city, state: stateName, pincode });
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setErrorMessage] = useState('');
  // Which field the message is about ('' = the order itself, shown by the button).
  const [errorField, setErrorField] = useState('');
  const setError = (message, field = '') => {
    setErrorMessage(message);
    setErrorField(field);
    if (!field) return;
    const input = document.getElementById(field);
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: 'center' });
  };
  const [paymentMethod, setPaymentMethod] = useState('online');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  // Guest-specific fields (used when not signed in)
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [profileLoaded, setProfileLoaded] = useState(false);
  const checkoutTokenRef = useRef(null);
  const submissionInFlightRef = useRef(false);

  // One shared calculation (lib/pricing.js), identical to the bag and the
  // server, so the total shown here is exactly what Razorpay is asked to charge.
  const {
    subtotal: cartTotal,
    shipping: shippingTotal,
    discount: discountAmount,
    total: grandTotal,
  } = getOrderSummary();
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const codAvailable = allItemsSupportCOD();

  // No login redirect — guest checkout is allowed

  // ─── Pre-fill saved profile for signed-in users ─────────────
  useEffect(() => {
    if (!isLoaded || !isSignedIn || profileLoaded) return;
    fetch('/api/user-profile')
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.profile) {
          const p = data.profile;
          if (p.phone && !phone) {
            // Strip country code prefix if stored together
            const digits = p.phone.replace(/^\+\d+\s*/, '');
            setPhone(digits);
          }
          if (p.address && !addressLine) {
            const saved = splitIndianAddress(p.address);
            setAddressLine(saved.addressLine);
            setCity(saved.city);
            setStateName(saved.state);
            setPincode(saved.pincode);
          }
        }
      })
      .catch(() => {/* silently fail */})
      .finally(() => setProfileLoaded(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  // Wait until the bag has loaded from storage: on a refresh or a direct visit
  // `items` is briefly empty, which used to bounce every shopper to /cart.
  useEffect(() => {
    if (isHydrated && items.length === 0 && !loading) {
      router.push('/cart');
    }
  }, [isHydrated, items.length, router, loading]);

  // ─── Save profile after successful order ────────────────────
  const saveUserProfile = async () => {
    if (!isSignedIn) return;
    try {
      const details = getCustomerDetails();
      await fetch('/api/user-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: details.name,
          email: details.email,
          phone: details.phone,
          address: details.address,
        }),
      });
    } catch {
      // Non-critical — silently ignore
    }
  };

  // ─── Resolve customer details (logged-in or guest) ──────────
  const getCustomerDetails = () => ({
    name: isSignedIn
      ? (`${user?.firstName || ''} ${user?.lastName || ''}`.trim()
        || user?.emailAddresses?.[0]?.emailAddress || '')
      : guestName.trim(),
    email: isSignedIn
      ? (user?.emailAddresses?.[0]?.emailAddress || guestEmail.trim())
      : guestEmail.trim(),
    phone: `${countryCode} ${phone.trim()}`,
    address,
    addressLine1: addressLine.trim(),
    city: city.trim(),
    state: stateName,
    pincode,
    notes: notes.trim(),
  });

  const getCheckoutToken = () => {
    if (!checkoutTokenRef.current) {
      checkoutTokenRef.current = window.crypto.randomUUID();
    }
    return checkoutTokenRef.current;
  };

  const releaseCheckoutLock = ({ resetToken = false } = {}) => {
    submissionInFlightRef.current = false;
    if (resetToken) checkoutTokenRef.current = null;
  };

  // ─── COD Order Handler ───────────────────────────────────
  const handleCODOrder = async () => {
    setLoading(true);
    setError('');
    const checkoutToken = getCheckoutToken();

    try {
      const res = await fetch('/api/orders/create-cod', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Checkout-Token': checkoutToken,
        },
        body: JSON.stringify({
          items,
          couponCode: appliedCoupon?.code || null,
          customer: getCustomerDetails(),
          ageConfirmed,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to create COD order');
      }

      const accessToken = data.orderAccessToken || checkoutToken;
      sessionStorage.setItem(`orderAccess:${data.orderId}`, accessToken);
      await saveUserProfile();
      clearCart();
      router.push(`/order-success?orderId=${encodeURIComponent(data.orderId)}&paymentMethod=cod`);
    } catch (err) {
      console.error('COD order error:', err);
      setError(err.message || 'Something went wrong. Please try again.');
      setLoading(false);
      releaseCheckoutLock(); // keep token so a network retry is idempotent
    }
  };

  // ─── Razorpay (Online) Payment Handler ─── HARDENED FLOW ───
  const handleOnlinePayment = async () => {
    setLoading(true);
    setError('');

    const checkoutToken = getCheckoutToken();
    let currentRazorpayOrderId = null;
    let currentOrderAccessToken = checkoutToken;

    try {
      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Checkout-Token': checkoutToken,
        },
        body: JSON.stringify({
          items,
          couponCode: appliedCoupon?.code || null,
          customer: getCustomerDetails(),
          ageConfirmed,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Failed to create order');
      }

      currentRazorpayOrderId = orderData.orderId;
      currentOrderAccessToken = orderData.orderAccessToken || checkoutToken;
      sessionStorage.setItem(`orderAccess:${currentRazorpayOrderId}`, currentOrderAccessToken);

      await loadRazorpaySDK();

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Nidsscrochet',
        description: `Order of ${itemCount} item${itemCount > 1 ? 's' : ''}`,
        image: '/rose.webp',
        order_id: orderData.orderId,
        handler: async function (response) {
          try {
            const verifyRes = await fetch('/api/razorpay/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Order-Access-Token': currentOrderAccessToken,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              if (verifyData.refunded || verifyData.refundPending) {
                setError(verifyData.error || 'Payment could not be fulfilled. A refund is being processed.');
              } else {
                setError(verifyData.error || 'Payment confirmation is still processing. Please do not pay again; check your email or Orders page shortly.');
              }
              setLoading(false);
              return;
            }

            await saveUserProfile();
            clearCart();
            router.push(`/order-success?orderId=${encodeURIComponent(verifyData.orderId)}&paymentId=${encodeURIComponent(verifyData.paymentId || response.razorpay_payment_id)}`);
          } catch (err) {
            console.error('Payment verification error:', err);
            setError('Your payment may have been received, but confirmation could not be completed. Please do not pay again. Check your email or Orders page shortly.');
            setLoading(false);
          }
        },
        prefill: {
          name: getCustomerDetails().name,
          email: getCustomerDetails().email,
          contact: phone.trim(),
        },
        notes: {
          shipping_address: address,
          order_notes: notes.trim(),
        },
        theme: { color: '#b93561' },
        modal: {
          ondismiss: async function () {
            setLoading(false);
            if (currentRazorpayOrderId) {
              try {
                await fetch('/api/orders/cancel', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'X-Order-Access-Token': currentOrderAccessToken,
                  },
                  body: JSON.stringify({ razorpayOrderId: currentRazorpayOrderId }),
                });
              } catch (cancelErr) {
                console.error('Failed to cancel order on dismiss:', cancelErr);
              }
            }
            releaseCheckoutLock({ resetToken: true });
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async function (response) {
        setError(`Payment failed: ${response.error.description}`);
        setLoading(false);
        if (currentRazorpayOrderId) {
          try {
            await fetch('/api/orders/cancel', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Order-Access-Token': currentOrderAccessToken,
              },
              body: JSON.stringify({ razorpayOrderId: currentRazorpayOrderId }),
            });
          } catch (failErr) {
            console.error('Failed to mark order as failed:', failErr);
          }
        }
        releaseCheckoutLock({ resetToken: true });
      });
      rzp.open();
    } catch (err) {
      console.error('Payment error:', err);
      setError(err.message || 'Something went wrong. Please try again.');
      setLoading(false);
      releaseCheckoutLock(); // preserve token for an idempotent network retry
    }
  };

  // ─── Main Handler ─────────────────────────────────────────
  const handleProceedToPayment = async () => {
    if (submissionInFlightRef.current) return;

    if (!isSignedIn) {
      if (!guestName.trim()) { setError('Please enter your name', 'guestName'); return; }
      if (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
        setError('Please enter a valid email address', 'guestEmail'); return;
      }
    }
    if (!addressLine.trim()) { setError('Please enter your house, building and street', 'deliveryAddress'); return; }
    if (!isValidPincode(pincode)) { setError('Please enter a valid 6-digit PIN code', 'pincode'); return; }
    if (!city.trim()) { setError('Please enter your city', 'city'); return; }
    if (!stateName) { setError('Please choose your state', 'state'); return; }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit phone number', 'phone');
      return;
    }
    if (!ageConfirmed) {
      setError('Please confirm you are 18 or older. If the gift is for a child, a parent or guardian can place the order.');
      return;
    }

    setError('');
    submissionInFlightRef.current = true;
    if (paymentMethod === 'cod') await handleCODOrder();
    else await handleOnlinePayment();
  };

  const invalid = (field) => (error && errorField === field
    ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` }
    : {});
  const fieldError = (field) => error && errorField === field
    && <p id={`${field}-error`} className={styles.fieldError} role="alert">{error}</p>;

  // Loading state only

  if (items.length === 0 && !loading) {
    return (
      <div className={styles.emptyPage}>
        <div className={styles.emptyCard}>
          <div className={styles.emptyIcon}><ShoppingCart size={30} /></div>
          <h1>Your bag is empty.</h1>
          <p>Add a handmade piece before continuing to checkout.</p>
          <Link href="/"><ArrowLeft size={15} /> Continue shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <Head>
        <title>Secure Checkout | Nidsscrochet</title>
        <meta name="description" content="Complete your Nidsscrochet order with secure online payment or cash on delivery where available." />
        <meta name="theme-color" content="#fffaf3" />
      </Head>

      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <Link href="/cart" className={styles.backLink}>
              <ArrowLeft size={15} /> Back to bag
            </Link>
            <Link href="/" className={styles.wordmark} aria-label="Nidsscrochet home">
              Nidsscrochet<span className={styles.wordmarkDot}>.</span>
            </Link>
            <div className={styles.secureLabel}>
              <Lock size={14} /> <span>Secure checkout</span>
            </div>
          </div>
        </header>

        <main className={styles.container}>
          <div className={styles.intro}>
            <div>
              <p className={styles.eyebrow}>Almost yours</p>
              <h1>Checkout, made simple.</h1>
              <div className={styles.progress} aria-label="Checkout progress">
                <span className={styles.progressStep}><strong><Check size={12} /></strong> Bag</span>
                <span className={styles.progressLine} />
                <span className={`${styles.progressStep} ${styles.progressStepActive}`}><strong>2</strong> Details</span>
                <span className={styles.progressLine} />
                <span className={styles.progressStep}><strong>3</strong> Payment</span>
              </div>
            </div>
            <p className={styles.introCopy}>
              Add your delivery details, choose a payment method, and review everything once more before placing the order.
            </p>
          </div>

          <div className={styles.checkoutGrid}>
            <div className={styles.mainColumn}>
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardNumber}><UserRound size={16} /></span>
                  <div>
                    <h2>Contact details</h2>
                    <p>We use these details only for order updates and delivery.</p>
                  </div>
                </div>

                {isSignedIn ? (
                  <div className={styles.signedInNotice}>
                    <ShieldCheck size={16} />
                    Signed in as {user?.firstName || user?.emailAddresses?.[0]?.emailAddress}
                  </div>
                ) : (
                  <>
                    <div className={styles.guestNotice}>
                      <UserRound size={16} />
                      <span>Checking out as a guest. <Link href="/login">Sign in</Link> to save your details for next time.</span>
                    </div>
                    <div className={styles.fieldGrid}>
                      <div className={styles.field}>
                        <label htmlFor="guestName">Full name *</label>
                        <input
                          id="guestName"
                          {...invalid('guestName')}
                          type="text"
                          placeholder="Your full name"
                          value={guestName}
                          onChange={(event) => setGuestName(event.target.value)}
                          maxLength={200}
                          autoComplete="name"
                        />
                    {fieldError('guestName')}
                      </div>
                      <div className={styles.field}>
                        <label htmlFor="guestEmail">Email address *</label>
                        <input
                          id="guestEmail"
                          {...invalid('guestEmail')}
                          type="email"
                          placeholder="you@example.com"
                          value={guestEmail}
                          onChange={(event) => setGuestEmail(event.target.value)}
                          maxLength={320}
                          autoComplete="email"
                        />
                    {fieldError('guestEmail')}
                        <p className={styles.fieldHint}>Your confirmation and Order ID will be sent here.</p>
                      </div>
                    </div>
                  </>
                )}
              </section>

              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardNumber}><ShoppingBag size={16} /></span>
                  <div>
                    <h2>Your pieces</h2>
                    <p>{itemCount} {itemCount === 1 ? 'item' : 'items'} in this order.</p>
                  </div>
                </div>

                <div className={styles.itemList}>
                  {items.map((item) => {
                    const itemPrice = parseFloat(String(item.price).replace(/[^\d.]/g, '')) || 0;
                    return (
                      <div key={item.id} className={styles.orderItem}>
                        <div className={styles.itemImage}>
                          <Image src={item.image || '/rose.webp'} alt={item.name} fill sizes="64px" />
                        </div>
                        <div className={styles.itemCopy}>
                          <h3>{item.name}</h3>
                          <p>Quantity {item.quantity}</p>
                        </div>
                        <div className={styles.itemPrice}>
                          <strong>₹{(itemPrice * item.quantity).toFixed(2)}</strong>
                          <span>₹{itemPrice.toFixed(2)} each</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardNumber}><Truck size={16} /></span>
                  <div>
                    <h2>Delivery information</h2>
                    <p>Share the complete address and a reachable phone number.</p>
                  </div>
                </div>

                <div className={styles.fieldGrid}>
                  <div className={styles.fieldFull}>
                    <label htmlFor="deliveryAddress">House, building, street and landmark *</label>
                    <textarea
                      id="deliveryAddress"
                      {...invalid('deliveryAddress')}
                      rows={3}
                      placeholder="Flat 12, Rose Apartments, MG Road, near the park"
                      value={addressLine}
                      onChange={(event) => setAddressLine(event.target.value)}
                      maxLength={500}
                      autoComplete="street-address"
                    />
                    {fieldError('deliveryAddress')}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="pincode">PIN code *</label>
                    <input
                      id="pincode"
                      {...invalid('pincode')}
                      type="text"
                      inputMode="numeric"
                      placeholder="400001"
                      value={pincode}
                      onChange={(event) => setPincode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      autoComplete="postal-code"
                    />
                    {fieldError('pincode')}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="city">City *</label>
                    <input
                      id="city"
                      {...invalid('city')}
                      type="text"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      maxLength={100}
                      autoComplete="address-level2"
                    />
                    {fieldError('city')}
                  </div>
                  <div className={styles.fieldFull}>
                    <label htmlFor="state">State *</label>
                    <select id="state" {...invalid('state')} value={stateName} onChange={(event) => setStateName(event.target.value)} autoComplete="address-level1">
                      <option value="">Choose your state</option>
                      {INDIAN_STATES.map((name) => <option key={name}>{name}</option>)}
                    </select>
                    {fieldError('state')}
                    <p className={styles.fieldHint}>
                      Online orders are delivered within India. Sending it abroad?{' '}
                      <a href={whatsappUrl("Hi Nidsscrochet! I'd like a piece delivered outside India.")} data-cta="checkout_abroad" target="_blank" rel="noopener noreferrer">Order on WhatsApp</a>
                    </p>
                  </div>
                  <div className={styles.fieldFull}>
                    <label htmlFor="phone">Phone number *</label>
                    <div className={styles.phoneRow}>
                      <select value={countryCode} onChange={(event) => setCountryCode(event.target.value)} aria-label="Country code">
                        <option value="+91">India +91</option>
                        <option value="+1">US +1</option>
                        <option value="+44">UK +44</option>
                        <option value="+61">AU +61</option>
                        <option value="+971">UAE +971</option>
                        <option value="+65">SG +65</option>
                      </select>
                      <input
                        id="phone"
                        {...invalid('phone')}
                        type="tel"
                        placeholder="Mobile number"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value.replace(/\D/g, ''))}
                        maxLength={15}
                        autoComplete="tel"
                      />
                    </div>
                    {fieldError('phone')}
                  </div>
                  <div className={styles.fieldFull}>
                    <label htmlFor="notes">Order notes <span>(optional)</span></label>
                    <textarea
                      id="notes"
                      rows={3}
                      placeholder="Gift note, colour preference, delivery instruction…"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                  </div>
                </div>
              </section>

              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardNumber}><CreditCard size={16} /></span>
                  <div>
                    <h2>Payment method</h2>
                    <p>Choose the option that works best for you.</p>
                  </div>
                </div>

                <div className={styles.paymentOptions}>
                  <label className={`${styles.paymentOption} ${paymentMethod === 'online' ? styles.paymentOptionSelected : ''}`}>
                    <input type="radio" name="paymentMethod" value="online" checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')} />
                    <span className={styles.paymentIcon}><CreditCard size={18} /></span>
                    <span>
                      <span className={styles.paymentHeadingRow}>
                        <h3>Online payment</h3>
                        <span className={styles.paymentRecommended}>Recommended</span>
                      </span>
                      <p>UPI, cards, netbanking and wallets through Razorpay.</p>
                      {paymentMethod === 'online' && <span className={styles.paymentSelected}>Selected</span>}
                    </span>
                  </label>

                  <label className={`${styles.paymentOption} ${paymentMethod === 'cod' ? styles.paymentOptionSelected : ''} ${!codAvailable ? styles.paymentOptionDisabled : ''}`}>
                    <input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => codAvailable && setPaymentMethod('cod')} disabled={!codAvailable} />
                    <span className={styles.paymentIcon}><Truck size={18} /></span>
                    <span>
                      <h3>Cash on delivery</h3>
                      <p>{codAvailable ? 'Pay when the parcel reaches you.' : 'One or more items in this bag do not support COD.'}</p>
                      {paymentMethod === 'cod' && <span className={styles.paymentSelected}>Selected</span>}
                    </span>
                  </label>
                </div>
              </section>
            </div>

            <aside className={styles.sidebar}>
              <div className={styles.summaryCard}>
                <div className={styles.summaryHeader}>
                  <h2>Order summary</h2>
                  <span>{itemCount} {itemCount === 1 ? 'piece' : 'pieces'}</span>
                </div>

                <div className={styles.summaryRows}>
                  <div className={styles.summaryRow}><span>Subtotal</span><strong>₹{cartTotal.toFixed(2)}</strong></div>
                  <div className={styles.summaryRow}>
                    <span>Shipping</span>
                    <strong className={shippingTotal === 0 ? styles.freeShipping : ''}>{shippingTotal === 0 ? 'Free' : `₹${shippingTotal.toFixed(2)}`}</strong>
                  </div>
                  {appliedCoupon && (
                    <div className={`${styles.summaryRow} ${styles.discountRow}`}>
                      <span>Discount · {appliedCoupon.code}</span><strong>−₹{discountAmount.toFixed(2)}</strong>
                    </div>
                  )}
                  {paymentMethod === 'cod' && <div className={styles.summaryRow}><span>Payment</span><strong>Cash on delivery</strong></div>}
                </div>

                <div className={styles.summaryDivider} />
                <div className={styles.totalRow}><span>Total payable</span><strong>₹{grandTotal.toFixed(2)}</strong></div>

                {/* Age declaration (DPDP Act s.9: no personal data from under-18s
                    without parental consent). Enforced again by the order APIs. */}
                <label className={styles.ageConfirm}>
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                  />
                  <span>I confirm I am 18 or older. Ordering for a child? A parent or guardian should place the order.</span>
                </label>

                {/* Privacy notice shown before the order is placed (DPDP / GDPR
                    notice; Consumer Protection E-Commerce Rules terms). */}
                <p className={styles.privacyNote}>
                  Your name, contact details and address are used only to make, deliver and support
                  this order. By placing it you agree to our{' '}
                  <Link href="/terms">Terms of Sale</Link> and{' '}
                  <Link href="/shipping-and-returns">Shipping &amp; Returns</Link>, and confirm you have
                  read our <Link href="/privacy-policy">Privacy Policy</Link>.
                </p>

                {error && !errorField && <div className={styles.errorBanner} role="alert">{error}</div>}

                <button type="button" onClick={handleProceedToPayment} disabled={loading} className={styles.primaryButton}>
                  {loading ? (
                    <><span className={styles.spinner} /> Processing order…</>
                  ) : paymentMethod === 'cod' ? (
                    <><Truck size={18} /> Place COD order · ₹{grandTotal.toFixed(2)}</>
                  ) : (
                    <><Lock size={17} /> Pay securely · ₹{grandTotal.toFixed(2)}</>
                  )}
                </button>
                <p className={styles.helpLine}>
                  Questions before you pay?{' '}
                  <a href={whatsappUrl("Hi Nidsscrochet! I'm at checkout and have a question.")} data-cta="checkout_help" target="_blank" rel="noopener noreferrer">Message the studio</a>
                </p>

                <p className={styles.secureNote}>
                  <ShieldCheck size={14} /> {paymentMethod === 'cod' ? 'You pay only when the order arrives.' : 'Payment details are handled securely by Razorpay.'}
                </p>

                <div className={styles.promiseList}>
                  <div className={styles.promiseItem}><PackageCheck size={17} /> Every order is checked and packed by hand.</div>
                  <div className={styles.promiseItem}><Truck size={17} /> Pan-India delivery with order updates.</div>
                  <div className={styles.promiseItem}><ShieldCheck size={17} /> Your contact details remain private.</div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </>
  );
}
