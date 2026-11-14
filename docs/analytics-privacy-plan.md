# Analytics & WhatsApp leads — privacy-first implementation plan

Status: **implemented in code (13 Nov 2026), not deployed.** Needs review by an
Indian privacy/legal professional (section 11) before it goes live. Nothing in
this document is legal advice or a legal certification.

Implementation notes:
- Analytics event retention stays at the existing 400-day TTL (about 13 months);
  changing a TTL index in place would need a manual index rebuild.
- MFA is not available with the current env-var admin login; adding it (e.g.
  TOTP) would be new infrastructure and is left as a recommendation.
- Reconciliation: `MONGODB_URI=... node scripts/reconcile-analytics.mjs 30`.


> **Update 14 Nov 2026 — removed:** the WhatsApp reference code, the Leads CRM
> (Customer / Lead / Payment) and every number derived from it. Entering each
> WhatsApp chat by hand was not practical, so the website no longer stores any
> names, phone numbers or enquiry details. Sections 3–4, the lead rows in 7–10
> and questions 3, 6 and 7 below no longer apply. WhatsApp is measured as taps
> only (by button, page, product and source). Existing empty `leads`,
> `customers` and `leadpayments` collections in MongoDB can be dropped manually.

---

## 1. Legal and privacy position (as checked on 13 Nov 2026)

| Law | What is in force today | What it means here |
|---|---|---|
| **DPDP Act 2023 + DPDP Rules 2025** (Rules notified 13 Nov 2025, G.S.R. 846(E)) | Phase 1 (Nov 2025): definitions, Data Protection Board. Phase 2 (~13–14 Nov 2026): consent-manager registration (Rule 4). **Phase 3 (~13 May 2027): the core duties** — notice, consent (s.5–6), legitimate uses (s.7), security, breach notice, erasure (s.8), children (s.9), Rules 3, 5–16, 22–23. | The obligations that matter to this site are **not yet in force**, but start in ~6 months. This plan designs to the Phase 3 standard now so nothing has to be rebuilt in May 2027. Exact dates differ by a day between sources — check the Gazette. |
| **IT Act 2000, s.43A + SPDI Rules 2011** | In force until DPDP s.44(2) commences (~13 May 2027). | SPDI covers passwords, financial information (bank/card/payment instrument details), health etc. Names and phone numbers are not SPDI. We store no card/UPI/bank details (Razorpay holds them). Reasonable security practices still apply. |
| **GDPR (EU visitors)** | In force. | ~40 EU visitors in 90 days. Analytics on EU visitors arguably triggers GDPR Art. 3(2)(b). The consent-first design below is what GDPR expects anyway. |
| **Consumer Protection (E-Commerce) Rules 2020** | In force. | Seller name, address, grievance officer and (once registered) GSTIN must be displayed. Policy pages need updating after GST registration. |
| **CGST Act s.36 / Income-tax** | In force. | Accounts and invoices must be kept ~6–8 years (GST: 72 months from the annual-return due date). **Order and payment records cannot be erased on request during that period.** |

**Risks in the current system**

1. Visitors who reject or ignore the banner still get a per-event random ID plus page, city, device and source. The privacy policy discloses this, but it is event-level data, not an aggregate.
2. The same bug inflates visitor, session and WhatsApp-clicker counts since 26 Oct 2026 (audit finding).
3. Consent is only stored in the browser. There is no server-side record of when consent was given or withdrawn (DPDP s.6(10) puts the burden of proof on the business from May 2027).
4. Withdrawal stops future tracking, but past pseudonymous events stay until the 400-day TTL.
5. WhatsApp enquiries (names, phone numbers, prices) currently live only in WhatsApp — there is nothing to secure, but also nothing to reconcile.
6. A single shared admin login means audit logs can record *that* the admin account acted, not *which person*.

---

## 2. Consent and visitor-identification design

### Before consent (rejected, ignored or never chosen — all treated the same)

**Recommended (needs legal sign-off — see question Q1):** no identifiers at all.
Instead of one database row per event, the server **increments an aggregate counter**:

```
AnalyticsDailyCount  { day (IST), metric, path, productSlug, categorySlug, cta, country } → count
```

- No visitor ID, no session ID, no city, no device, no referrer, no timestamp finer than the day.
- Counts cannot be linked to a person or to each other.
- Metrics: `page_view`, `product_view`, `collection_view`, `whatsapp_click`, `instagram_click`, `call_click`.
- Nothing written to cookies, localStorage or sessionStorage for analytics.

