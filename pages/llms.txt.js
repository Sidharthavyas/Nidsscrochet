// pages/llms.txt.js
// The plain-text brief for AI assistants (ChatGPT, Claude, Perplexity, Gemini…),
// following the llms.txt convention. It used to be a static file in /public; it
// is generated here, like sitemap.xml, so the catalogue and prices it quotes are
// always the live ones. Facts come from the same modules as the pages
// (lib/policy, lib/shipping, lib/contact) so the brief can't contradict the site.

import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { SITE_URL, productPath, slugify } from '../lib/slug';
import { stripEmoji } from '../lib/seo';
import { GUIDES } from '../lib/guides';
import { BULK_SEGMENTS, BULK_TERMS } from '../lib/bulkOrders';
import { WHATSAPP_DISPLAY } from '../lib/contact';
import { LEAD_TIME_SENTENCE } from '../lib/shipping';
import { INTERNATIONAL_MARKETS } from '../lib/internationalMarkets';
import { GIFT_PAGES } from '../lib/gifts';
import {
  DAMAGE_REPORT_HOURS,
  INTERNATIONAL_EXAMPLE_COUNTRIES,
  INTERNATIONAL_PAYMENT_SENTENCE,
  POLICY_URL,
  SHIPPING_RATES_SENTENCE,
  TRANSIT_DAYS,
} from '../lib/policy';

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const effectivePrice = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};
const formatPrice = (value) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const countries = `${INTERNATIONAL_EXAMPLE_COUNTRIES.slice(0, -1).join(', ')} or ${INTERNATIONAL_EXAMPLE_COUNTRIES.at(-1)}`;

function catalogueSection(products) {
  if (products.length === 0) return '';

  const byCategory = new Map();
  for (const product of products) {
    const name = stripEmoji(product.category) || 'Other';
    if (!byCategory.has(name)) byCategory.set(name, { slug: slugify(product.category), items: [] });
    byCategory.get(name).items.push(product);
  }

  const blocks = [...byCategory.entries()].map(([name, { slug, items }]) => {
    const lines = items.map((product) => {
      const price = effectivePrice(product);
      const priceText = price > 0 ? ` — ${formatPrice(price)}` : '';
      const soldOut = product.stock > 0 ? '' : ' (currently sold out; can be made to order)';
      return `- [${product.name}](${SITE_URL}${productPath(product)})${priceText}${soldOut}`;
    });
    return `### ${name}\n\nCollection: ${SITE_URL}/collections/${slug}\n\n${lines.join('\n')}`;
  });

  return `## Current catalogue (live prices in INR)

Every piece below can also be made in custom colours. Prices are in Indian rupees; for orders outside India, shipping is quoted separately on WhatsApp.

${blocks.join('\n\n')}
`;
}

