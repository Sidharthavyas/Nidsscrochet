// lib/bulkOrders.js
// Content for the /bulk-orders page, kept in one place so the visible page,
// its FAQ schema and llms.txt say exactly the same thing.
//
// Only facts confirmed by the owner. Nov 2026: every piece is handmade in
// Mumbai; pieces can be made in a client's colours and to their design or
// reference; delivery across India, international orders on request.
// 24 Dec 2026: one set of minimums for every buyer, by type of piece (designs
// can be mixed within a type), matching the wholesale catalogue; bouquets are
// quoted per order; higher quantities get a bigger discount.
// 20 Nov 2026: wholesale prices for resellers, quoted per order;
// paid samples, adjusted against the bulk order; 300+ pieces a month.
// Still NOT stated: client names, certifications, GST invoices (registration
// pending), private labelling or custom packaging — confirm before adding.

import { WHATSAPP_DISPLAY } from './contact.js';

export const BULK_PATH = '/bulk-orders';

/** Smallest bulk order for each type of piece. Change it here only. */
export const MIN_ORDER = { softToys: 20, flowers: 30, keychains: 40, dolls: 40 };
export const MIN_ORDER_FROM = Math.min(...Object.values(MIN_ORDER));
export const MIN_ORDER_TEXT = `${MIN_ORDER.softToys} soft toys, ${MIN_ORDER.flowers} single flowers, ${MIN_ORDER.keychains} keychains or ${MIN_ORDER.dolls} dolls`;

/** The quick quote on /bulk-orders/wholesale: two optional taps, then WhatsApp. */
export const WHOLESALE_PIECES = [
  { name: 'Keychains', note: `from ${MIN_ORDER.keychains}` },
  { name: 'Soft toys', note: `from ${MIN_ORDER.softToys}` },
  { name: 'Single flowers', note: `from ${MIN_ORDER.flowers}` },
  { name: 'Dolls', note: `from ${MIN_ORDER.dolls}` },
  { name: 'Bouquets', note: 'quoted' },
];
export const WHOLESALE_QUANTITIES = ['The minimum, to test', 'About 100 pieces', '200 pieces or more', 'Not sure yet'];

export function wholesaleMessage({ pieces = [], quantity = '' } = {}) {
  return [
    'Hi Nidsscrochet! Please send me your wholesale catalogue and prices.',
    '',
    `Pieces: ${pieces.join(', ')}`,
    `Quantity: ${quantity}`,
    'Shop name:',
    'City and country:',
  ].join('\n');
}

/** Extra terms for shops, from the wholesale catalogue (owner, 24 Dec 2026). */
export const WHOLESALE_TERMS = [
  ['Payment', '50% advance to start, balance before dispatch'],
  ['Colours', 'Your colours at no extra cost; new designs are quoted separately'],
];

export const AUDIENCES = [
  {
    key: 'corporate',
    title: 'Corporate gifting',
    who: 'HR teams, gifting agencies, event planners and businesses',
    text: 'Handmade gifts for employees, clients and events — crochet keychains, forever flowers and small keepsakes that people keep long after the occasion. Pieces can be made in your brand colours.',
    examples: ['Employee and festive gifts', 'Onboarding and welcome gifts', 'Event and conference giveaways', 'Client appreciation gifts'],
    slugs: ['handmade-crochet-sunflower-bouquet-keychain', 'handmade-crochet-rose-forever-flowers', 'handmade-crochet-strawberry-keychain'],
  },
  {
    key: 'toys',
    title: 'Toy & gaming companies',
    who: 'Toy brands, gaming studios and entertainment companies',
    text: 'Custom crochet plushies and small characters made from your own reference art — mascots, character merchandise and collectible amigurumi for characters you own.',
    examples: ['Mascot plushies', 'Character merchandise', 'Collectible amigurumi', 'Launch and fan-event gifts'],
    slugs: ['handmade-crochet-deer-plushie', 'handmade-crochet-penguin-plushie-cute-amigurumi-toy', 'custom-crochet-hedgehog-keychain'],
  },
  {
    key: 'business',
    title: 'Toy shops, gift stores & cafés',
    who: 'Toy and gift shops, concept stores, cafés and lifestyle brands',
    text: 'Handmade crochet plushies, keychains and forever flowers to stock and resell, at wholesale prices, plus decor and merchandise made in your colours.',
    examples: ['Wholesale plushies and keychains to resell', 'Mix designs within one order', 'Café and store decor', 'Seasonal and limited collections'],
    slugs: ['handmade-crochet-sunflower-flower-pot', 'handmade-crochet-panda-car-hanging', 'handmade-crochet-mixed-flower-bouquet'],
  },
];

