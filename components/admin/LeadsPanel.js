// components/admin/LeadsPanel.js
// ---------------------------------------------------------------------------
// WhatsApp leads CRM (admin only). Each enquiry received on WhatsApp is
// registered here by hand — a website tap is NOT a conversation. A reference
// code from the message ("Website ref NC-7F3KQ2") pulls in the page, button,
// product and source of the website tap; without one, the source is Unknown
// unless set manually.
//
// Money is kept apart on purpose: quoted amount ≠ order value ≠ money
// received. "Received" is the sum of recorded payments, never typed in.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageCircle, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminLeads.module.css';
import { LEAD_STATUSES, LEAD_STATUS_LABELS, PAYMENT_METHODS } from '../../lib/leadMetrics';

const SOURCE_OPTIONS = [
  { group: 'ai', name: 'ChatGPT' },
  { group: 'ai', name: 'Gemini' },
  { group: 'search', name: 'Google' },
  { group: 'social', name: 'Instagram' },
  { group: 'social', name: 'Facebook' },
  { group: 'social', name: 'WhatsApp (shared link)' },
  { group: 'direct', name: 'Direct' },
  { group: 'other', name: 'Referral / word of mouth' },
  { group: 'other', name: 'Other' },
  { group: 'unknown', name: 'Unknown' },
];
const SOURCE_GROUP_LABELS = {
  ai: 'AI assistants', search: 'Search', social: 'Social', direct: 'Direct', other: 'Other', unknown: 'Unknown',
};
const METHOD_LABELS = { upi: 'UPI', bank_transfer: 'Bank transfer', cash: 'Cash', razorpay: 'Razorpay', other: 'Other' };
const KIND_LABELS = { advance: 'Advance', payment: 'Payment', refund: 'Refund' };

const todayIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const inr = (value) => (value === null || value === undefined ? '—' : `₹${Number(value).toLocaleString('en-IN')}`);
const pct = (value) => (value === null || value === undefined ? 'Insufficient data' : `${value}%`);
const day = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');
const toInput = (value) => (value ? new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 10) : '');

function sourceOf(lead) {
  const a = lead?.attribution || {};
  return a.manualSource || a.firstTouch || { group: 'unknown', name: 'Unknown' };
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    cache: 'no-store',
  });
  let data;
  try {
    data = await response.json();
  } catch {
    data = { success: false, message: `Server returned ${response.status}` };
  }
  if (!response.ok || !data.success) throw new Error(data.message || 'Request failed');
  return data.data;
}

const EMPTY_FORM = {
  name: '', phone: '', country: '', refCode: '', productSlug: '', description: '', enquiryAt: '',
  status: 'new', quotedAmount: '', orderValue: '', source: '', followUpAt: '', notes: '',
};

