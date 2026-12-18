// lib/seo.js
// One place for the hand-written commercial copy behind the collection pages
// Google is already testing (plushies, flowers, bouquet) plus safe generic
// fallbacks for every other category. Keeping the copy here means the visible
// page, the <title>, the meta description and the JSON-LD can never drift apart.

import { slugify } from './slug';
import { WHATSAPP_DISPLAY } from './contact';

export const BRAND = 'Nidsscrochet';
export const CITY = 'Mumbai';

/** Category names in the database contain emoji ("Plushies 🧸") — strip them. */
export const stripEmoji = (value = '') =>
  String(value)
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{FE0F}]/gu,
      ''
    )
    .trim();

const titleCase = (value = '') =>
  String(value)
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

/**
 * "crochet <term>", unless the term already says crochet ("custom crochet
 * gifts") — avoids copy like "crochet custom crochet gifts". Output for every
 * term that does not contain the word is unchanged.
 */
export const crochetPhrase = (term = '') =>
  /\bcrochet\b/i.test(String(term)) ? String(term) : `crochet ${term}`;

/**
 * Clamp a composed meta description to a length Google will actually show,
 * cutting on a word boundary instead of mid-word.
 */
export function clampMeta(text, limit = 158) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const preview = clean.slice(0, limit + 1);
  const lastSpace = preview.lastIndexOf(' ');
  return `${preview.slice(0, lastSpace > limit * 0.6 ? lastSpace : limit).trim()}…`;
}