export const CAPABILITIES = [
  { title: 'Crochet keychains & bag charms', text: 'Small handmade charms — flowers, fruit, animals and custom shapes.', slug: 'handmade-crochet-chick-keychain' },
  { title: 'Plushies & mascots', text: 'Amigurumi soft toys and characters crocheted from your reference.', slug: 'handmade-crochet-white-elephant-plushie-amigurumi-toy' },
  { title: 'Forever flowers & bouquets', text: 'Single stems and bouquets that never wilt, in the colours you choose.', slug: 'handmade-crochet-tulip-bouquet-forever-flowers' },
  { title: 'Custom designs', text: 'Pieces designed around your idea, character or reference image.', slug: 'bunny-in-bloom-custom-crochet-bouquet' },
];

export const WHY_US = [
  { title: 'Genuinely handmade', text: 'Every piece is crocheted by hand by our artists in Mumbai and across India — no machine knitting and no resold imports.' },
  { title: 'Your colours, your design', text: 'Pieces can be made in your brand colours or from your own design or reference image.' },
  { title: 'Talk to the makers', text: 'You discuss your order directly with our studio on WhatsApp or email, so design questions get answered by the people making it.' },
  { title: 'Across India', text: 'Delivered across India from Mumbai, with international orders on request.' },
];

export const PROCESS = [
  { title: 'Share your brief', text: 'Tell us what you need, roughly how many, your colours or design, and when you need it.' },
  { title: 'Design, price & timeline', text: 'We confirm what can be made, the price and the timeline before you commit.' },
  { title: 'Handmade in India', text: 'Each piece is crocheted by hand once the order is confirmed.' },
  { title: 'Packed & delivered', text: 'Your order is checked, packed and delivered across India.' },
];

/** Bulk order terms, shown as a table on every bulk page. */
export const BULK_TERMS = [
  ['Minimum order', `${MIN_ORDER_TEXT}. Mix designs within each type; bouquets are quoted per order`],
  ['Pricing', 'Per-piece quote based on design and quantity: the more pieces you order, the bigger the discount. Wholesale prices for shops that resell'],
  ['Samples', 'Paid sample available, and its cost is adjusted against your bulk order'],
  ['Capacity', 'Our team of artists makes 300+ pieces a month'],
  ['Lead time', 'Up to about 100 small pieces in 2 to 3 weeks; larger orders are scheduled in batches'],
  ['Customisation', 'Your colours, your design or reference, your mascot'],
  ['Delivery', 'Across India from Mumbai; international orders on request'],
];

export const BULK_FAQS = [
  {
    q: 'Do you take bulk and corporate crochet orders?',
    a: 'Yes. Nidsscrochet makes custom crochet pieces for corporate gifting, events, brands and businesses — keychains, forever flowers, bouquets, plushies and custom designs, all handmade in India.',
  },
  {
    q: 'What is the minimum order quantity?',
    a: `${MIN_ORDER_TEXT}. You can mix designs within each type, and bouquets are quoted per order. Need fewer? Ask anyway and we will tell you honestly what is possible.`,
  },
  {
    q: 'Do you offer wholesale prices for shops?',
    a: 'Yes. Toy shops, gift stores and cafés that resell our pieces get wholesale prices, quoted per order based on the designs and quantity.',
  },
  {
    q: 'Can we get a sample before ordering in bulk?',
    a: 'Yes. You can order a paid sample first, and its cost is adjusted against your bulk order when you confirm it.',
  },
  {
    q: 'Can you make pieces in our brand colours or from our design?',
    a: 'Yes. Pieces can be crocheted in your colours, or designed from your idea, mascot or reference image. For characters, please share designs your company owns.',
  },
  {
    q: 'How long does a bulk order take?',
    a: 'Our team of artists makes 300+ pieces a month. Up to about 100 small pieces, such as keychains or single flowers, usually take 2 to 3 weeks; plushies and larger orders are scheduled in batches. We confirm the timeline before you order, so share your deadline in your enquiry.',
  },
  {
    q: 'Where do you deliver bulk orders?',
    a: 'Across India from Mumbai. International orders are possible on request — mention your country and we will check shipping before quoting.',
  },
  {
    q: 'How do we get a quote?',
    a: `Send the enquiry form on this page, or message us on WhatsApp at ${WHATSAPP_DISPLAY} with the product, quantity, colours and date. You get a price and timeline before anything is made.`,
  },
];

