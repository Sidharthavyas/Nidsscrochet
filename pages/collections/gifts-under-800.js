// pages/collections/gifts-under-800.js
// A price-based collection ("crochet gifts under ₹800"). It is not a database
// category, so it cannot come from collections/[category].js — but it reuses
// that page's component so the layout, JSON-LD and internal links stay
// identical. Next.js prefers this static file over the dynamic route.
//
// Why it exists: Search Console shows budget / "price" queries that no
// existing page answers. It was "under ₹500" until Oct 2026; ₹800 fits the
// brand better and fills the page, and /collections/gifts-under-500 now 301s
// here (next.config.mjs).

import CollectionPage from './[category]';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { slugify } from '../../lib/slug';
import { CITY, crochetPhrase, getCollectionSeo } from '../../lib/seo';
import { WHATSAPP_DISPLAY } from '../../lib/contact';
import { SHIPPING_RATES_SENTENCE } from '../../lib/shipping';

const CATEGORY_NAME = 'Gifts under 800'; // slugifies to "gifts-under-800"
const PRICE_LIMIT = 800;

const numericPrice = (value) => parseFloat(String(value || '').replace(/[^\d.]/g, '')) || 0;
const effectivePrice = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};
const formatPrice = (value) =>
  `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function GiftsUnder800(props) {
  return <CollectionPage {...props} />;
}

export async function getStaticProps() {
  try {
    await connectDB();

    const all = await Product.find({ active: true })
      .select('_id slug name price salePrice image images stock featured category')
      .sort({ featured: -1, createdAt: -1 })
      .lean();

    const productsRaw = all.filter((product) => {
      const price = effectivePrice(product);
      return price > 0 && price <= PRICE_LIMIT;
    });

    // An empty page would be thin content — better to 404 until there is stock.
    if (productsRaw.length === 0) return { notFound: true, revalidate: 300 };

    const prices = productsRaw.map(effectivePrice);
    const priceRange = { min: Math.min(...prices), max: Math.max(...prices) };

    const seo = getCollectionSeo(CATEGORY_NAME);
    const lower = seo.plural.toLowerCase();

    const categories = await Product.distinct('category', { active: true });
    const preferred = seo.related || [];
    const siblings = (
      await Promise.all(
        categories.filter(Boolean).map(async (name) => ({
          slug: slugify(name),
          anchor: getCollectionSeo(name).anchor,
          count: await Product.countDocuments({ active: true, category: name }),
        }))
      )
    )
      .filter((sibling) => sibling.count > 0)
      .sort((a, b) => {
        const rankA = preferred.indexOf(a.slug);
        const rankB = preferred.indexOf(b.slug);
        if (rankA !== rankB) return (rankA === -1 ? 99 : rankA) - (rankB === -1 ? 99 : rankB);
        return b.count - a.count;
      })
      .slice(0, 3);

    const faqs = [
      ...(seo.faqs || []),
      {
        q: `How much do ${crochetPhrase(lower)} cost?`,
        a: `Everything on this page is ₹${PRICE_LIMIT} or less — currently from ${formatPrice(priceRange.min)} to ${formatPrice(
          priceRange.max
        )}. ${SHIPPING_RATES_SENTENCE}`,
      },
      {
        q: 'Are these gifts really handmade?',
        a: `Yes. Every piece is crocheted by hand by Nidhi Tripathi in ${CITY}. Nothing is machine-knitted or imported and resold, which is why small differences between two of the same design are expected.`,
      },
      {
        q: 'Do you deliver across India?',
        a: `Yes. Every piece is crocheted to order and dispatched from ${CITY} in 7 to 14 working days, then usually arrives in 3 to 7 days anywhere in India. Need it by a date? Message Nidhi on WhatsApp at ${WHATSAPP_DISPLAY}.`,
      },
    ];

    return {
      props: {
        category: CATEGORY_NAME,
        products: JSON.parse(JSON.stringify(productsRaw)),
        priceRange,
        faqs,
        siblings,
      },
      revalidate: 300,
    };
  } catch (error) {
    // Throw so ISR keeps the last good page instead of caching a 404.
    console.error('gifts-under-800 getStaticProps error:', error);
    throw error;
  }
}
