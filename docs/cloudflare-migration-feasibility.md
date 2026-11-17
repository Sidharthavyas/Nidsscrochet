# Moving nidsscrochet.in from Vercel to Cloudflare — feasibility study

Prepared 17 Nov 2026. Not started; nothing in the code has changed.

## Verdict

**Feasible, but not a same-day move.** Expect roughly 2–3 working days to port
and test on a staging URL before switching the domain. The realistic cost is
Cloudflare **Workers Paid (about $5/month)**, not the free plan.

To get the shop back online today, use Vercel (unpause request or Pro) and
migrate calmly in parallel. Note that Vercel Hobby is for non-commercial use
only, so staying on Hobby long term is not an option for a shop either way.

## How the app would run on Cloudflare

Next.js runs on Cloudflare Workers through the **OpenNext adapter**
(`@opennextjs/cloudflare`). Cloudflare's docs list Pages Router, SSR, SSG and
ISR as supported. The old `next-on-pages` route is archived and not an option.
The adapter is pre-1.0. Cloudflare now also suggests "vinext" for *new* apps;
for an existing app, OpenNext is the path.

## Part by part

| Part of the shop | On Cloudflare | Work | Risk |
|---|---|---|---|
| Pages, Pages Router, ISR (`revalidate`) | Supported by OpenNext; ISR cache goes in R2 | Config | Low |
| On-demand revalidation (`res.revalidate` in products, categories, banner APIs) | Supported with an R2 incremental cache plus a revalidation queue (Durable Object) | Config + test | Medium |
| API routes (Node runtime) | Run in the Worker with `nodejs_compat` | None | Low |
| Clerk middleware (`middleware.js`, edge) | Supported (Node.js middleware is the unsupported kind; ours is edge) | Test | Low |
| **MongoDB / Mongoose** | Driver works via `node:net`/`node:tls` (compat date ≥ 2025-03-20). **But a socket opened in one request can't be reused by another**, so the connection cache in `lib/mongodb.js` won't pool the way it does on Vercel. Each uncached request opens a fresh TLS connection to Atlas (slower, more connections), unless MongoDB is accessed through a Durable Object as in Cloudflare's own example. | Rework connection handling | **High** — must be load-tested |
| Rate limiting (Mongo-backed `lib/rateLimit.js`) | Works, but adds a DB round trip per request; could move to Cloudflare's built-in rate limiting | Optional | Low |
| Image optimisation (`next/image`) | Use a **Cloudinary loader**: images are already on Cloudinary, which resizes and converts them, and it costs nothing extra | Small code change | Low |
| Admin / testimonial uploads (formidable writing to `/tmp`) | No real disk on Workers; rewrite to parse `request.formData()` in memory, or upload from the browser straight to Cloudinary | Small–medium code change | Medium |
| Daily cron (`/api/cron/expire-orders`) | Cloudflare Cron Trigger, or a free external cron calling the URL with `CRON_SECRET` | Small | Low |
| Geo for analytics (`x-vercel-ip-country/region/city`) | Use `cf-ipcountry` (already read) plus `request.cf.city` and `request.cf.region` | Small | Low |
| `@vercel/analytics` | Remove; use **Cloudflare Web Analytics** (free, cookieless) | Small | Low |
| `process.env.VERCEL` / `VERCEL_ENV` checks | Replace with our own env flag | Small | Low |
| `vercel.json` headers (CORS on `/api`) | Move into `next.config` headers or middleware | Small | Low |
| Razorpay SDK, `jsonwebtoken`, Node `crypto` | Work with `nodejs_compat` | Test | Low–medium |
| Resend, Cloudinary SDK (fetch-based) | Work | None | Low |
| Environment variables | Re-enter as Worker secrets | Manual | Low |

## Plan limits

| | Workers Free | Workers Paid |
|---|---|---|
| Requests | 100,000/day | No daily cap |
| CPU per request | **10 ms** | 30 s default (up to 5 min) |
| Worker size (gzipped) | **3 MB** | 10 MB |

A Next.js server with Clerk, Mongoose and Razorpay will very likely be over
**3 MB** and over **10 ms CPU** on page renders. **Plan on Workers Paid.** The
price is widely reported as about $5/month; confirm it on Cloudflare's pricing
page.

## Domain and DNS (the risky step)

Workers custom domains need the domain's DNS on Cloudflare, so you'd change
the nameservers at your domain registrar. **Every existing DNS record must be
copied first**: Resend email records (SPF/DKIM), Google Search Console, Bing
and Pinterest verification, and anything else. Missing one breaks emails or
site verification. Propagation takes a few hours.

## Suggested order (when we start)

1. Today: restore Vercel (see the chat for options). The site must not stay down.
2. Branch `cloudflare`: add OpenNext + `wrangler` config. On Windows, build in
   WSL (recommended by OpenNext).
3. Fix the code items above (Mongo connections, uploads, images, cron, geo, analytics).
4. Deploy to a `*.workers.dev` staging URL with test keys; test browsing,
   search, cart, Razorpay test checkout, webhooks, admin uploads, revalidation,
   cron, and run a load test on MongoDB connections.
5. Copy DNS records to Cloudflare, switch nameservers, watch logs for 48 hours,
   and keep Vercel as a rollback until stable.

## Alternative worth considering

Any **Node.js host** (for example Railway, Render or a small VPS) runs this
app *unchanged*: normal Mongo pooling, disk for uploads, no adapter. It's
cheaper to move, and Cloudflare can still sit in front as a free CDN.