function NewLeadForm({ products, onClose, onSaved }) {
  const [form, setForm] = useState({ ...EMPTY_FORM, enquiryAt: todayIst() });
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const checkCode = async () => {
    setPreview(null);
    setError('');
    if (!form.refCode.trim()) return;
    try {
      const data = await api(`/api/admin/leads/ref-lookup?code=${encodeURIComponent(form.refCode.trim())}`);
      setPreview(data);
      setForm((prev) => ({ ...prev, refCode: data.code, productSlug: prev.productSlug || data.productSlug || '' }));
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const source = SOURCE_OPTIONS.find((option) => `${option.group}|${option.name}` === form.source);
    try {
      const data = await api('/api/admin/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          country: form.country || null,
          refCode: form.refCode || null,
          productSlug: form.productSlug || null,
          description: form.description,
          enquiryAt: form.enquiryAt || null,
          status: form.status,
          quotedAmount: form.quotedAmount,
          orderValue: form.orderValue,
          manualSource: source || null,
          followUpAt: form.followUpAt || null,
          notes: form.notes,
        }),
      });
      onSaved(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="New lead">
      <form className={styles.sheet} onSubmit={submit}>
        <header className={styles.sheetHeader}>
          <h2>New WhatsApp enquiry</h2>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <p className={styles.hint}>Register an enquiry once a customer has actually messaged. A tap on the website is not counted as a conversation.</p>

        <div className={styles.grid2}>
          <label>Customer name *<input required value={form.name} onChange={set('name')} maxLength={120} /></label>
          <label>Phone *<input required value={form.phone} onChange={set('phone')} placeholder="98765 43210 or +1 415…" maxLength={24} /></label>
        </div>

        <label>
          Website reference (if the message has one)
          <span className={styles.inline}>
            <input value={form.refCode} onChange={set('refCode')} placeholder="NC-7F3KQ2" maxLength={12} />
            <button type="button" className={adminStyles.secondaryAction} onClick={checkCode}>Check</button>
          </span>
        </label>
        {preview && (
          <div className={styles.preview}>
            Tapped <strong>{preview.attribution.cta || 'unlabelled'}</strong> on <code>{preview.attribution.pagePath}</code>
            {preview.productName ? <> ({preview.productName})</> : null} · {day(preview.attribution.clickedAt)}
            <br />First found us via <strong>{preview.attribution.firstTouch.name}</strong>, this visit via <strong>{preview.attribution.lastTouch.name}</strong>
            {preview.attribution.country ? <> · {preview.attribution.country}</> : null}
            {preview.linked && <><br /><strong>Already linked to another lead.</strong></>}
          </div>
        )}

        <div className={styles.grid2}>
          <label>
            Product
            <select value={form.productSlug} onChange={set('productSlug')}>
              <option value="">Not specific / custom</option>
              {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}
            </select>
          </label>
          <label>Enquiry date<input type="date" value={form.enquiryAt} onChange={set('enquiryAt')} max={todayIst()} /></label>
        </div>
        <label>What they asked for<input value={form.description} onChange={set('description')} maxLength={500} placeholder="e.g. 3 sunflower keychains in yellow, for 20 Dec" /></label>

        <div className={styles.grid3}>
          <label>
            Status
            <select value={form.status} onChange={set('status')}>
              {LEAD_STATUSES.map((status) => <option key={status} value={status}>{LEAD_STATUS_LABELS[status]}</option>)}
            </select>
          </label>
          <label>Quoted (₹)<input inputMode="decimal" value={form.quotedAmount} onChange={set('quotedAmount')} /></label>
          <label>Order value (₹)<input inputMode="decimal" value={form.orderValue} onChange={set('orderValue')} /></label>
        </div>

        <div className={styles.grid3}>
          <label>
            Source (if no reference)
            <select value={form.source} onChange={set('source')}>
              <option value="">{form.refCode ? 'From the reference' : 'Unknown'}</option>
              {SOURCE_OPTIONS.map((option) => (
                <option key={`${option.group}|${option.name}`} value={`${option.group}|${option.name}`}>{option.name}</option>
              ))}
            </select>
          </label>
          <label>Country (2 letters)<input value={form.country} onChange={set('country')} maxLength={2} placeholder="IN" /></label>
          <label>Follow up on<input type="date" value={form.followUpAt} onChange={set('followUpAt')} /></label>
        </div>
        <label>Private notes<textarea rows={3} value={form.notes} onChange={set('notes')} maxLength={2000} /></label>

        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" className={adminStyles.secondaryAction} onClick={onClose}>Cancel</button>
          <button type="submit" className={styles.primaryButton} disabled={saving}>
            {saving ? 'Saving…' : 'Save lead'}
          </button>
        </div>
      </form>
    </div>
  );
}