// ---------------------------------------------------------------------------
// Hand-written presets for the three collections that matter commercially.
// Keyed by the URL slug so renaming the emoji in the category never breaks it.
// ---------------------------------------------------------------------------
const PRESETS = {
  // Virtual collection (price-based, not a database category) served by
  // pages/collections/gifts-under-800.js. It targets the price-led gift
  // searches that the category pages cannot answer. (Was "under \u20b9500" until
  // Oct 2026; the old URL 301s to this one.)
  'gifts-under-800': {
    plural: 'Gifts under \u20b9800',
    singular: 'gift',
    anchor: 'handmade crochet gifts under \u20b9800',
    kicker: 'Little keepsakes, handmade in Mumbai',
    h1: 'Crochet Gifts Under \u20b9800',
    title: `Crochet Gifts Under \u20b9800 | Handmade Keychains, Flowers & Plushies | ${BRAND}`,
    metaLead:
      'Handmade crochet gifts under \u20b9800 \u2014 keychains, forever flowers and little plushies, crocheted by hand in Mumbai.',
    intro:
      'Small in size, never small in thought. These crochet keepsakes \u2014 keychains, single forever flowers, little plushies and car hangings \u2014 are all \u20b9800 or less, each crocheted by hand by our artisans in Mumbai.',
    about: [
      {
        h: 'Handmade keepsakes under \u20b9800',
        p: 'Every piece on this page is crocheted stitch by stitch from soft yarn, not machine-made or imported. Because they are compact, they dispatch in 7 to 14 working days and travel well anywhere in India \u2014 which makes them a lovely choice for birthdays, farewells, thank-you gifts and little surprises.',
      },
      {
        h: 'Buying several for a group?',
        p: 'Keychains and single flowers work well as return gifts, team gifts and party favours. Message us on WhatsApp with the quantity and the colours you have in mind and we will confirm the price and timeline before you order. Larger and bulk orders need more notice.',
      },
      {
        h: 'Want something personal?',
        p: 'Most designs here can be remade in different colours, and we also take custom keychain and flower requests. Send a reference image on WhatsApp and we will tell you what is possible and what it will cost.',
      },
    ],
    faqs: [
      {
        q: 'What crochet gifts can I buy under \u20b9800?',
        a: 'Smaller handmade pieces such as crochet keychains, single forever flowers, little plushies and car hangings. The pieces currently available at \u20b9800 or less are listed on this page, with live prices.',
      },
      {
        q: 'Can I order several small crochet gifts as return gifts?',
        a: `Yes. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the quantity, colours and the date you need them by. We confirm the price and timeline before you order. Bulk orders need more advance notice.`,
      },
    ],
    related: ['flowers', 'plushies', 'bouquet'],
  },

  plushies: {
    plural: 'Plushies',
    singular: 'plushie',
    anchor: 'handmade crochet plushies',
    kicker: 'Amigurumi, handmade in Mumbai',
    // No plushie query in the Oct 2026 Search Console export mentions Mumbai,
    // while "crochet soft toys" / "crochet toys india" ranked 13–28, so the
    // title and H1 lead with plushies + soft toys and say India. Mumbai stays
    // on flowers, where "crochet flowers mumbai" converts at 17%.
    // Dec 2026: "crochet toys" (pos 26) and "crochet toys india" (pos 13.6) were
    // still low because the page never said "crochet toys"; added to title + intro.
    h1: 'Handmade Crochet Plushies & Amigurumi Soft Toys',
    title: `Handmade Crochet Plushies & Amigurumi Soft Toys in India | ${BRAND}`,
    // Exact query first ("crochet plushies", 857 impressions at position ~8),
    // plus custom plushies, which nothing else in the results offers. Kept
    // short so the count/price/delivery tail still fits in ~158 characters.
    metaLead:
      'Crochet plushies & amigurumi soft toys, handmade in Mumbai. Custom plushies too.',
    intro:
      'Handmade crochet toys and plushies: soft, huggable amigurumi and crochet stuffed animals — little characters and pocket-sized companions — crocheted one stitch at a time by our artisans in Mumbai. Every crochet toy here is genuinely handmade, and most can be remade in the colours or size you have in mind.',
    about: [
      {
        h: 'What are amigurumi crochet plushies?',
        p: 'Amigurumi is the craft of crocheting small stuffed toys in the round. Each plushie is worked in tight stitches so the fabric holds its shape, then filled with soft stuffing and finished with hand-worked details. Because they are crocheted rather than cut and sewn from printed fabric, no two crochet plushies are ever perfectly identical.',
      },
      {
        // Long-tail types people search for ("crochet teddy bear", "crochet
        // doll", "crochet animals"); every type named here is in the shop.
        h: 'Types of crochet plushies we make',
        p: 'Teddy bears and bunnies, crochet animals such as a deer, an elephant, a turtle and pandas, crochet dolls and couple dolls, and playful food and everyday plushies like a coffee cup, a duck and a little earth globe. Every type can be crocheted again in new colours or sizes, and new animals can be made to order from a photo.',
      },
      {
        h: 'Who are crochet plushies a good gift for?',
        p: 'Crochet plushies work well as birthday and anniversary gifts, baby shower and newborn presents, farewell gifts for colleagues, and small surprises for someone who collects soft toys. They are also popular as desk companions and car mascots because they keep their shape and do not need any upkeep.',
      },
      {
        h: 'Custom crochet toys',
        p: 'Anything in this collection can be crocheted again in a different colourway, and we also take fully custom plushie requests — a favourite animal, a colour palette to match a nursery, or a small keepsake for an occasion. Share the idea on WhatsApp and we will confirm the design, price and timeline before you order.',
      },
    ],
    faqs: [
      {
        // Direct answer for AI assistants and "People also ask".
        q: 'Where can I buy handmade crochet plushies in India?',
        a: `On this page. ${BRAND} is a crochet studio in Mumbai that crochets every plushie by hand and delivers across India, with website checkout and UPI, card and netbanking payments. For a custom plushie, or an order from outside India, message on WhatsApp at ${WHATSAPP_DISPLAY}.`,
      },
      {
        q: 'Are crochet plushies safe for children?',
        a: 'Each plushie is made from soft yarn and stuffing rather than hard materials, but handmade toys can include small crocheted details, so supervision is recommended for children under three. If a plushie is meant for a baby or toddler, message us before ordering and we will finish it with fully stitched features.',
      },
      {
        q: 'Can you crochet a plushie of my pet or a specific animal?',
        a: `Yes. Send a photo or reference on WhatsApp at ${WHATSAPP_DISPLAY} and we will tell you whether it can be crocheted, what it will cost and how long it will take. Custom plushies usually need 7 to 14 days.`,
      },
      {
        q: 'How big are the crochet plushies?',
        a: 'Sizes vary by design — the approximate size is listed on each product page where it has been measured. If you need a specific height, ask before ordering and the piece can be crocheted larger or smaller.',
      },
    ],
    related: ['bouquet', 'flowers'],
  },

  flowers: {
    plural: 'Flowers',
    singular: 'flower',
    anchor: 'crochet flowers',
    kicker: 'Forever flowers, handmade in Mumbai',
    // "crochet flowers mumbai" converts at ~10%, so Mumbai stays in the title.
    h1: 'Handmade Crochet Flowers, Made in Mumbai',
    title: `Handmade Crochet Forever Flowers in India, Made in Mumbai | ${BRAND}`,
    metaLead:
      'Handmade crochet forever flowers that never wilt, crocheted by hand in Mumbai.',
    intro:
      'Crochet flowers (also called crosia flowers) — everlasting flowers that never wilt, never need water and keep their colour for years. Each bloom — roses, tulips, daisies, sunflowers and single-stem gifts — is crocheted by hand by our artisans in Mumbai, and can be made in the colours you want.',
    about: [
      {
        h: 'Why give crochet flowers instead of fresh ones?',
        p: 'Fresh flowers last a few days. A crochet flower is made once, by hand, and stays exactly as it is — no water, no wilting, no petals on the floor. That makes handmade crochet flowers a popular gift for birthdays, anniversaries, Valentine\u2019s Day, Mother\u2019s Day, farewells and exam or graduation congratulations, and a favourite for people with pollen allergies.',
      },
      {
        h: 'Made by hand in Mumbai',
        p: 'Every flower is crocheted stitch by stitch in our Mumbai studio using soft cotton and acrylic yarn, then shaped, checked and packed by hand. Small differences in tension and petal placement between two of the same design are normal, and are the clearest sign a piece is handmade rather than machine-produced.',
      },
      {
        h: 'Single stems, mixed sets and custom colours',
        p: 'Pick a single stem for a quiet gesture, a small set for a desk or shelf, or ask for a specific combination of colours. If you want several flowers arranged and wrapped together, browse the crochet bouquets instead — or describe what you have in mind and we will put it together.',
      },
    ],
    faqs: [
      {
        q: 'Do crochet flowers need water or sunlight?',
        a: 'No. Crochet flowers are made from yarn, so they need no water at all and will not wilt. Keep them out of prolonged direct sunlight so the colours stay bright, and dust them occasionally with a soft dry brush or a lint roller.',
      },
      {
        q: 'Can I order crochet flowers in Mumbai for same-week delivery?',
        a: `Every piece is crocheted to order and dispatched from Mumbai in 7 to 14 working days, then usually reaches a Mumbai address quickly, with 3 to 7 days typical elsewhere in India. If you have a specific date, message us on WhatsApp at ${WHATSAPP_DISPLAY} before ordering so we can confirm it.`,
      },
      {
        q: 'Which crochet flowers can you make?',
        a: 'Roses, tulips, daisies, sunflowers and lilies are the most requested, and the designs available right now are shown on this page. Other flowers can usually be crocheted to order — send a reference photo and we will confirm.',
      },
    ],
    related: ['bouquet', 'plushies'],
  },

  bouquet: {
    plural: 'Bouquets',
    singular: 'bouquet',
    anchor: 'crochet flower bouquets',
    kicker: 'Handmade bouquets from Mumbai',
    h1: 'Handmade Crochet Flower Bouquets',
    // {min} is replaced with the live starting price on the page.
    title: `Handmade Crochet Flower Bouquets in India (From {min}) | ${BRAND}`,
    metaLead:
      'Handmade crochet flower bouquets that last forever, crocheted by hand in Mumbai.',
    intro:
      'Handmade crochet (crosia) flower bouquets built flower by flower and wrapped ready to gift — an everlasting bouquet. Because every bloom is crocheted from yarn, the bouquet lasts for years instead of days — and it can be customised in your colours, your flowers and your wrap.',
    about: [
      {
        h: 'A bouquet that lasts longer than the occasion',
        p: 'Each crochet bouquet is assembled from individually crocheted flowers, arranged, wrapped and finished by hand by our artisans in Mumbai. There is no water, no wilting and nothing to throw away afterwards, which is why these bouquets are chosen for anniversaries, proposals, birthdays, farewells, graduations and Mother\u2019s Day.',
      },
      {
        h: 'Customised crochet bouquets',
        p: 'Tell us the colours, the flowers, the size and the occasion, and we will build the bouquet around it — a single-colour bunch, a mixed arrangement, or a bouquet in the colours of an outfit or a wedding. Custom bouquets usually need 7 to 14 days depending on how many flowers are involved, and we confirm the design and price before you order.',
      },
      {
        h: 'Bouquets, single flowers or a plushie?',
        p: 'A bouquet is the fuller gift; a single crochet flower is a lighter, more personal gesture; a crochet plushie suits someone who would rather have something to keep on a desk or bed. Many customers pair a small bouquet with a plushie for birthdays.',
      },
    ],
    faqs: [
      {
        q: 'How many flowers are in a crochet bouquet?',
        a: `It depends on the design — what is included is described on each product page. If you want a specific number of flowers, or a larger bouquet than the one listed, message us on WhatsApp at ${WHATSAPP_DISPLAY} and we will quote it before you order.`,
      },
      {
        q: 'Can I get a crochet bouquet in specific colours for a wedding or proposal?',
        a: 'Yes. Custom colour bouquets are one of the most common requests. Share the colours or a reference image and we will confirm the design, price and how long it will take — usually 7 to 14 days for a made-to-order bouquet.',
      },
      {
        q: 'Does the bouquet come wrapped and ready to gift?',
        a: 'Yes. Bouquets are arranged and wrapped by hand before dispatch and packed so they arrive in shape. If it is going directly to the person receiving it, mention that when you order and we will pack it accordingly.',
      },
    ],
    related: ['flowers', 'plushies'],
  },

  // Was on the generic fallback copy and sat at position ~11 in the Oct 2026
  // Search Console export, with "customised crochet keychain" and many
  // "crochet … keychain price" queries. Prices stay live via the FAQ that
  // collections/[category].js appends, so none are written here.
  keychains: {
    plural: 'Keychains',
    singular: 'keychain',
    anchor: 'handmade crochet keychains',
    kicker: 'Little charms, handmade in Mumbai',
    h1: 'Handmade Crochet Keychains & Custom Keyrings',
    title: `Handmade Crochet Keychains in India (From {min}) | ${BRAND}`,
    metaLead:
      'Handmade crochet keychains and custom keyrings, crocheted by hand in Mumbai.',
    intro:
      'Small crochet charms for your keys, bag or backpack — sunflower bouquets, strawberries, chicks, teddy bunnies, footballs and favourite characters, each crocheted by hand by our artisans in Mumbai. Want something that is only yours? Custom crochet keychains are made to order.',
    about: [
      {
        h: 'Handmade crochet keychains',
        p: 'Every keychain is crocheted stitch by stitch from soft yarn, not machine-made or imported. Because each one is made by hand, small differences between two keychains of the same design are normal. They make easy everyday gifts — for birthdays, friends, return gifts, or just to brighten up a set of keys.',
      },
      {
        h: 'Custom crochet keychains',
        p: 'Have a pet, a favourite character or a colour combination in mind? Custom keychains like a hedgehog or a cartoon character have been crocheted from customer references. Send a photo or idea on WhatsApp and we will confirm the design, price and timeline before you order.',
      },
      {
        h: 'Buying keychains for a group?',
        p: 'Keychains work well as return gifts, team gifts and party favours. Share the quantity, colours and the date you need them by on WhatsApp, and we will confirm what is possible. Larger orders need more notice.',
      },
    ],
    faqs: [
      {
        q: 'Can I order a custom crochet keychain?',
        a: `Yes. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with a photo or description — a pet, a character, a flower or your colours. We confirm the design, price and timeline before you order. Custom pieces usually take 7 to 14 days.`,
      },
      {
        q: 'Can I order several crochet keychains as return gifts?',
        a: `Yes. Send the quantity, designs, colours and the date you need them by on WhatsApp at ${WHATSAPP_DISPLAY}. We confirm the price and timeline first; bulk orders need more advance notice.`,
      },
    ],
    related: ['plushies', 'flowers', 'bouquet'],
  },

  custom: {
    plural: 'Custom Crochet Gifts',
    singular: 'custom crochet gift',
    anchor: 'custom crochet gifts',
    kicker: 'Made from your idea',
    h1: 'Custom Crochet Gifts in India',
    title: `Custom Crochet Gifts & Personalized Orders in India | ${BRAND}`,
    // Full, hand-written meta description. Used as-is instead of the composed
    // metaLead + count + price line, so it reads exactly as written.
    metaDescription:
      'Custom crochet gifts from your idea — personalised plushies, bouquets and characters, made in Mumbai. India-wide delivery; international orders on request.',
    intro:
      'Have something specific in mind? Send us a reference image, character, colour combination or simply describe your idea. We can create a handmade crochet piece around it.',
    about: [
      {
        h: 'Custom crochet, made from your idea',
        p: 'Every custom piece starts with something you send us — a reference photo, a favourite character, a colour palette or just a few lines describing what you have in mind. Our artisans then design and crochet it by hand in our Mumbai studio, so the finished piece is made for one person and one occasion rather than picked off a shelf.',
      },
      {
        h: 'Personalised gifts for the people who matter',
        p: 'Custom crochet gifts can be made for birthdays, anniversaries, Valentine\u2019s Day and proposals, or simply as a personal gift for a girlfriend, boyfriend, friend or family member. Because each piece is built around what they love — a favourite character, their colours, a pet, a name or a special date — it becomes a handmade gift with a personal touch that they can keep for years.',
      },
      {
        h: 'What can be crocheted to order?',
        p: 'Custom plushies of pets and favourite animals, anime and cartoon characters, crochet bouquets in the colours of an outfit or a wedding, crochet covers, and personalised gifts with names, initials or a special date worked in. If you are not sure whether something can be crocheted, send it anyway — we will tell you honestly what is possible.',
      },
      {
        h: 'How a custom order works',
        p: `Send your idea on WhatsApp at ${WHATSAPP_DISPLAY}. Together you discuss the design, size, colours and price, and once you are happy you pay an advance to confirm the order. Your piece is then handmade stitch by stitch and shipped from Mumbai across India. Outside India? Ask, and we will check shipping to your country. Custom pieces usually take 7 to 14 days to make, depending on size and detail.`,
      },
    ],
    faqs: [
      {
        q: 'How do I place a custom crochet order?',
        a: `Message us on WhatsApp at ${WHATSAPP_DISPLAY} with a reference image, character, colours or a description of your idea. We will confirm the design and price with you, you pay an advance to lock in the order, and the piece is then handmade and shipped anywhere in India.`,
      },
      {
        q: 'Can I order a custom crochet gift for my girlfriend or boyfriend?',
        a: 'Yes. Custom pieces are often ordered as birthday, anniversary and Valentine\u2019s Day gifts for a partner, and can be personalised with a name, initials, a date or their favourite colours and characters. Tell us who it is for and the occasion — if you only have a rough idea, we can suggest designs. For a fixed date, message as early as you can, since custom pieces take 7 to 14 days plus delivery.',
      },
      {
        q: 'Do I need to pay an advance for a custom crochet gift?',
        a: 'Yes. Because every custom piece is made from scratch for you, an advance confirms the order before work begins. We share the exact amount and payment details once the design and price are agreed.',
      },
      {
        q: 'Can you crochet an anime character or a design from a photo?',
        a: 'Yes. Characters, pets and designs from a reference photo are among the most common custom requests. Send the image and we will tell you whether it can be crocheted, what it will cost and how long it will take.',
      },
      {
        q: 'How long does a custom crochet gift take?',
        a: 'Most custom pieces take 7 to 14 days to make, depending on size and detail, plus 3 to 7 days for delivery within India. If you need it for a specific date, mention it when you first message so we can confirm the timeline before you pay.',
      },
    ],
    related: ['plushies', 'bouquet', 'flowers'],
  },
};