**Fallback if the reviewer prefers it:** collect nothing at all before consent (one-line switch).

### After consent

- Random 128-bit **analytics ID** in a first-party `HttpOnly; Secure; SameSite=Lax` cookie, 180 days (existing).
- **Session ID**: separate cookie, 30-minute sliding timeout (existing, documented).
- **First-touch source** stored alongside the analytics ID (new) and copied onto every event, so it survives return visits.
- **Last-touch source** = the source of the current session (existing behaviour), stored separately.
- Every event gets `consented: true` (new) so dashboard queries can separate measured from aggregate data.

### Consent record (server-side, new)

`ConsentRecord { analyticsId, decision: granted|withdrawn, policyVersion, bannerVersion, at }`
— written when the visitor accepts, and again when they withdraw. No IP, no user agent.

### Withdrawal

1. "Cookie settings" → Reject calls a new endpoint that **immediately expires** the analytics cookies, logs the withdrawal, and **deletes past events for that analytics ID** (pending Q5).
2. Google Analytics cookies are cleared client-side (existing).
3. Further events go to aggregate counters only.

### Banner review

The current banner already has equal Accept / Reject, no pre-ticked options, essential vs analytics
separation, a policy link, and re-opening from the footer. Changes:

- Name the purposes concretely: "which pages and products are viewed, how you found us, and which
  page you messaged us from".
- Mention the optional WhatsApp reference (see §3).
- State plainly that ordering and messaging on WhatsApp work the same whether or not you accept.
- Version the banner text (`bannerVersion`) and bump `CONSENT_VERSION` so everyone sees the new wording once.

---

## 3. WhatsApp tracking and reference codes

- Every WhatsApp link gets an explicit `data-cta` identifier: `floating_button`, `product_page_button`,
  `collection_page_button`, `bulk_orders_hero`, `bulk_orders_form`, `footer_button`, `homepage_button`,
  `order_page_button`, etc. Unlabelled links are recorded as `unlabelled` (never guessed from the URL).
- Recorded per click (consented): button ID, page path, product slug, first/last source, UTM source,
  country, device bucket, timestamp. **No message text, no phone number.**
- Not consented: only the aggregate daily count by button, page and country.

**Reference code (consented visitors only)**

- On click, the browser generates a random 6-character code (`crypto.getRandomValues`, 32-letter
  alphabet without lookalikes, ~1 billion combinations), e.g. `NC-7F3KQ2`.
- The code is appended to the pre-filled message: *"Website ref NC-7F3KQ2 (optional)"* and stored on the click event.
- It encodes nothing — not the analytics ID, phone, IP or anything else.
- If generation fails, WhatsApp opens with the normal message.
- Customers may delete it; the lead's attribution is then **Unknown**.
- Lookup is **admin-only**, matches clicks from the last **30 days**, and a code can be linked to only one lead.
- There is no public lookup endpoint, so codes cannot be guessed or enumerated from outside.

---

## 4. Leads CRM — data model

Three separate entities. A repeat customer has one Customer record and many Leads/Orders.

```
Customer  { name, phoneE164 (unique), country?, notes?, erasedAt?, createdAt, updatedAt }
Lead      { customerId, enquiryAt, description, productSlug?, refCode?,
            attribution { method: ref_code|manual|unknown, firstTouch?, lastTouch?, pagePath?, cta?, country? },
            status: new|contacted|qualified|quotation_sent|negotiating|converted|lost|follow_up,
            quotedAmount?, orderValue?, followUpAt?, linkedOrderId?, lostReason?, notes?,
            statusHistory [{ status, at }], createdAt, updatedAt }
Payment   { leadId, kind: advance|payment|refund, amount, receivedAt, method?, reference? }
AuditLog  { actor, action, entity, entityId, fieldsChanged [names only], at }
```

- **Amount received** = Σ advance + payment − Σ refund (computed, never typed).
- **Outstanding** = order value − amount received (shown only when order value exists).
- Marking a lead **Converted** does not mark anything as paid.
- No addresses, ID documents or full chat transcripts at the lead stage.
- Manual source correction is allowed and recorded as `attribution.method: manual`.

**Access and security**

- All `/api/admin/leads*` routes use the existing `verifyAdmin` (JWT, admin role, same-origin check on writes).
- Server-side validation; queries use Mongoose (no string-built queries); ObjectIds in admin routes only.
- Phone numbers and notes are never written to application logs (log only record IDs).
- Analytics exports (CSV/PDF) contain aggregates only — never names, phones or notes.
- AuditLog records create/update/delete/export/erase actions, retained 1 year.

