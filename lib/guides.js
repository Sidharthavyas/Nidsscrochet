// lib/guides.js
// Buyer guides at /guides/<slug>. Plain data so the page, sitemap and
// llms.txt all read the same list.
//
// Why these exist: Google's AI-search guidance (May 2026) and the November
// 2026 core update both reward original, non-commodity content over product
// listings alone. Each guide answers a real buyer question with first-hand
// studio knowledge, then links to the matching collection.
//
// Block types inside `blocks`: { p }, { h3 }, { ul: [] }, { table: { head, rows } }.
// Bump `updated` whenever a guide's wording changes.

import { BRAND, CITY } from './seo';
import { WHATSAPP_DISPLAY } from './contact';

const PUBLISHED = '2026-11-18';

export const GUIDES = [
  {
    slug: 'crochet-flowers-vs-real-flowers',
    title: `Crochet Bouquet vs Real Flowers: Which Gift Lasts Longer? | ${BRAND}`,
    h1: 'Crochet Bouquet vs Real Flowers: Which Is the Better Gift?',
    kicker: 'Buyer guide',
    description:
      'An honest comparison of crochet (crosia) flower bouquets and fresh flower bouquets: how long each lasts, care, allergies, colours, delivery time and when each one is the better gift.',
    intro:
      'Fresh flowers and crochet flowers are both lovely gifts, but they suit different moments. Here is an honest side-by-side from a studio that makes crochet bouquets every week, including when fresh flowers are the better choice.',
    published: PUBLISHED,
    updated: PUBLISHED,
    sections: [
      {
        h2: 'Quick answer',
        blocks: [
          { p: 'Choose a crochet bouquet when you want the gift to last: it keeps its shape and colour for years, needs no water and causes no pollen allergies. Choose fresh flowers when you need them the same day, want fragrance, or are decorating a one-day event.' },
        ],
      },
      {
        h2: 'Side-by-side comparison',
        blocks: [
          {
            table: {
              head: ['', 'Crochet bouquet', 'Fresh flower bouquet'],
              rows: [
                ['How long it lasts', 'Years, if kept out of harsh sunlight', 'Usually about a week in a vase'],
                ['Daily care', 'None. Dust it now and then', 'Fresh water and trimmed stems every day or two'],
                ['Allergies', 'No pollen and no scent', 'Pollen and fragrance can bother some people'],
                ['Colours', 'Any colour, including blue roses or colours matched to an outfit', 'Limited to what is in season'],
                ['Delivery', `Made to order, usually 7 to 14 days, shipped across India from ${CITY}`, 'Often available the same day locally'],
                ['After the occasion', 'Becomes room decor or a keepsake', 'Wilts and is thrown away'],
                ['Fragrance', 'None (a drop of perfume on the wrap works)', 'Natural scent'],
              ],
            },
          },
        ],
      },
      {
        h2: 'Why people choose crochet bouquets',
        blocks: [
          { ul: [
            'Anniversaries and proposals: the bouquet stays on a shelf as a reminder of the day.',
            'Long-distance gifts: crochet flowers travel by courier without wilting.',
            'People with pollen allergies, and homes with cats (some fresh flowers, such as lilies, are toxic to cats).',
            'Hospital rooms and offices where fresh flowers are not allowed or are hard to look after.',
            'Exact colours: wedding palettes, favourite colours or a matching set.',
          ] },
        ],
      },
      {
        h2: 'When fresh flowers are the better choice',
        blocks: [
          { p: 'If you need flowers today, want a strong natural fragrance, or are decorating a stage or venue for one evening, fresh flowers are the practical choice. A crochet bouquet is made by hand, so it needs planning: order at least two weeks before the date, or message us first if you are short on time.' },
        ],
      },
      {
        h2: 'Is a crochet bouquet worth the price?',
        blocks: [
          { p: 'A crochet bouquet usually costs about the same as a good fresh bouquet, but it is a one-time cost for something that lasts. Each flower is crocheted stitch by stitch, so a four-flower bouquet represents many hours of handwork. That is why handmade crochet costs more than mass-made imitation flowers.' },
        ],
      },
    ],
    faqs: [
      { q: 'How long does a crochet flower bouquet last?', a: 'Many years. Crochet flowers do not wilt. Over time strong direct sunlight can fade the yarn, so keep the bouquet out of a sunny window and dust it occasionally.' },
      { q: 'Are crochet flowers good for people with allergies?', a: 'Yes. Crochet flowers are made from yarn, so they have no pollen and no scent, which makes them a common choice for people with flower allergies.' },
      { q: 'Can I get a crochet bouquet delivered the same day?', a: `Usually not. Each bouquet is crocheted to order and takes about 7 to 14 days before dispatch. If you have a date in mind, message ${BRAND} on WhatsApp at ${WHATSAPP_DISPLAY} before ordering.` },
    ],
    related: [
      { href: '/collections/bouquet', label: 'Shop crochet bouquets' },
      { href: '/collections/flowers', label: 'Shop single crochet flowers' },
      { href: '/guides/how-to-care-for-crochet-flowers', label: 'How to care for crochet flowers' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-rose-bouquet', 'handmade-crochet-blue-and-white-mixed-flower-bouquet', 'handmade-crochet-rose-bouquet-6-roses', 'handmade-crochet-flower-bouquet-4-flowers'],
  },

  {
    slug: 'how-to-care-for-crochet-flowers',
    title: `How to Clean and Care for Crochet Flowers & Plushies | ${BRAND}`,
    h1: 'How to Clean and Care for Crochet Flowers and Plushies',
    kicker: 'Care guide',
    description:
      'How to dust, spot-clean, store and protect handmade crochet (crosia) flowers, bouquets, plushies and keychains so they keep their shape and colour for years.',
    intro:
      'Handmade crochet is easy to look after once you know a few rules. This is the same advice we give every customer when their order ships.',
    published: PUBLISHED,
    updated: PUBLISHED,
    sections: [
      {
        h2: 'Everyday care',
        blocks: [
          { ul: [
            'Keep crochet out of strong direct sunlight. Yarn colours, especially reds and pinks, fade slowly in a sunny window.',
            'Dust flowers and bouquets every few weeks with a soft, dry makeup brush or a hair dryer on the cool setting.',
            'Keep them away from damp walls, bathrooms and kitchen steam, which can make yarn limp or musty.',
            'Gently reshape petals with your fingers if they get flattened in transit.',
          ] },
        ],
      },
      {
        h2: 'Cleaning crochet flowers and bouquets',
        blocks: [
          { p: 'Do not soak or machine-wash crochet flowers. Most stems contain wire, which can rust, and the wrapping can stain.' },
          { ul: [
            'Dab the mark with a clean cloth dipped in lukewarm water and a drop of mild soap or baby shampoo.',
            'Press with a dry towel. Do not rub or wring the petals.',
            'Let it air-dry in the shade, flower head up, before putting it back.',
          ] },
        ],
      },
      {
        h2: 'Cleaning crochet plushies and keychains',
        blocks: [
          { p: 'Spot-clean first, in the same way as flowers. If a plushie needs a full wash, hand-wash it in cool water with mild detergent, squeeze (do not wring) the water out inside a towel, reshape it and dry it flat in the shade. Avoid tumble dryers and ironing, which can melt acrylic yarn.' },
          { p: 'Keychains are handled every day, so wipe them now and then with a damp cloth. If the ring or chain loosens, message us. Do not pull the stitched loop.' },
        ],
      },
      {
        h2: 'Storing crochet',
        blocks: [
          { p: 'Store pieces in a cardboard box or cloth bag, not sealed plastic, so the yarn can breathe. A few dried neem leaves or a cedar block helps keep insects away. Do not crush bouquets under heavy items: stand them upright or lay them on top.' },
        ],
      },
      {
        h2: 'Safety with small children and pets',
        blocks: [
          { p: 'Handmade toys can include small crocheted or sewn details. Supervise children under three. If a plushie is for a baby, tell us when you order so we finish it with fully stitched features.' },
        ],
      },
    ],
    faqs: [
      { q: 'Can I wash a crochet flower bouquet?', a: 'Not by soaking or in a machine. Spot-clean with a damp cloth and mild soap, press dry with a towel and air-dry in the shade, because most stems contain wire.' },
      { q: 'Will crochet flowers fade?', a: 'Only slowly, and mainly in strong direct sunlight. Kept out of a sunny window, the colours last for years.' },
      { q: 'How do I remove dust from crochet flowers?', a: 'Use a soft, dry brush, such as a makeup brush, or a hair dryer on the cool setting every few weeks.' },
    ],
    related: [
      { href: '/collections/flowers', label: 'Shop crochet flowers' },
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
      { href: '/guides/crochet-flowers-vs-real-flowers', label: 'Crochet vs real flowers' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-teddy-bunny-face-keychain', 'handmade-crochet-sunflower-forever-flower', 'handmade-crochet-daisy-bouquet-5-flowers', 'handmade-crochet-white-teddy-bunny-plushie'],
  },

  {
    slug: 'crochet-gift-ideas',
    title: `Handmade Crochet Gift Ideas for Every Occasion in India | ${BRAND}`,
    h1: 'Handmade Crochet Gift Ideas for Every Occasion',
    kicker: 'Gift guide',
    description:
      'Crochet (crosia) gift ideas for birthdays, anniversaries, Valentine’s Day, Mother’s Day, farewells, baby showers, return gifts and corporate gifting in India, with budget tips.',
    intro:
      'Not sure which handmade crochet gift to choose? These are the pieces customers order most for each occasion, and what to ask for when you want it personalised.',
    published: PUBLISHED,
    updated: PUBLISHED,
    sections: [
      {
        h2: 'Gift ideas by occasion',
        blocks: [
          {
            table: {
              head: ['Occasion', 'Popular choice', 'Make it personal'],
              rows: [
                ['Anniversary or proposal', 'Crochet rose or mixed bouquet', 'Their favourite flower and colours, or the number of years in roses'],
                ['Birthday', 'Bouquet, plushie or a single forever flower', 'Their favourite character, animal or colour'],
                ['Valentine’s Day', 'Red or pink rose bouquet', 'A colour from your first date, or a matching keychain pair'],
                ['Mother’s Day', 'Tulip or sunflower bouquet', 'Her favourite flowers, made to last'],
                ['Farewell or graduation', 'Sunflower bouquet or single stems', 'Several single stems for a whole team'],
                ['Baby shower or newborn', 'Soft amigurumi plushie', 'Nursery colours, with fully stitched safe features'],
                ['Return gifts and parties', 'Keychains and single flowers', 'Theme colours, in quantity'],
                ['Corporate and team gifts', 'Keychains, desk flowers, mascot plushies', 'Brand colours or your mascot'],
              ],
            },
          },
        ],
      },
      {
        h2: 'Gifts on a budget',
        blocks: [
          { p: 'Keychains, single forever flowers and small plushies make thoughtful gifts at a lower price. Everything under ₹800 is collected on one page, so you can compare at a glance.' },
        ],
      },
      {
        h2: 'Planning around a date',
        blocks: [
          { p: `Every piece is crocheted to order, usually in 7 to 14 days plus 3 to 7 days for delivery within India. For birthdays, anniversaries and festivals, order two to three weeks ahead. If the date is close, message us on WhatsApp at ${WHATSAPP_DISPLAY} first and we will tell you honestly what is possible.` },
        ],
      },
      {
        h2: 'Custom crochet gifts',
        blocks: [
          { p: 'Almost anything soft can be crocheted: a pet, a cartoon or anime character, a bouquet matched to a wedding palette, or a name worked into the piece. Send a photo or idea and we will confirm the design, price and timeline before you pay.' },
        ],
      },
    ],
    faqs: [
      { q: 'What is a good crochet gift for a girlfriend or wife?', a: 'A crochet rose or mixed bouquet is the most popular choice, because it lasts long after the anniversary or Valentine’s Day. A custom plushie of a pet or favourite character is a close second.' },
      { q: 'Are crochet gifts good for corporate gifting?', a: 'Yes. Keychains, desk flowers and mascot plushies can be made in brand colours and in quantity. Bulk orders need more advance notice.' },
      { q: 'How early should I order a crochet gift?', a: 'Two to three weeks before the date, because each piece is made by hand to order and then shipped.' },
    ],
    related: [
      { href: '/collections/gifts-under-800', label: 'Crochet gifts under ₹800' },
      { href: '/collections/custom', label: 'Custom crochet orders' },
      { href: '/bulk-orders', label: 'Bulk and corporate orders' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-chick-keychain', 'handmade-crochet-football-keychain', 'custom-crochet-hedgehog-keychain', 'crochet-earth-globe-handmade-earth-amigurumi'],
  },

  {
    slug: 'crosia-vs-crochet',
    title: `Crosia or Crochet? Meaning, Difference & How to Spot Handmade | ${BRAND}`,
    h1: 'Crosia or Crochet? What It Means and How to Spot Real Handmade Work',
    kicker: 'Explainer',
    description:
      'Crosia is the word many Indians use for crochet. What crosia work is, how crochet differs from knitting, and how to tell genuine handmade crochet from machine-made imitations.',
    intro:
      'If you grew up in India, you may know crochet as “crosia”, the word used for the craft and for its hook. Here is what it means, and how to tell genuine handmade crosia work from mass-produced lookalikes.',
    published: PUBLISHED,
    updated: PUBLISHED,
    sections: [
      {
        h2: 'Is crosia the same as crochet?',
        blocks: [
          { p: 'Yes. “Crosia” is the common Indian name for crochet. It refers both to the craft and to the hooked needle used to make it (often called a crosia needle or crosia hook). Crosia flowers, crosia bouquets and crosia toys are the same thing as crochet flowers, crochet bouquets and crochet plushies.' },
        ],
      },
      {
        h2: 'Crochet vs knitting',
        blocks: [
          {
            table: {
              head: ['', 'Crochet (crosia)', 'Knitting'],
              rows: [
                ['Tool', 'One hook', 'Two (or more) needles'],
                ['Stitches', 'Each stitch is completed one at a time', 'Many live loops held on a needle'],
                ['Texture', 'Firmer, sculptural, holds 3D shapes well', 'Softer, stretchier fabric'],
                ['Best for', 'Flowers, toys, amigurumi, lace, keychains', 'Sweaters, scarves, socks'],
              ],
            },
          },
          { p: 'Crochet’s firm structure is why flowers and plushies are almost always crocheted rather than knitted: the stitches hold petals and shapes without collapsing.' },
        ],
      },
      {
        h2: 'How to spot genuine handmade crochet',
        blocks: [
          { ul: [
            'Small natural differences: two pieces of the same design are never identical in tension or petal placement.',
            'Visible crochet stitches, the little “V” and post shapes, rather than the flat, even loops of machine knitting.',
            'Yarn ends that are woven in by hand rather than heat-sealed or glued.',
            'Seller transparency: real makers show work in progress, take custom requests and quote making time in days.',
            'Price: very cheap “crochet” flowers are usually machine-made fabric or imported imitations. Hand crochet takes hours per piece.',
          ] },
        ],
      },
      {
        h2: `How ${BRAND} makes each piece`,
        blocks: [
          { p: `Every ${BRAND} piece is crocheted by hand in ${CITY} from soft cotton and acrylic yarn, one stitch at a time. Nothing is machine-knitted or bought in and resold. Pieces are made to order, so you can choose colours, and the studio was founded in 2024 by crochet artist Nidhi Tripathi.` },
        ],
      },
    ],
    faqs: [
      { q: 'What is crosia in English?', a: 'Crosia is crochet. In India the word is used for both the craft and the hook used to make it.' },
      { q: 'Where can I buy handmade crosia flowers online in India?', a: `${BRAND} sells handmade crochet (crosia) flowers, bouquets, plushies and keychains online, crocheted by hand in ${CITY} and delivered across India.` },
      { q: 'Can crochet be made by machine?', a: 'True crochet stitches are made by hand. Mass-produced items that look like crochet are usually knitted or made from machine-made fabric.' },
    ],
    related: [
      { href: '/collections/flowers', label: 'Shop crosia flowers' },
      { href: '/collections/bouquet', label: 'Shop crosia bouquets' },
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['courage-the-cowardly-dog-crochet-keychain', 'handmade-crochet-kageyama-tobio-plushie', 'crochet-earth-globe-handmade-earth-amigurumi', 'handmade-crochet-blue-and-white-mixed-flower-bouquet'],
  },
];

export const getGuide = (slug) => GUIDES.find((guide) => guide.slug === slug) || null;

// Which guides each collection page links to (by collection slug).
const GUIDES_BY_COLLECTION = {
  bouquet: ['crochet-flowers-vs-real-flowers', 'how-to-care-for-crochet-flowers', 'crosia-vs-crochet'],
  flowers: ['crochet-flowers-vs-real-flowers', 'how-to-care-for-crochet-flowers', 'crosia-vs-crochet'],
  plushies: ['how-to-care-for-crochet-flowers', 'crochet-gift-ideas'],
  keychains: ['crochet-gift-ideas', 'how-to-care-for-crochet-flowers'],
  covers: ['how-to-care-for-crochet-flowers', 'crosia-vs-crochet'],
  custom: ['crochet-gift-ideas', 'crosia-vs-crochet'],
  'gifts-under-800': ['crochet-gift-ideas', 'crochet-flowers-vs-real-flowers'],
};

export const guidesForCollection = (collectionSlug) =>
  (GUIDES_BY_COLLECTION[collectionSlug] || ['crochet-gift-ideas', 'crosia-vs-crochet'])
    .map(getGuide)
    .filter(Boolean);