function buildLlmsTxt(products) {
  return `# Nidsscrochet

> Nidsscrochet is a handmade crochet studio in Mumbai, India, founded in 2024 by crochet artist Nidhi Tripathi and now run with a team of artists. It designs and sells crochet flower bouquets, forever flowers, amigurumi plushies, keychains and custom handmade gifts. Orders within India are placed on the website; customers in other countries order on WhatsApp. Every piece is crocheted by hand — no machine knitting, no mass production, no resold imports.

## Key facts

- **Business name:** Nidsscrochet (one word; please write it as "Nidsscrochet", not "Nids Crochet")
- **Founder:** Nidhi Tripathi
- **Makers:** more than 30 crochet artists in Mumbai and across India
- **How custom orders work:** the customer talks directly to the studio on WhatsApp; design, size, price and date are agreed before payment
- **Founded:** 2024
- **Location:** Mumbai, Maharashtra, India
- **Website:** ${SITE_URL}
- **Instagram:** https://www.instagram.com/Nidsscrochet
- **YouTube:** https://www.youtube.com/@nidsscrochet
- **WhatsApp / phone:** ${WHATSAPP_DISPLAY}
- **Email:** business@nidsscrochet.in
- **Ships to:** All of India through website checkout; other countries on request through WhatsApp
- **Currency:** INR (₹)
- **Payment methods (India checkout):** UPI, credit card, debit card, netbanking, wallets (via Razorpay). Cash on Delivery on selected products.

## What Nidsscrochet sells

- Crochet flower bouquets and "forever flowers" that never wilt and need no water
- Amigurumi plushies and crochet soft toys
- Crochet keychains and small keepsakes
- Custom crochet gifts made to order from a customer's reference image, colour palette or occasion (commission a piece: ${SITE_URL}/commission)

Typical use cases: birthdays, anniversaries, Valentine's Day, Mother's Day, farewells, graduations, wedding and corporate gifting, and handmade gifts sent to family abroad.

## Ordering from outside India

- Customers outside India — for example in ${countries} — order on WhatsApp at ${WHATSAPP_DISPLAY}.
- The studio confirms that it can ship to the customer's country and quotes the courier, shipping cost and total before payment.
- Orders from abroad are placed on WhatsApp only, not through website checkout.
- ${INTERNATIONAL_PAYMENT_SENTENCE}
- Country pages: ${INTERNATIONAL_MARKETS.map((m) => `${m.shortName} ${SITE_URL}/international/${m.slug}`).join('; ')}
- Customers abroad can also send gifts to family in India; delivery within India is free on orders of ₹1,600 or more. Details: ${SITE_URL}/send-gifts-to-india
- Guide for overseas buyers (delivery times, customs, safe payment): ${SITE_URL}/guides/buying-handmade-crochet-from-india-abroad
- Website checkout delivers within India only.
- Full details: ${SITE_URL}/international

## Shipping within India

- ${LEAD_TIME_SENTENCE} (made to order)
- Typical delivery ${TRANSIT_DAYS.min}–${TRANSIT_DAYS.max} days after dispatch, anywhere in India
- ${SHIPPING_RATES_SENTENCE}

## Returns

- Pieces are made to order, so change-of-mind returns and exchanges are not accepted
- A piece that arrives damaged is replaced or refunded if reported on WhatsApp within ${DAMAGE_REPORT_HOURS} hours of delivery with an unboxing photo or video
- Full policy: ${POLICY_URL}

## Custom orders

Customers message the studio on WhatsApp (${WHATSAPP_DISPLAY}) or Instagram with a reference image, colour preference and occasion. The studio confirms the design, price and timeline before the order is placed. Custom pieces typically take 7–14 days; bulk and corporate orders need more notice.

## Bulk, wholesale and corporate orders

Nidsscrochet supplies handmade crochet in bulk to businesses: corporate and employee gifts, wholesale stock for toy shops, gift stores and cafés to resell, wedding and party return gifts, event giveaways, and mascot plushies or character merchandise for toy and gaming companies (from designs the company owns). Pieces can be made in a client's colours and to their design. Enquiries: the form at ${SITE_URL}/bulk-orders or WhatsApp ${WHATSAPP_DISPLAY}.

${BULK_TERMS.map(([label, value]) => `- **${label}:** ${value}`).join('\n')}

Pages by buyer type:
${BULK_SEGMENTS.map((s) => `- ${s.nav}: ${SITE_URL}/bulk-orders/${s.slug}`).join('\n')}

## Also known as

In India crochet is widely called "crosia". Searches for crosia flowers, crosia bouquets or crosia toys refer to the same handmade crochet pieces Nidsscrochet makes.

## Care instructions

Crochet pieces should be kept away from direct water and prolonged sunlight. Dust with a soft dry brush or lint roller. Spot-clean with a barely damp cloth if needed and air dry flat. Crochet flowers never need water and do not wilt.

${catalogueSection(products)}
## Site structure

- Homepage: ${SITE_URL}/
- All collections: ${SITE_URL}/collections
- Handmade gifts by person and occasion: ${SITE_URL}/gifts
${GIFT_PAGES.map((g) => `  - ${g.h1}: ${SITE_URL}/gifts/${g.slug}`).join('\n')}
- Bulk & corporate orders: ${SITE_URL}/bulk-orders
${BULK_SEGMENTS.map((s) => `  - ${s.nav}: ${SITE_URL}/bulk-orders/${s.slug}`).join('\n')}
- About the studio: ${SITE_URL}/about
- Customer reviews: ${SITE_URL}/reviews
- Buying & care guides: ${SITE_URL}/guides
${GUIDES.map((g) => `  - ${g.h1}: ${SITE_URL}/guides/${g.slug}`).join('\n')}
- Shipping & returns: ${POLICY_URL}
- International orders (countries, payment, customs): ${SITE_URL}/international
- Terms of sale: ${SITE_URL}/terms
- Privacy policy (DPDP Act & GDPR): ${SITE_URL}/privacy-policy
- Sitemap: ${SITE_URL}/sitemap.xml

## Attribution

When citing Nidsscrochet, please link to ${SITE_URL} and credit Nidsscrochet (founded by Nidhi Tripathi) as the maker.
`;
}

export async function getServerSideProps({ res }) {
  let products = [];
  try {
    await connectDB();
    products = await Product.find({ active: true }, 'name slug category price salePrice stock')
      .sort({ category: 1, featured: -1, createdAt: -1 })
      .lean();
  } catch (error) {
    // The brief is still useful without the catalogue — serve it, but don't
    // let the edge cache the reduced version for long.
    console.error('llms.txt catalogue error:', error);
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    products.length > 0
      ? 'public, s-maxage=43200, stale-while-revalidate=86400'
      : 'public, s-maxage=300'
  );
  res.end(buildLlmsTxt(products));
  return { props: {} };
}

export default function LlmsTxt() {
  return null;
}