/**
 * SEO copy for a collection. Presets for the commercial categories, sensible
 * generic copy for everything else so new categories are never left thin.
 */
export function getCollectionSeo(categoryName) {
  const slug = slugify(categoryName);
  const name = stripEmoji(categoryName) || 'Collection';
  const preset = PRESETS[slug];

  if (preset) return { slug, name, ...preset };

  const plural = titleCase(name.replace(/^crochet\s+/i, ''));
  const lower = plural.toLowerCase();
  const singular = lower.replace(/ies$/, 'y').replace(/s$/, '');
  const phrase = `crochet ${lower}`;

  return {
    slug,
    name,
    plural,
    singular,
    anchor: `handmade ${phrase}`,
    kicker: 'Handmade in Mumbai',
    h1: `Handmade ${titleCase(phrase)}`,
    title: `Handmade ${titleCase(phrase)} in India | ${BRAND}`,
    metaLead: `Shop handmade ${phrase} from ${BRAND}, crocheted by hand in ${CITY}.`,
    intro: `Every piece in this collection is crocheted by hand by our artisans in ${CITY} — no machines and no factory runs. Most designs can be remade in the colours you want.`,
    about: [
      {
        h: `About our ${phrase}`,
        p: `${BRAND} is a small independent crochet studio in ${CITY}, India, founded by Nidhi Tripathi and run with a small team of artisans. Each ${singular} is worked stitch by stitch in soft cotton and acrylic yarn, then checked and packed by hand before it ships. Because they are handmade rather than machine-produced, small variations in tension and colour placement are normal.`,
      },
      {
        h: 'Why handmade instead of mass-produced?',
        p: 'A machine-made piece is identical to thousands of others. A crochet piece is worked by hand, one at a time, so no two are exactly alike — and because it is crocheted from yarn, it keeps its shape for years with basic care.',
      },
      {
        h: 'Custom orders',
        p: 'Anything here can be remade in different colours, sizes or combinations. Send us a reference image or describe the occasion on WhatsApp and we will confirm the design, price and timeline before you pay. Custom pieces usually need 7 to 14 days.',
      },
    ],
    faqs: [],
    related: ['bouquet', 'flowers', 'plushies'],
  };
}