**Correction and erasure workflow**

- Admin can edit any customer field (correction).
- "Erase customer" removes name, phone, notes and lead notes; replaces the name with `Erased customer #<id>`.
  Payment amounts, dates and linked order IDs are **kept** where tax/accounting retention applies. The action is audit-logged.

---

## 5. Test orders and revenue

- New `Order.isTest` (default false) plus `testMarkedAt` and `testMarkedBy`. Only admins can toggle it; every toggle is audit-logged.
- **No automatic rule** (₹1 orders are not auto-flagged).
- Test orders are excluded from orders, revenue, average order value, conversion, revenue-by-source and product revenue.
  They stay in the Orders tab with a "Test" badge and can be filtered.
- Revenue reporting shows separately: confirmed order value, amount received, outstanding, refunded, test-order value.
- "Revenue" is never labelled profit.

---

## 6. Internal traffic

- Admin panel → "Exclude this browser from analytics". Sets a first-party `nidss_internal=1` cookie (1 year)
  on the storefront domain. The tracker and Google Analytics skip that browser.
- A "Stop excluding" button removes the cookie.
- Scope: that browser only. It does not cover other devices or other people, and does not use IP or fingerprinting.

---

## 7. Metric definitions (dashboard + export use the same functions)

| Metric | Definition | Source | Consent-dependent | Completeness |
|---|---|---|---|---|
| Page views | consented view events + aggregate view counts | AnalyticsEvent + AnalyticsDailyCount | No | Complete (minus ad-blockers, bots) |
| Consented browsers | distinct analytics IDs with `consented: true` | AnalyticsEvent | Yes | Partial — consenters only |
| Consented sessions | distinct session IDs (30-min timeout) | AnalyticsEvent | Yes | Partial |
| Unmeasured traffic | aggregate page views not attributable to a browser | AnalyticsDailyCount | — | Shown as "not measured", never as zero engagement |
| WhatsApp clicks | consented click events + aggregate click counts | both | No | Complete for taps |
| Unique WhatsApp clickers | distinct consented IDs with ≥1 click | AnalyticsEvent | Yes | Partial |
| Leads (conversations) | leads registered in the CRM | Lead | No | Only as complete as manual entry |
| Qualified / quoted / converted / lost | leads by status reached (statusHistory) | Lead | No | Manual |
| Customers | distinct Customer records with ≥1 converted lead, plus website orders by phone | Customer, Order | No | Website orders matched by phone only |
| Orders | website orders (non-test, confirmed statuses) + converted leads, shown separately | Order, Lead | No | Complete |
| Order value booked | Σ non-test order amounts + Σ lead order values | Order, Lead | No | Complete |
| Amount received | Σ paid website orders + Σ lead payments − refunds | Order, Payment | No | Complete for recorded payments |

**Rules**

- Conversion rates are only shown where numerator and denominator come from the same population
  (e.g. converted leads ÷ leads). No rate is ever divided by the overstated visitor counts.
- Date basis: IST calendar days for events, `enquiryAt` for leads, `createdAt` for orders, `receivedAt` for payments.
- Anything not measurable shows **"Not measured" / "Unknown" / "Insufficient data"**, never 0 or an estimate.

**Historical banner** (shown on every analytics view whose range overlaps):

- Before 26 Oct 2026: earlier method (no consent banner).
- 26 Oct 2026 → deployment date: visitor, session and unique-clicker counts **overstated**. Page views and clicks are OK.
- After deployment: the new method. Old rows are not rewritten.

---

## 8. Data flow

```
 Visitor browser
   │  no consent ──► /api/analytics/track ──► AnalyticsDailyCount (day, page, button, country → count)
   │  consent    ──► /api/analytics/track ──► AnalyticsEvent (pseudonymous ID, source, page, button, ref code)
   │                 /api/analytics/consent ─► ConsentRecord (ID, decision, version, time)
   │  consent    ──► Google Analytics (pages, events — no names, phones or ref codes)
   │  always     ──► Vercel Web Analytics (cookieless page counts)
   │
   └─ taps WhatsApp ──► wa.me (Meta / WhatsApp) — message text + optional ref code
                              │
                              ▼
                     Nidhi reads chat on phone
                              │ types name, phone, ref code
                              ▼
                     Admin panel (JWT, admin only) ──► /api/admin/leads ──► Customer / Lead / Payment
                              │                                            AuditLog
                              ▼                                               ▲
                     Dashboard: aggregates only ◄── joins Lead.refCode ↔ AnalyticsEvent.refCode
                     CSV/PDF export: aggregates only (no names, phones, notes)

 Website checkout ──► Razorpay (payment) ──► Order (name, email, phone, address) ──► Resend (email)
 Hosting/storage: Vercel (US), MongoDB Atlas, Cloudinary (images), Clerk (accounts)
```

