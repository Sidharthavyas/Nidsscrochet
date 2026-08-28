import { motion, useReducedMotion } from 'framer-motion';
import { CalendarClock, ExternalLink, Hash, Truck } from 'lucide-react';
import {
  courierLabel,
  getOrderJourney,
  getPaymentBadge,
  HANDMADE_NOTE,
  NO_ETA_MESSAGE,
} from '../lib/orderStatus';
import styles from '../styles/OrderJourney.module.css';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * The handmade journey a customer sees for one order.
 *
 * Courier tracking is kept deliberately below and apart from the journey:
 * the seven warm stages describe what *we* are doing, the shipment strip
 * describes what the courier is doing. They never blend into each other.
 */
export default function OrderJourney({ order, showOrderId = false, variant = 'card' }) {
  const reduceMotion = useReducedMotion();
  const journey = getOrderJourney(order);
  const payment = getPaymentBadge(order);
  const shipment = order?.shipment || null;

  const courier = courierLabel(order);
  const eta = formatDate(shipment?.estimatedDeliveryDate);
  const hasShipmentBlock = Boolean(courier || shipment?.trackingNumber || eta || shipment?.trackingUrl);

  const step = (index) => (reduceMotion ? {} : {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: Math.min(index * 0.06, 0.36), duration: 0.32, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <section
      className={`${styles.journey} ${variant === 'inline' ? styles.journeyInline : ''}`}
      aria-label="Order progress"
    >
      <div className={styles.metaRow}>
        {showOrderId && order?.orderId && (
          <span className={`${styles.chip} ${styles.chipMono}`}>
            <Hash size={11} /> {order.orderId}
          </span>
        )}
        <span className={`${styles.chip} ${styles[`pay_${payment.key}`] || styles.pay_pending}`}>
          {payment.label}
        </span>
      </div>

      {journey.cancelled ? (
        <div className={styles.closedCard} data-tone="cancelled">
          <span className={styles.closedIcon} aria-hidden="true">{journey.cancelledMeta.icon}</span>
          <div>
            <strong>{journey.cancelledMeta.title}</strong>
            <p>{journey.cancelledMeta.description}</p>
          </div>
        </div>
      ) : journey.awaitingPayment ? (
        <div className={styles.closedCard} data-tone="pending">
          <span className={styles.closedIcon} aria-hidden="true">⏳</span>
          <div>
            <strong>Waiting on payment</strong>
            <p>We’ll start on your piece as soon as the payment is confirmed.</p>
          </div>
        </div>
      ) : (
        <>
          <p className={styles.note}>{HANDMADE_NOTE}</p>

          <ol className={styles.timeline}>
            {journey.stages.map((stage, index) => {
              const state =
                index < journey.currentIndex ? 'done' : index === journey.currentIndex ? 'current' : 'upcoming';
              return (
                <motion.li
                  key={stage.key}
                  className={styles.step}
                  data-state={state}
                  aria-current={state === 'current' ? 'step' : undefined}
                  {...step(index)}
                >
                  <span className={styles.marker} aria-hidden="true">
                    <span className={styles.markerGlyph}>{stage.icon}</span>
                  </span>
                  <span className={styles.stepBody}>
                    <span className={styles.stepTitle}>{stage.title}</span>
                    {state === 'current' && <span className={styles.stepCopy}>{stage.description}</span>}
                  </span>
                </motion.li>
              );
            })}
          </ol>

          {journey.current && (
            <p className={styles.currentLine}>
              <span aria-hidden="true">{journey.current.icon}</span> {journey.current.description}
            </p>
          )}
        </>
      )}

      {hasShipmentBlock && !journey.cancelled && (
        <div className={styles.shipment}>
          <div className={styles.shipmentGrid}>
            <div className={styles.shipmentItem}>
              <span className={styles.shipmentLabel}><CalendarClock size={12} /> Estimated delivery</span>
              <strong className={eta ? undefined : styles.shipmentSoft}>{eta || NO_ETA_MESSAGE}</strong>
            </div>
            {courier && (
              <div className={styles.shipmentItem}>
                <span className={styles.shipmentLabel}><Truck size={12} /> Courier</span>
                <strong>{courier}</strong>
              </div>
            )}
            {shipment?.trackingNumber && (
              <div className={styles.shipmentItem}>
                <span className={styles.shipmentLabel}><Hash size={12} /> Tracking number</span>
                <strong className={styles.mono}>{shipment.trackingNumber}</strong>
              </div>
            )}
          </div>

          {shipment?.trackingUrl && (
            <a
              className={styles.trackBtn}
              href={shipment.trackingUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              Track shipment <ExternalLink size={14} />
            </a>
          )}
        </div>
      )}
    </section>
  );
}