function LeadDetail({ id, products, onClose, onChanged, onMessage }) {
  const [lead, setLead] = useState(null);
  const [error, setError] = useState('');
  const [payment, setPayment] = useState({ kind: 'advance', amount: '', receivedAt: todayIst(), method: 'upi', reference: '' });
  const [orderLink, setOrderLink] = useState('');
  const [refCode, setRefCode] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api(`/api/admin/leads/${id}`);
      setLead(data);
      setOrderLink(data.linkedOrderId || '');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const patch = async (changes, message = 'Lead updated') => {
    setError('');
    try {
      const data = await api(`/api/admin/leads/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
      setLead(data);
      onChanged();
      onMessage?.(message);
    } catch (err) {
      setError(err.message);
    }
  };

  const addPayment = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api(`/api/admin/leads/${id}/payments`, { method: 'POST', body: JSON.stringify(payment) });
      setPayment((prev) => ({ ...prev, amount: '', reference: '' }));
      await load();
      onChanged();
      onMessage?.('Payment recorded');
    } catch (err) {
      setError(err.message);
    }
  };

  const removePayment = async (paymentId) => {
    if (!window.confirm('Remove this payment entry?')) return;
    try {
      await api(`/api/admin/leads/${id}/payments?paymentId=${paymentId}`, { method: 'DELETE' });
      await load();
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  };

  const eraseCustomer = async () => {
    if (!window.confirm('Erase this customer’s name, phone, country and all notes on their enquiries? Amounts and dates are kept for accounts. This cannot be undone.')) return;
    try {
      await api(`/api/admin/customers/${lead.customer._id}`, { method: 'POST', body: JSON.stringify({ action: 'erase' }) });
      await load();
      onChanged();
      onMessage?.('Customer details erased');
    } catch (err) {
      setError(err.message);
    }
  };

  const editCustomer = async () => {
    const name = window.prompt('Customer name', lead.customer.name);
    if (name === null) return;
    const phone = window.prompt('Phone (with + and country code outside India)', lead.customer.phone || '');
    if (phone === null) return;
    try {
      await api(`/api/admin/customers/${lead.customer._id}`, { method: 'PATCH', body: JSON.stringify({ name, phone }) });
      await load();
      onChanged();
      onMessage?.('Customer updated');
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteLead = async () => {
    if (!window.confirm('Delete this enquiry and its payment entries? This cannot be undone.')) return;
    try {
      await api(`/api/admin/leads/${id}`, { method: 'DELETE' });
      onChanged();
      onClose();
      onMessage?.('Lead deleted');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!lead) {
    return (
      <div className={styles.overlay}><div className={styles.sheet}>{error || 'Loading…'}
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button></div></div>
    );
  }

  const a = lead.attribution || {};
  const source = sourceOf(lead);
  const erased = Boolean(lead.customer?.erasedAt);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Lead details">
      <div className={styles.sheet}>
        <header className={styles.sheetHeader}>
          <div>
            <h2>{lead.customer?.name || 'Customer'}</h2>
            <p className={styles.muted}>
              {lead.customer?.phone ? (
                <a href={`https://wa.me/${lead.customer.phone.replace('+', '')}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={13} /> {lead.customer.phone}
                </a>
              ) : 'No phone (erased)'}
              {lead.otherLeads > 0 && <> · {lead.otherLeads} other enquir{lead.otherLeads === 1 ? 'y' : 'ies'}</>}
            </p>
          </div>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <section className={styles.block}>
          <h3>Status</h3>
          <div className={styles.grid3}>
            <label>
              Current status
              <select value={lead.status} onChange={(event) => patch({ status: event.target.value }, 'Status updated')}>
                {LEAD_STATUSES.map((status) => <option key={status} value={status}>{LEAD_STATUS_LABELS[status]}</option>)}
              </select>
            </label>
            <label>
              Follow up on
              <input type="date" defaultValue={toInput(lead.followUpAt)} onBlur={(event) => patch({ followUpAt: event.target.value || null })} />
            </label>
            <label>
              Product
              <select value={lead.productSlug || ''} onChange={(event) => patch({ productSlug: event.target.value })}>
                <option value="">Not specific / custom</option>
                {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}
              </select>
            </label>
          </div>
          <p className={styles.timeline}>
            {(lead.statusHistory || []).map((entry, index) => (
              <span key={`${entry.status}-${index}`}>{LEAD_STATUS_LABELS[entry.status]} <small>{day(entry.at)}</small></span>
            ))}
          </p>
          {lead.status === 'lost' && (
            <label>Why lost<input defaultValue={lead.lostReason} maxLength={200} onBlur={(event) => patch({ lostReason: event.target.value })} /></label>
          )}
        </section>

        <section className={styles.block}>
          <h3>Money</h3>
          <div className={styles.grid2}>
            <label>Quoted (₹)<input inputMode="decimal" defaultValue={lead.quotedAmount ?? ''} onBlur={(event) => patch({ quotedAmount: event.target.value })} /></label>
            <label>Agreed order value (₹)<input inputMode="decimal" defaultValue={lead.orderValue ?? ''} onBlur={(event) => patch({ orderValue: event.target.value })} /></label>
          </div>
          <dl className={styles.money}>
            <div><dt>Advance</dt><dd>{inr(lead.money.advance)}</dd></div>
            <div><dt>Received (net)</dt><dd>{inr(lead.money.received)}</dd></div>
            <div><dt>Refunded</dt><dd>{inr(lead.money.refunded)}</dd></div>
            <div><dt>Outstanding</dt><dd>{lead.money.outstanding === null ? 'Set an order value' : inr(lead.money.outstanding)}</dd></div>
          </dl>
          {lead.payments.length > 0 && (
            <ul className={styles.payments}>
              {lead.payments.map((row) => (
                <li key={row._id}>
                  <span>{KIND_LABELS[row.kind]} · {inr(row.amount)} · {METHOD_LABELS[row.method] || row.method} · {day(row.receivedAt)}{row.reference ? ` · ${row.reference}` : ''}</span>
                  <button type="button" className={styles.iconButton} onClick={() => removePayment(row._id)} aria-label="Remove payment"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          )}
          <form className={styles.paymentForm} onSubmit={addPayment}>
            <select value={payment.kind} onChange={(e) => setPayment({ ...payment, kind: e.target.value })}>
              {Object.entries(KIND_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <input inputMode="decimal" placeholder="Amount ₹" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} required />
            <input type="date" value={payment.receivedAt} max={todayIst()} onChange={(e) => setPayment({ ...payment, receivedAt: e.target.value })} />
            <select value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value })}>
              {PAYMENT_METHODS.map((method) => <option key={method} value={method}>{METHOD_LABELS[method]}</option>)}
            </select>
            <input placeholder="UPI / transaction ref" value={payment.reference} maxLength={100} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} />
            <button type="submit" className={adminStyles.secondaryAction}><Plus size={14} /> Record</button>
          </form>
          <p className={styles.hint}>Marking a lead Converted does not record any payment. Add each advance or payment as it arrives.</p>
        </section>

        <section className={styles.block}>
          <h3>Where they came from</h3>
          <p>
            Reporting source: <strong>{source.name}</strong> <small>({a.manualSource ? 'set manually' : a.method === 'ref_code' ? 'from website reference' : 'unknown'})</small>
          </p>
          {a.method === 'ref_code' && (
            <p className={styles.muted}>
              Ref {lead.refCode} · first touch {a.firstTouch?.name || 'Unknown'} · last touch {a.lastTouch?.name || 'Unknown'} ·
              {' '}{a.cta || 'unlabelled'} on <code>{a.pagePath}</code>{a.country ? ` · ${a.country}` : ''} · tapped {day(a.clickedAt)}
            </p>
          )}
          <div className={styles.grid2}>
            <label>
              Correct the source
              <select
                value={a.manualSource ? `${a.manualSource.group}|${a.manualSource.name}` : ''}
                onChange={(event) => {
                  const option = SOURCE_OPTIONS.find((o) => `${o.group}|${o.name}` === event.target.value);
                  patch({ manualSource: option || null }, 'Source updated');
                }}
              >
                <option value="">{a.method === 'ref_code' ? 'Use the website reference' : 'Unknown'}</option>
                {SOURCE_OPTIONS.map((o) => <option key={`${o.group}|${o.name}`} value={`${o.group}|${o.name}`}>{o.name}</option>)}
              </select>
            </label>
            {!lead.refCode && (
              <label>
                Add a website reference
                <span className={styles.inline}>
                  <input value={refCode} onChange={(e) => setRefCode(e.target.value)} placeholder="NC-7F3KQ2" maxLength={12} />
                  <button type="button" className={adminStyles.secondaryAction} onClick={() => patch({ refCode }, 'Reference linked')}>Link</button>
                </span>
              </label>
            )}
          </div>
        </section>

        <section className={styles.block}>
          <h3>Website order</h3>
          <span className={styles.inline}>
            <input value={orderLink} onChange={(e) => setOrderLink(e.target.value)} placeholder="Website order ID (optional)" maxLength={100} />
            <button
              type="button"
              className={adminStyles.secondaryAction}
              disabled={!orderLink && !lead.linkedOrderId}
              onClick={() => patch({ linkedOrderId: orderLink }, orderLink ? 'Order linked' : 'Order unlinked')}
            >
              {!orderLink && lead.linkedOrderId ? 'Unlink' : 'Link order'}
            </button>
          </span>
          <p className={styles.hint}>Only for enquiries that were paid through the website checkout. One order can be linked to one lead.</p>
        </section>

        <section className={styles.block}>
          <h3>Notes</h3>
          <label>What they asked for<input defaultValue={lead.description} maxLength={500} onBlur={(e) => patch({ description: e.target.value })} /></label>
          <label>Private notes<textarea rows={3} defaultValue={lead.notes} maxLength={2000} onBlur={(e) => patch({ notes: e.target.value })} /></label>
        </section>

        {error && <p className={styles.error} role="alert">{error}</p>}

        <footer className={styles.dangerZone}>
          {!erased && <button type="button" className={adminStyles.secondaryAction} onClick={editCustomer}>Correct customer details</button>}
          {!erased && <button type="button" className={styles.dangerButton} onClick={eraseCustomer}>Erase customer (privacy request)</button>}
          <button type="button" className={styles.dangerButton} onClick={deleteLead}><Trash2 size={14} /> Delete this enquiry</button>
        </footer>
      </div>
    </div>
  );
}

