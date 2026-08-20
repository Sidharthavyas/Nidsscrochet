import { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@clerk/nextjs';
import {
  ArrowLeft,
  Package,
  Search,
  ShoppingBag,
  Calendar,
  RotateCw,
  Loader2,
} from 'lucide-react';
import styles from '../styles/Orders.module.css';

export default function MyOrders() {
  const { isLoaded, userId } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Guest track-order state
  const [activeTab, setActiveTab] = useState(userId ? 'my-orders' : 'track');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  // Switch to 'my-orders' once the user logs in
  useEffect(() => {
    if (userId) setActiveTab('my-orders');
  }, [userId]);

  useEffect(() => {
    const fetchOrders = async () => {
      if (!userId) return;
      try {
        const res = await fetch('/api/orders/user');
        const data = await res.json();
        if (data.success) {
          setOrders(data.data);
        } else {
          setError(data.message || 'Failed to fetch orders');
        }
      } catch (err) {
        console.error(err);
        setError('Something went wrong.');
      } finally {
        setLoading(false);
      }
    };
    if (userId) fetchOrders();
    else setLoading(false);
  }, [userId]);

  const handleTrackOrder = async (e) => {
    e.preventDefault();
    if (!trackOrderId.trim() || !trackEmail.trim()) {
      setTrackError('Enter both the Order ID and the email used at checkout.');
      return;
    }
    setTrackLoading(true);
    setTrackError('');
    setTrackedOrder(null);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: trackOrderId.trim(), email: trackEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Order not found');
      setTrackedOrder(data.data);
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  // Map a status to its pill class + dot colour (kept in sync with old logic)
  const statusMeta = (status) => {
    switch (status) {
      case 'paid':
        return { cls: styles.statusPaid, dot: '#8b5cf6', label: 'Payment confirmed' };
      case 'processing':
        return { cls: styles.statusProcessing, dot: '#f59e0b', label: 'Processing' };
      case 'shipped':
        return { cls: styles.statusShipped, dot: '#3b82f6', label: 'Shipped' };
      case 'delivered':
        return { cls: styles.statusDelivered, dot: '#10b981', label: 'Delivered' };
      case 'cancelled':
        return { cls: styles.statusCancelled, dot: '#ef4444', label: 'Cancelled' };
      case 'failed':
        return { cls: styles.statusFailed, dot: '#ef4444', label: 'Order failed' };
      default:
        return { cls: styles.statusDefault, dot: '#6b7280', label: status };
    }
  };

  if (!isLoaded) return null;

  return (
    <div className={styles.page}>
      <Head>
        <title>My Orders | Nidsscrochet</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.wordmark} aria-label="Nidsscrochet home">
            Nidsscrochet<span>·</span>
          </Link>
          <Link href="/" className={styles.backLink}>
            <ArrowLeft size={15} /> Back to shop
          </Link>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.pageHead}>
          <span className={styles.eyebrow}>Your account</span>
          <h1 className={styles.pageTitle}>Orders</h1>
          <p className={styles.pageSubtitle}>
            Follow every handmade piece from our hooks to your doorstep.
          </p>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          {userId && (
            <button
              type="button"
              onClick={() => setActiveTab('my-orders')}
              className={`${styles.tab} ${activeTab === 'my-orders' ? styles.tabActive : ''}`}
            >
              <Package size={15} /> My orders
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('track')}
            className={`${styles.tab} ${activeTab === 'track' ? styles.tabActive : ''}`}
          >
            <Search size={15} /> Track order
          </button>
        </div>

        {/* ── Track order tab ── */}
        {activeTab === 'track' && (
          <div className={styles.trackWrap}>
            <div className={styles.trackCard}>
              <div className={styles.trackIcon}>
                <Package size={24} />
              </div>
              <h2>Track your order</h2>
              <p>
                Enter the Order ID from your confirmation email and the email you used at
                checkout.
              </p>
              <form onSubmit={handleTrackOrder} className={styles.form}>
                <div className={styles.field}>
                  <label htmlFor="trackOrderId">Order ID</label>
                  <input
                    id="trackOrderId"
                    type="text"
                    value={trackOrderId}
                    onChange={(e) => setTrackOrderId(e.target.value)}
                    placeholder="e.g. order_XXXXXXXXXXXXXXXXXX"
                    className={`${styles.input} ${styles.mono}`}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="trackEmail">Email address</label>
                  <input
                    id="trackEmail"
                    type="email"
                    value={trackEmail}
                    onChange={(e) => setTrackEmail(e.target.value)}
                    placeholder="Email used during checkout"
                    className={styles.input}
                  />
                </div>
                {trackError && <p className={styles.formError}>{trackError}</p>}
                <button type="submit" disabled={trackLoading} className={styles.submitBtn}>
                  {trackLoading ? (
                    <>
                      <span className={styles.spinner} /> Searching…
                    </>
                  ) : (
                    <>
                      <Search size={16} /> Track order
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Tracked order result */}
            {trackedOrder && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className={styles.trackResult}
              >
                <div className={styles.trackResultTop}>
                  <div>
                    <p className={styles.metaLabel}>Order ID</p>
                    <p className={styles.mono} style={{ margin: 0, fontWeight: 600, fontSize: '0.86rem' }}>
                      {trackedOrder.orderId}
                    </p>
                  </div>
                  {(() => {
                    const m = statusMeta(trackedOrder.status);
                    return (
                      <span className={`${styles.statusPill} ${m.cls}`}>
                        <span className={styles.statusDot} style={{ backgroundColor: m.dot }} />
                        {m.label}
                      </span>
                    );
                  })()}
                </div>
                <p className={styles.trackMetaLine}>
                  <Calendar size={14} />
                  {new Date(trackedOrder.createdAt).toLocaleString('en-IN', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
                <p className={styles.trackAmount}>₹{trackedOrder.amount}</p>
                {trackedOrder.items?.map((item, i) => (
                  <div key={i} className={styles.trackItem}>
                    {item.image && <img src={item.image} alt={item.name} />}
                    <span className={styles.trackItemName}>{item.name}</span>
                    <span className={styles.trackItemQty}>×{item.quantity}</span>
                    <span className={styles.trackItemPrice}>
                      ₹{(item.price * item.quantity).toFixed(0)}
                    </span>
                  </div>
                ))}
              </motion.div>
            )}
          </div>
        )}

        {/* ── My orders tab ── */}
        {activeTab === 'my-orders' && userId && (
          <div>
            {loading ? (
              <div className={styles.loadingState}>
                <span className={styles.spinner} />
                Gathering your orders…
              </div>
            ) : error ? (
              <div className={styles.errorState}>{error}</div>
            ) : orders.length === 0 ? (
              <div className={styles.stateCard}>
                <div className={styles.stateIcon}>
                  <ShoppingBag size={30} />
                </div>
                <h2>No orders yet</h2>
                <p>When you place your first order, it will appear here — ready to follow every step of the way.</p>
                <Link href="/" className={styles.shopBtn}>
                  <ShoppingBag size={16} /> Start shopping
                </Link>
              </div>
            ) : (
              <div className={styles.ordersList}>
                {orders.map((order) => {
                  const m = statusMeta(order.status);
                  const hasFooter = order.shippingCharges > 0 || order.discountAmount > 0;
                  return (
                    <motion.div
                      key={order._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={styles.orderCard}
                    >
                      {/* Header row */}
                      <div className={styles.orderHead}>
                        <div className={styles.orderHeadFacts}>
                          <div>
                            <p className={styles.metaLabel}>Order placed</p>
                            <strong>
                              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                              })}
                            </strong>
                          </div>
                          <div>
                            <p className={styles.metaLabel}>Total</p>
                            <strong>₹{order.amount}</strong>
                          </div>
                          <div>
                            <p className={styles.metaLabel}>Ship to</p>
                            <strong>{order.customer.name}</strong>
                          </div>
                        </div>
                        <div className={styles.orderNumber}>
                          <p className={styles.metaLabel}>Order #</p>
                          <strong>{order.orderId}</strong>
                        </div>
                      </div>

                      {/* Status */}
                      <div className={styles.orderStatusRow}>
                        <span className={`${styles.statusPill} ${m.cls}`}>
                          <span className={styles.statusDot} style={{ backgroundColor: m.dot }} />
                          {m.label}
                        </span>
                        {order.paymentMethod === 'cod' && (
                          <span className={styles.codTag}>Cash on delivery</span>
                        )}
                      </div>

                      {/* Items */}
                      <div className={styles.orderItems}>
                        {order.items.map((item, idx) => (
                          <div key={idx} className={styles.orderItem}>
                            <div className={styles.itemThumb}>
                              {item.image ? (
                                <img src={item.image} alt={item.name} />
                              ) : (
                                <Package size={26} />
                              )}
                            </div>
                            <div className={styles.itemBody}>
                              <Link href={`/product/${item.slug || item.productId}`} className={styles.itemName}>
                                {item.name}
                              </Link>
                              <p className={styles.itemQty}>
                                Qty {item.quantity} × ₹{item.price}
                              </p>
                              <Link href={`/product/${item.slug || item.productId}`} className={styles.buyAgain}>
                                <RotateCw size={13} /> Buy it again
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Footer */}
                      {hasFooter && (
                        <div className={styles.orderFooter}>
                          {order.discountAmount > 0 && (
                            <div className={`${styles.footerRow} ${styles.footerDiscount}`}>
                              <span>Discount applied ({order.couponCode})</span>
                              <span>-₹{order.discountAmount}</span>
                            </div>
                          )}
                          <div className={styles.footerRow}>
                            <span>Shipping</span>
                            <span className={order.shippingCharges === 0 ? styles.footerFree : undefined}>
                              {order.shippingCharges === 0 ? 'Free' : `₹${order.shippingCharges}`}
                            </span>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}