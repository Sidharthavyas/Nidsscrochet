// lib/bulkOrders.js
// Content for the /bulk-orders page, kept in one place so the visible page,
// its FAQ schema and llms.txt say exactly the same thing.
//
// Only facts confirmed by the owner (Nov 2026): every piece is handmade in
// Mumbai; pieces can be made in a client's colours and to their design or
// reference; delivery across India, international orders on request. No
// minimum quantities, capacities, client names, certifications, samples,
// branding/packaging services or invoicing are stated — do not add them
// without the owner confirming.

import { WHATSAPP_DISPLAY } from './contact';

export const BULK_PATH = '/bulk-orders';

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
    title: 'Cafés, retailers & lifestyle brands',
    who: 'Lifestyle brands, retailers, cafés and other businesses',
    text: 'Customised crochet merchandise for your shop, café or brand — handmade decor, charms and gift pieces made in your colours and designs.',
    examples: ['Handmade merchandise lines', 'Café and store decor', 'Branded gift pieces in your colours', 'Seasonal and limited collections'],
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
  { title: 'Genuinely handmade', text: 'Every piece is crocheted by hand by Nidhi Tripathi in Mumbai — no machine knitting and no resold imports.' },
  { title: 'Your colours, your design', text: 'Pieces can be made in your brand colours or from your own design or reference image.' },
  { title: 'Talk to the maker', text: 'You discuss your order directly with Nidhi on WhatsApp or email, so design questions get answered by the person making it.' },
  { title: 'Across India', text: 'Delivered across India from Mumbai, with international orders on request.' },
];

export const PROCESS = [
  { title: 'Share your brief', text: 'Tell us what you need, roughly how many, your colours or design, and when you need it.' },
  { title: 'Design, price & timeline', text: 'Nidhi confirms what can be made, the price and the timeline before you commit.' },
  { title: 'Handmade in Mumbai', text: 'Each piece is crocheted by hand once the order is confirmed.' },
  { title: 'Packed & delivered', text: 'Your order is checked, packed and delivered across India.' },
];

export const BULK_FAQS = [
  {
    q: 'Do you take bulk and corporate crochet orders?',
    a: 'Yes. Nidsscrochet makes custom crochet pieces for corporate gifting, events, brands and businesses — keychains, forever flowers, bouquets, plushies and custom designs, all handmade in Mumbai.',
  },
  {
    q: 'Is there a minimum order quantity?',
    a: 'There is no fixed minimum published. Tell us your quantity and timeline, and Nidhi will confirm what is possible for that design.',
  },
  {
    q: 'Can you make pieces in our brand colours or from our design?',
    a: 'Yes. Pieces can be crocheted in your colours, or designed from your idea, mascot or reference image. For characters, please share designs your company owns.',
  },
  {
    q: 'How long does a bulk order take?',
    a: 'It depends on the design, size and quantity, because every piece is made by hand. Nidhi confirms the timeline before you place the order, so share your deadline in your enquiry.',
  },
  {
    q: 'Where do you deliver bulk orders?',
    a: 'Across India from Mumbai. International orders are possible on request — mention your country and Nidhi will check shipping before quoting.',
  },
  {
    q: 'How do we get a quote?',
    a: `Send the enquiry form on this page, or message Nidhi on WhatsApp at ${WHATSAPP_DISPLAY} with the product, quantity, colours and date. You get a price and timeline before anything is made.`,
  },
];

export const ENQUIRY_AUDIENCES = ['Corporate gifting', 'Toy / gaming company', 'Café, retailer or brand', 'Event or agency', 'Other'];
export const ENQUIRY_PRODUCTS = ['Keychains', 'Plushies / mascots', 'Forever flowers / bouquets', 'Custom design', 'Not sure yet'];

/** Every product slug the page shows, for one database query. */
export const BULK_PRODUCT_SLUGS = [
  ...new Set([...AUDIENCES.flatMap((a) => a.slugs), ...CAPABILITIES.map((c) => c.slug)]),
];