export default function LeadsPanel({ products = [], onMessage: setMessage }) {
  // The dashboard's toast takes { type, text }; success messages clear themselves.
  const onMessage = useCallback((text, type = 'success') => {
    setMessage?.({ type, text });
    if (type === 'success') window.setTimeout(() => setMessage?.({ type: '', text: '' }), 3000);
  }, [setMessage]);
  const [filters, setFilters] = useState({ status: '', source: '', from: '', to: '', q: '', followUp: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(null);

  const productOptions = useMemo(
    () => products
      .filter((product) => product.slug)
      .map((product) => ({ slug: product.slug, name: product.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [products]
  );
  const productName = useMemo(() => new Map(productOptions.map((p) => [p.slug, p.name])), [productOptions]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page) });
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
    try {
      setData(await api(`/api/admin/leads?${params}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (field) => (event) => { setFilters((prev) => ({ ...prev, [field]: event.target.value })); setPage(1); };
  const s = data?.summary;

  const quickStatus = async (lead, status) => {
    try {
      await api(`/api/admin/leads/${lead._id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className={adminStyles.workspacePanel}>
      <div className={adminStyles.workspaceHeader}>
        <div>
          <span className={adminStyles.sectionEyebrow}>WhatsApp leads</span>
          <h1>Enquiries &amp; conversions</h1>
          <p>Every real WhatsApp conversation, from first message to money received. Only you can see this tab.</p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={adminStyles.secondaryAction} onClick={load} disabled={loading}><RefreshCw size={15} /> Refresh</button>
          <button type="button" className={adminStyles.secondaryAction} onClick={() => setCreating(true)}><Plus size={15} /> New lead</button>
        </div>
      </div>

      <div className={styles.filters}>
        <label className={styles.search}><Search size={14} /><input placeholder="Name, phone or NC- code" value={filters.q} onChange={setFilter('q')} /></label>
        <select value={filters.status} onChange={setFilter('status')} aria-label="Status">
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((status) => <option key={status} value={status}>{LEAD_STATUS_LABELS[status]}</option>)}
        </select>
        <select value={filters.source} onChange={setFilter('source')} aria-label="Source">
          <option value="">All sources</option>
          {Object.entries(SOURCE_GROUP_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <label className={styles.dateFilter}>From<input type="date" value={filters.from} onChange={setFilter('from')} /></label>
        <label className={styles.dateFilter}>To<input type="date" value={filters.to} onChange={setFilter('to')} /></label>
        <label className={styles.check}>
          <input type="checkbox" checked={filters.followUp === 'due'} onChange={(e) => { setFilters((p) => ({ ...p, followUp: e.target.checked ? 'due' : '' })); setPage(1); }} />
          Follow-ups due
        </label>
      </div>

      {s && (
        <>
          <div className={styles.kpis}>
            {[
              ['Leads (conversations)', s.leads, 'Enquiries registered here, by enquiry date'],
              ['Customers', s.customers, `${s.repeatCustomers} with more than one enquiry`],
              ['Qualified', s.qualified, pct(s.rates.qualified)],
              ['Quoted', s.quoted, inr(s.quotedValue) + ' quoted'],
              ['Converted', s.converted, pct(s.rates.converted) + ' of leads'],
              ['Lost', s.lost, pct(s.rates.lost) + ' of leads'],
              ['Order value booked', inr(s.bookedValue), 'Agreed value of converted leads'],
              ['Received', inr(s.received), 'Recorded payments − refunds'],
              ['Outstanding', inr(s.outstanding), 'Booked − received (converted leads)'],
              ['Days to convert', s.avgDaysToConvert ?? '—', s.avgDaysToConvert === null ? 'Insufficient data' : 'Average, enquiry → converted'],
            ].map(([label, value, note]) => (
              <div key={label} className={styles.kpi}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
            ))}
          </div>

          {data.bySource.length > 0 && (
            <div className={styles.tableWrap}>
              <table className={`${styles.table} ${styles.stack}`}>
                <thead><tr><th>Source (manual, else first touch)</th><th>Leads</th><th>Converted</th><th>Rate</th><th>Booked</th><th>Received</th></tr></thead>
                <tbody>
                  {data.bySource.map((row) => (
                    <tr key={`${row.group}|${row.name}`}>
                      <td>{row.name} <small>{SOURCE_GROUP_LABELS[row.group]}</small></td>
                      <td data-label="Leads">{row.leads}</td><td data-label="Converted">{row.converted}</td><td data-label="Rate">{pct(row.conversionRate)}</td>
                      <td data-label="Booked">{inr(row.bookedValue)}</td><td data-label="Received">{inr(row.received)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.list}>
        {data?.leads?.length === 0 && (
          <p className={styles.empty}>No enquiries yet{Object.values(filters).some(Boolean) ? ' for these filters' : ''}. Use “New lead” when a customer messages on WhatsApp.</p>
        )}
        {data?.leads?.map((lead) => {
          const source = sourceOf(lead);
          return (
            <article key={lead._id} className={styles.row}>
              <button type="button" className={styles.rowMain} onClick={() => setOpenId(lead._id)}>
                <strong>{lead.customer?.name || 'Customer'}</strong>
                <span className={styles.muted}>
                  {day(lead.enquiryAt)} · {lead.productSlug ? productName.get(lead.productSlug) || lead.productSlug : 'Custom / general'} · {source.name}
                  {lead.refCode ? ' · ref' : ''}
                </span>
                {lead.description && <span className={styles.desc}>{lead.description}</span>}
              </button>
              <div className={styles.rowSide}>
                <select value={lead.status} data-status={lead.status} onChange={(e) => quickStatus(lead, e.target.value)} aria-label="Status">
                  {LEAD_STATUSES.map((status) => <option key={status} value={status}>{LEAD_STATUS_LABELS[status]}</option>)}
                </select>
                <span className={styles.moneyLine}>
                  {lead.orderValue !== null && lead.orderValue !== undefined ? `${inr(lead.orderValue)} · ${inr(lead.money.received)} received` : lead.quotedAmount ? `Quoted ${inr(lead.quotedAmount)}` : ''}
                </span>
                {lead.followUpAt && <span className={styles.followUp} data-due={new Date(lead.followUpAt) <= new Date()}>Follow up {day(lead.followUpAt)}</span>}
              </div>
            </article>
          );
        })}
      </div>

      {data && data.pages > 1 && (
        <div className={styles.pager}>
          <button type="button" className={adminStyles.secondaryAction} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {data.pages} · {data.total} leads</span>
          <button type="button" className={adminStyles.secondaryAction} disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {creating && (
        <NewLeadForm
          products={productOptions}
          onClose={() => setCreating(false)}
          onSaved={(result) => {
            setCreating(false);
            onMessage?.(result.existingCustomer ? 'Lead saved to an existing customer' : 'Lead saved');
            load();
          }}
        />
      )}
      {openId && (
        <LeadDetail id={openId} products={productOptions} onClose={() => setOpenId(null)} onChanged={load} onMessage={onMessage} />
      )}
    </section>
  );
}
