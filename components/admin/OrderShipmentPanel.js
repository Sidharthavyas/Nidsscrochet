import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw, Save, Truck } from 'lucide-react';
import {
  COURIERS,
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_LABELS,
} from '../../lib/orderStatus';
import styles from '../../styles/AdminShipment.module.css';

function toDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatStamp(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function draftFrom(order) {
  const shipment = order?.shipment || {};
  return {
    courier: shipment.courier || '',
    courierName: shipment.courierName || '',
    trackingNumber: shipment.trackingNumber || '',
    trackingUrl: shipment.trackingUrl || '',
    shipmentStatus: shipment.shipmentStatus || 'not_shipped',
    estimatedDeliveryDate: toDateInput(shipment.estimatedDeliveryDate),
  };
}

/**
 * Lives inside the existing order card — not a separate shipping dashboard.
 * Manual entry always works; Sync is only offered for couriers this deployment
 * actually holds credentials for.
 */
export default function OrderShipmentPanel({ order, courierOptions, onUpdated, onMessage }) {
  const [draft, setDraft] = useState(() => draftFrom(order));
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Re-seed the form only when the order identity or a server-side shipment
  // change lands. Depending on `order` itself would wipe half-typed input on
  // every parent re-render.
  useEffect(() => {
    setDraft(draftFrom(order));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?._id, order?.shipment?.lastTrackingSync, order?.shipment?.shipmentStatus]);

  const couriers = courierOptions?.length ? courierOptions : COURIERS.map((c) => ({ ...c, apiEnabled: false }));
  const selected = useMemo(
    () => couriers.find((courier) => courier.value === draft.courier) || null,
    [couriers, draft.courier]
  );

  const canSync = Boolean(selected?.apiEnabled && order?.shipment?.trackingNumber && order?.shipment?.courier);
  const events = Array.isArray(order?.shipment?.trackingEvents) ? order.shipment.trackingEvents : [];

  const setField = (field) => (event) => setDraft((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/orders/shipment', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order._id, ...draft }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save shipment details');
      onUpdated?.(data.data);
      onMessage?.({ type: 'success', text: 'Shipment details saved.' });
    } catch (error) {
      onMessage?.({ type: 'error', text: error.message || 'Could not save shipment details' });
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/orders/shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order._id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not reach the courier');
      onUpdated?.(data.data);
      onMessage?.({ type: 'success', text: 'Tracking synced.' });
    } catch (error) {
      onMessage?.({ type: 'error', text: error.message || 'Could not reach the courier' });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className={styles.panel}>
      <div className={styles.heading}>
        <Truck size={15} />
        <strong>Shipment</strong>
        <span className={styles.syncStamp}>Last synced {formatStamp(order?.shipment?.lastTrackingSync)}</span>
      </div>

      <div className={styles.grid}>
        <label className={styles.field}>
          <span>Courier</span>
          <select value={draft.courier} onChange={setField('courier')}>
            <option value="">Not assigned</option>
            {couriers.map((courier) => (
              <option key={courier.value} value={courier.value}>
                {courier.label}{courier.apiEnabled ? ' · auto' : ''}
              </option>
            ))}
          </select>
        </label>

        {draft.courier === 'other' && (
          <label className={styles.field}>
            <span>Courier name</span>
            <input
              type="text"
              value={draft.courierName}
              onChange={setField('courierName')}
              placeholder="e.g. Local delivery partner"
              maxLength={80}
            />
          </label>
        )}

        <label className={styles.field}>
          <span>Tracking / AWB</span>
          <input
            type="text"
            value={draft.trackingNumber}
            onChange={setField('trackingNumber')}
            placeholder="Courier consignment number"
            maxLength={64}
          />
        </label>

        <label className={styles.field}>
          <span>Shipment status</span>
          <select value={draft.shipmentStatus} onChange={setField('shipmentStatus')}>
            {SHIPMENT_STATUSES.map((status) => (
              <option key={status} value={status}>{SHIPMENT_STATUS_LABELS[status]}</option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Estimated delivery</span>
          <input type="date" value={draft.estimatedDeliveryDate} onChange={setField('estimatedDeliveryDate')} />
        </label>

        <label className={`${styles.field} ${styles.fieldWide}`}>
          <span>Tracking URL</span>
          <input
            type="url"
            value={draft.trackingUrl}
            onChange={setField('trackingUrl')}
            placeholder="Left blank, we use the courier's own tracking page where one exists"
            maxLength={2048}
          />
        </label>
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={handleSave} disabled={saving}>
          <Save size={14} /> {saving ? 'Saving…' : 'Save shipment'}
        </button>
        <button
          type="button"
          className={styles.ghost}
          onClick={handleSync}
          disabled={!canSync || syncing}
          title={canSync ? 'Fetch the latest scans from the courier' : 'Automatic tracking is not available for this courier — update the status by hand'}
        >
          <RefreshCw size={14} /> {syncing ? 'Syncing…' : 'Sync tracking'}
        </button>
            {order?.shipment?.trackingUrl && (
          <a
            className={styles.ghost}
            href={order.shipment.trackingUrl}
            target="_blank"
            rel="noopener noreferrer nofollow">
          
            Open tracking <ExternalLink size={13} />
          </a>
        )}
        {!canSync && draft.courier && (
          <span className={styles.hint}>Manual tracking — this courier has no connected API.</span>
        )}
      </div>

      {events.length > 0 && (
        <ul className={styles.events}>
          {events.slice(0, 4).map((event, index) => (
            <li key={`${event.occurredAt || index}-${index}`}>
              <strong>{event.status || 'Update'}</strong>
              <span>{event.description}</span>
              <small>
                {[event.location, event.occurredAt ? formatStamp(event.occurredAt) : ''].filter(Boolean).join(' · ')}
              </small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}