export const ENQUIRY_AUDIENCES = ['Corporate gifting', 'Toy shop / gift store (resale)', 'Toy / gaming company', 'Café, retailer or brand', 'Wedding / party return gifts', 'Event or agency', 'Other'];
export const ENQUIRY_PRODUCTS = ['Keychains', 'Plushies / mascots', 'Forever flowers / bouquets', 'Custom design', 'Not sure yet'];

/**
 * Landing pages at /bulk-orders/<slug>, one per kind of buyer. Each targets the
 * searches that buyer makes and sends them to the shared enquiry form with
 * their business type already chosen (`option` must be in ENQUIRY_AUDIENCES).
 */
export const BULK_SEGMENTS = [
  {
    slug: 'corporate-gifts',
    option: 'Corporate gifting',
    nav: 'Corporate gifts',
    kicker: 'Corporate gifting',
    title: 'Handmade Corporate Gifts in India | Crochet Employee & Client Gifts | Nidsscrochet',
    description: `Handmade crochet corporate gifts from Mumbai: keychains, desk forever flowers and mascot plushies in your brand colours, for employees and clients across India. From ${MIN_ORDER_FROM} pieces, paid samples available.`,
    h1: 'Handmade corporate gifts your team will actually keep',
    lead: 'Crochet keychains, desk forever flowers and mascot plushies, crocheted by hand in India in your brand colours. A gift people keep on their desk or bag long after the occasion, not another mug in a drawer.',
    heroSlugs: ['handmade-crochet-rose-forever-flowers', 'handmade-crochet-sunflower-bouquet-keychain', 'handmade-crochet-strawberry-keychain'],
    useCasesTitle: 'Occasions we make corporate gifts for',
    useCases: [
      'Christmas and New Year gifts for employees and clients',
      'Women’s Day (8 March) desk flowers for the team',
      'Onboarding and welcome kits',
      'Work anniversaries and rewards',
      'Client and partner thank-you gifts',
      'Conference, event and launch giveaways',
      'Diwali and festive gifting (book early)',
    ],
    products: [
      { title: 'Keychains in your brand colours', text: 'Light, easy to ship and used every day.', slug: 'handmade-crochet-sunflower-bouquet-keychain' },
      { title: 'Desk forever flowers', text: 'Single stems or small bouquets that never wilt. A favourite for Women’s Day.', slug: 'handmade-crochet-tulip-bouquet-forever-flowers' },
      { title: 'Mascot plushies', text: 'Your company mascot or logo character, crocheted from your artwork.', slug: 'handmade-crochet-white-elephant-plushie-amigurumi-toy' },
    ],
    why: [
      { title: 'Memorable, not generic', text: 'Every piece is crocheted by hand, so the gift feels personal in a way printed merchandise does not.' },
      { title: 'Made to be kept', text: 'Crochet flowers and charms last for years, so the gift is not thrown away after the event.' },
      { title: 'Brand colours', text: 'Match your logo colours, or crochet your mascot from your own artwork.' },
      { title: 'Try before you commit', text: 'Order a paid sample first; its cost is adjusted against the bulk order.' },
    ],
    faqs: [
      { q: 'What are good handmade corporate gifts in India?', a: 'Crochet keychains in brand colours, desk forever flowers and small mascot plushies are popular because they are personal, light to ship and used every day. Nidsscrochet crochets them by hand in India and delivers across India.' },
      { q: 'What is the minimum order for corporate gifts?', a: `${MIN_ORDER_TEXT}. You can choose one design or mix designs within each type, in your brand colours.` },
      { q: 'How early should we order Christmas or New Year corporate gifts?', a: 'Three to four weeks ahead is safest. Up to about 100 small pieces usually take 2 to 3 weeks to make, and larger orders are scheduled in batches.' },
      { q: 'Can we see a sample first?', a: 'Yes. Order a paid sample and its cost is adjusted against your bulk order when you confirm it.' },
    ],
  },
  {
    slug: 'wholesale',
    option: 'Toy shop / gift store (resale)',
    nav: 'Wholesale for shops',
    kicker: 'Wholesale for shops',
    title: 'Wholesale Crochet Toys, Keychains & Flowers for Shops in India | Nidsscrochet',
    description: `Wholesale handmade crochet for toy shops, gift stores and cafés in India: amigurumi plushies, keychains, car hangings and forever flowers from Mumbai. From ${MIN_ORDER_FROM} pieces with mixed designs, wholesale prices per order.`,
    h1: 'Wholesale handmade crochet for toy shops, gift stores and cafés',
    lead: `Stock genuine handmade crochet plushies, keychains and forever flowers, crocheted by hand in India, that customers will not find in every mall. Start from ${MIN_ORDER_TEXT}, and mix designs as you like.`,
    heroSlugs: ['handmade-crochet-deer-plushie', 'handmade-crochet-chick-keychain', 'handmade-crochet-panda-car-hanging'],
    useCasesTitle: 'Who stocks our crochet',
    useCases: [
      'Toy shops and kids’ stores',
      'Gift shops and concept stores',
      'Cafés with a retail shelf',
      'Stationery and lifestyle stores',
      'Florists adding forever flowers',
      'Pop-up markets and exhibitions',
    ],
    products: [
      { title: 'Amigurumi plushies', text: 'Animals and characters that sell as gifts and collectibles.', minimum: `From ${MIN_ORDER.softToys}, mixed designs`, slug: 'handmade-crochet-penguin-plushie-cute-amigurumi-toy' },
      { title: 'Keychains and bag charms', text: 'An easy add-on purchase, ideal near the counter.', minimum: `From ${MIN_ORDER.keychains}, mixed designs`, slug: 'handmade-crochet-chick-keychain' },
      { title: 'Car hangings', text: 'Small, colourful and easy to display.', minimum: `From ${MIN_ORDER.softToys}, mixed with soft toys`, slug: 'handmade-crochet-panda-car-hanging' },
      { title: 'Forever flowers', text: 'Single stems and mini bouquets that never wilt on the shelf.', minimum: `From ${MIN_ORDER.flowers} single flowers`, slug: 'handmade-crochet-carnation-forever-flower' },
    ],
    why: [
      { title: 'Genuinely handmade', text: 'Every piece is crocheted by hand in India. No machine-made or imported stock.' },
      { title: 'Mix your designs', text: `Start from ${MIN_ORDER_FROM} soft toys or ${MIN_ORDER.keychains} keychains, in as many designs as you like, to test what sells in your store.` },
      { title: 'Wholesale prices', text: 'Prices for resellers, quoted per order based on designs and quantity.' },
      { title: 'Restock bestsellers', text: 'A team making 300+ pieces a month, so popular designs can be reordered.' },
    ],
    faqs: [
      { q: 'Do you sell crochet toys and keychains wholesale?', a: `Yes. Nidsscrochet supplies handmade crochet plushies, keychains, car hangings and forever flowers to toy shops, gift stores and cafés across India, from ${MIN_ORDER_TEXT}, with wholesale prices quoted per order.` },
      { q: 'Can I mix designs in one wholesale order?', a: `Yes. The minimum for each type (${MIN_ORDER_TEXT}) can be made up of different designs, which helps you test what sells.` },
      { q: 'Do you sell crochet keychains in bulk?', a: `Yes. Crochet keychains and bag charms are available wholesale from ${MIN_ORDER.keychains} pieces, in one design or a mix. The more you order, the bigger the discount.` },
      { q: 'How do I pay for a wholesale order?', a: 'We confirm the final price and timeline first. You then pay a 50% advance to start, and the balance before dispatch.' },
      { q: 'Do you supply shops outside India?', a: 'We take international orders on request, through WhatsApp. Tell us your country and we check shipping before quoting.' },
      { q: 'How fast can I restock a bestseller?', a: 'Up to about 100 small pieces usually take 2 to 3 weeks. Tell us your expected monthly quantity and we can plan reorders.' },
      { q: 'Can I see the quality before ordering?', a: 'Yes. Order a paid sample; its cost is adjusted against your wholesale order.' },
    ],
  },
  {
    slug: 'return-gifts',
    option: 'Wedding / party return gifts',
    nav: 'Return gifts',
    kicker: 'Return gifts in bulk',
    title: 'Crochet Return Gifts in Bulk for Weddings, Birthdays & Baby Showers | Nidsscrochet',
    description: `Handmade crochet return gifts in bulk: keychains, single forever flowers and mini plushies in your theme colours for weddings, birthdays, baby showers and naming ceremonies. From ${MIN_ORDER_FROM} pieces, delivered across India.`,
    h1: 'Handmade crochet return gifts for weddings, birthdays and baby showers',
    lead: `Return gifts guests actually keep: crochet keychains, single forever flowers and mini plushies, made by hand in India in your theme colours. From ${MIN_ORDER_TEXT}, delivered across India.`,
    heroSlugs: ['handmade-crochet-strawberry-keychain', 'handmade-crochet-rose-forever-flowers', 'custom-crochet-hedgehog-keychain'],
    useCasesTitle: 'Occasions',
    useCases: [
      'Weddings, mehendi and haldi',
      'Kids’ birthday parties',
      'Baby showers and naming ceremonies',
      'Anniversaries and family functions',
      'School and college events',
    ],
    products: [
      { title: 'Keychains in theme colours', text: 'Fruit, flowers, animals or a custom shape to match your theme.', slug: 'handmade-crochet-strawberry-keychain' },
      { title: 'Single forever flowers', text: 'One lasting stem for every guest.', slug: 'handmade-crochet-carnation-forever-flower' },
      { title: 'Mini plushies', text: 'Small animals for kids’ parties and baby showers.', slug: 'handmade-crochet-deer-plushie' },
    ],
    why: [
      { title: 'Kept, not thrown away', text: 'A crochet keychain or flower stays in use long after the function.' },
      { title: 'Your theme colours', text: 'Match the wedding palette, party theme or baby shower colours.' },
      { title: 'See it first', text: 'Order a paid sample; its cost is adjusted against the full order.' },
      { title: 'Plan around your date', text: 'Tell us the function date and we confirm the timeline before you pay.' },
    ],
    faqs: [
      { q: 'What are unique handmade return gifts in India?', a: 'Crochet keychains, single forever flowers and mini plushies are popular return gifts because guests keep and use them. Nidsscrochet makes them by hand in India in your theme colours.' },
      { q: 'What is the minimum quantity for return gifts?', a: `${MIN_ORDER_TEXT}. You can mix designs within each type.` },
      { q: 'How early should I order wedding return gifts?', a: 'Four weeks before the function is safest. Up to about 100 small pieces usually take 2 to 3 weeks to make, plus delivery time.' },
    ],
  },
];

export const getBulkSegment = (slug) => BULK_SEGMENTS.find((segment) => segment.slug === slug) || null;

/** Every product slug the bulk pages show, for one database query. */
export const BULK_PRODUCT_SLUGS = [
  ...new Set([
    ...AUDIENCES.flatMap((a) => a.slugs),
    ...CAPABILITIES.map((c) => c.slug),
    ...BULK_SEGMENTS.flatMap((s) => [...s.heroSlugs, ...s.products.map((p) => p.slug)]),
  ]),
];