/** Descriptive alt text for a product thumbnail inside a collection grid. */
export function collectionImageAlt(product, seo) {
  return `${product?.name || 'Handmade crochet piece'} — handmade ${crochetPhrase(seo.singular)} by ${BRAND}, ${CITY}`;
}

/** Descriptive alt text for product-page imagery. */
export function productImageAlt(product, index = 0, label = 'piece') {
  const base = `${product?.name || 'Handmade crochet piece'} — handmade ${crochetPhrase(label)} by ${BRAND}, ${CITY}`;
  return index > 0 ? `${base} (photo ${index + 1})` : base;
}

/**
 * Product <title>: keeps the product name first (that is what people search and
 * click), then the live price, then the category and city for relevance without
 * repeating a word the name already contains.
 *
 * The price is there because "… price" searches were 418 impressions / 2 clicks
 * in the Oct 2026 Search Console export and titles showed no price. Pass the
 * formatted live price (e.g. "₹499") so the title can never go stale. When the
 * title gets long, the brand is dropped before the price is.
 */
export function productSeoTitle(product, seo, price = '') {
  const name = product?.name || 'Handmade crochet';
  // Dec 2026: one national descriptor on every product ("Handmade in India")
  // instead of mixing "in Mumbai" and category phrases; the name already says
  // what the piece is. (`seo` is kept in the signature for callers.)
  void seo;
  const descriptor = 'Handmade in India';

  // "Bouquet – 4 Flowers – ₹1,050" reads badly; use a pipe when the name
  // already has a dash in it.
  const separator = /\s[–—-]\s/.test(name) ? ' | ' : ' – ';
  const priced = price ? `${name}${separator}${price}` : name;

  const full = `${priced} | ${descriptor} | ${BRAND}`;
  if (full.length <= 70) return full;

  const withBrand = `${priced} | ${BRAND}`;
  if (withBrand.length <= 75) return withBrand;

  return price && priced.length <= 75 ? priced : `${name} | ${BRAND}`;
}

// ---------------------------------------------------------------------------
// /bulk-orders — custom and bulk crochet for businesses (pages/bulk-orders.js).
// Content lives in lib/bulkOrders.js; only facts the owner has confirmed.
// ---------------------------------------------------------------------------
export const BULK_ORDERS_SEO = {
  title: `Bulk & Wholesale Crochet Orders in India | Corporate Gifts | ${BRAND}`,
  description:
    'Bulk and wholesale handmade crochet from Mumbai: corporate gifts, toy shop stock, return gifts, keychains, plushies, mascots and forever flowers in your colours. From 12 pieces, paid samples available.',
  h1: 'Custom crochet, handmade in bulk for your business',
  kicker: 'Bulk & corporate orders',
};