---

## 9. Database changes and migration

All **additive**. No existing field is renamed, removed or rewritten.

| Change | Type | Notes |
|---|---|---|
| `AnalyticsEvent`: `consented`, `firstSourceGroup`, `firstSource`, `utmSource`, `refCode` | new optional fields | old rows simply lack them |
| `AnalyticsEvent` index `{ refCode: 1 }` partial unique | new index | built in the background |
| `AnalyticsDailyCount` | new collection | unique index on the key fields |
| `ConsentRecord` | new collection | TTL 2 years after the last decision |
| `Order`: `isTest`, `testMarkedAt`, `testMarkedBy` | new optional fields | default false |
| `Customer`, `Lead`, `Payment`, `AuditLog` | new collections | indexes on phone, status, enquiryAt, refCode |

**Rollout:** deploy to a Vercel preview with a separate database first (or the production DB in
read-only verification), then production. **Rollback:** redeploy the previous commit. Old code ignores
the new fields and collections, and no data is lost either way.

---

## 10. Retention and deletion

| Data | Keep for | Then |
|---|---|---|
| AnalyticsEvent (pseudonymous) | 400 days (TTL, about 13 months); deleted at once on withdrawal | auto-deleted |
| AnalyticsDailyCount (anonymous) | indefinitely | — |
| ConsentRecord | 2 years after the last decision | auto-deleted |
| Leads never converted | 12 months after the last update | auto-erased (contact details removed) |
| Customers / leads with orders or payments | as long as tax/accounting law requires (~8 years) | contact details erased on request where the law allows; amounts kept |
| AuditLog | 1 year | auto-deleted |
| Website orders | unchanged (tax records) | — |

---

## 11. Questions for an Indian privacy/legal professional

1. **Pre-consent counting:** are anonymous daily aggregate counts (page, button, country, no identifiers) acceptable without consent, or should nothing be collected?
2. **Is a cookie consent banner legally required in India?** The DPDP Act has no cookie-specific rule. Are pseudonymous analytics IDs "personal data", and does s.6 consent apply? (Kept regardless, for GDPR visitors and trust.)
3. **Leads basis:** can customers' WhatsApp enquiries rely on s.7(a) legitimate use (data voluntarily provided for a purpose), or is explicit consent needed? What notice should be sent in the chat?
4. **Children (s.9, from May 2027):** banner consent from under-18 visitors is not valid without verifiable parental consent. What is a proportionate approach for a gift shop?
5. **Withdrawal:** must past pseudonymous events be erased on withdrawal (planned), or is stopping future collection enough?
6. **Reference code disclosure:** is the banner + privacy policy wording sufficient for linking a chat to a website visit?
7. **Retention:** confirm the 12-month erasure of unconverted leads and the ~8-year retention of converted-lead financial records.
8. **Cross-border:** MongoDB Atlas / Vercel / Clerk / Resend process data outside India — any s.16 restriction to watch.
9. **Business identity:** after GST registration (proprietor Nidhi Tripathi, Naigaon address), confirm the seller and grievance-officer details for the privacy policy and the E-Commerce Rules.
10. **Shared admin login:** is one shared admin account acceptable for audit purposes, or should individual admin accounts be added?

---

## 12. Testing plan

Node's built-in test runner (`node --test`), no new dependencies. Pure calculation functions
are moved into `lib/` so they can be tested without a database:

- consent: accept / reject / withdraw / never chose; reloads; navigation
- identifiers: none written before consent; cookies expired on withdrawal
- attribution: first touch survives a direct return visit; missing referrer = Direct/unknown, never invented
- WhatsApp: repeated clicks counted once per double-tap window; unique clickers; missing ref code → Unknown
- leads: same phone = one customer, many leads; multiple orders per customer
- money: quote ≠ revenue; advance ≠ paid; outstanding; refunds
- test orders excluded everywhere; internal-browser exclusion
- admin-only access (401 without a token); no names or phones in exports or logs
- reconciliation script: dashboard totals vs direct database counts
