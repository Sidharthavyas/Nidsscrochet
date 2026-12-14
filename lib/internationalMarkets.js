// lib/internationalMarkets.js
// Country landing pages under /international/<slug>. Picked from Search
// Console and site analytics (Dec 2026): the USA sends the most overseas
// visitors (New York and Virginia), then the UAE, Canada and Australia.
//
// No EU or UK page on purpose (Dec 2026): actively targeting EU/UK customers
// would require a paid GDPR Article 27 representative. Until EU/UK orders are
// regular, those customers are served on WhatsApp when they come to us, and
// /international/uk redirects to /international (next.config.mjs).
//
// Keep every claim here safe to say to a customer:
// - Orders are taken on WhatsApp only; website checkout is India-only.
// - Courier, delivery time, shipping cost and any expected duty are confirmed
//   per order in the quote, so the text gives typical ranges, never promises.
// - Customs notes are general and point customers to their own rules; update
//   them if a country changes its import rules.

export const INTERNATIONAL_MARKETS = [
  {
    slug: 'usa',
    code: 'US',
    name: 'the USA',
    shortName: 'USA',
    adjective: 'American',
    currency: 'USD',
    cities: 'New York, New Jersey, California, Texas, Virginia, Illinois and every other state',
    title: 'Handmade Crochet Gifts Shipped to the USA from India',
    h1: 'Handmade Crochet Gifts, Shipped from India to the USA',
    description:
      'Order handmade crochet plushies, forever-flower bouquets and keychains from Mumbai, India, delivered to the USA. Pay in US dollars by bank transfer; shipping and any import duty are quoted before you pay.',
    intro:
      'Crochet plushies, forever flowers and custom keychains, made by hand in our Mumbai studio and shipped to homes across the United States. Order on WhatsApp, pay in US dollars, and get tracking all the way to your door.',
    occasions: [
      'Christmas and holiday gifts',
      "Valentine's Day bouquets that never wilt",
      "Mother's Day and birthdays",
      'Baby showers and graduations',
      'Diwali and Raksha Bandhan for family in the USA',
    ],
    payment:
      'Pay in US dollars from your US bank account, much like a domestic transfer. We send the account details with your quote.',
    customs:
      'The USA now charges import duty on almost all parcels from overseas, including small gifts. Before you pay, we tell you the expected duty and whether it is collected on delivery or included in your quote, so there are no surprises at the door.',
    delivery:
      'By express courier, parcels usually reach the USA within about a week of dispatch. A cheaper economy option is slower, often several weeks, so we recommend express for anything with a date.',
    popular: ['Anime and character plushies made to order', 'Rose and mixed forever-flower bouquets', 'Custom keychains with initials or pets'],
  },
  {
    slug: 'uae',
    code: 'AE',
    name: 'the UAE',
    shortName: 'UAE',
    adjective: 'UAE',
    currency: 'USD',
    cities: 'Dubai, Abu Dhabi, Sharjah, Ajman, Al Ain and across the Emirates',
    title: 'Handmade Crochet Gifts Delivered to Dubai & the UAE',
    h1: 'Handmade Crochet Gifts, Delivered to Dubai and the UAE',
    description:
      'Handmade crochet bouquets, plushies and keychains from Mumbai, delivered to Dubai, Abu Dhabi, Sharjah and across the UAE. Order on WhatsApp; shipping is quoted before you pay.',
    intro:
      'Mumbai to Dubai is a short hop, so our handmade crochet bouquets, plushies and keychains reach the UAE quickly. Order on WhatsApp, we quote the courier and total, and your gift arrives with tracking.',
    occasions: [
      'Eid gifts',
      'Diwali and Raksha Bandhan for family in the Gulf',
      'Birthdays and anniversaries',
      'Corporate and team gifts for UAE offices',
      'Forever flowers for desks and homes',
    ],
    payment:
      'Pay by bank transfer from your UAE bank account; we send the account details with your quote.',
    customs:
      'The UAE can charge customs duty and VAT on higher-value parcels, usually collected from the receiver. Small gift orders are generally straightforward; we mention it in your quote if your order is likely to attract duty.',
    delivery:
      'By express courier, parcels usually reach the UAE in a few working days after dispatch, among the fastest routes we ship.',
    popular: ['Forever-flower bouquets', 'Plushies for children and collectors', 'Custom name keychains for teams and families'],
  },
  {
    slug: 'canada',
    code: 'CA',
    name: 'Canada',
    shortName: 'Canada',
    adjective: 'Canadian',
    currency: 'CAD',
    cities: 'Toronto, Brampton, Mississauga, Vancouver, Surrey, Calgary, Montreal and across Canada',
    title: 'Handmade Crochet Gifts Shipped to Canada from India',
    h1: 'Handmade Crochet Gifts, Shipped from India to Canada',
    description:
      'Handmade crochet plushies, forever-flower bouquets and keychains from Mumbai, shipped to Toronto, Vancouver and across Canada. Pay in Canadian dollars by bank transfer; shipping quoted before you pay.',
    intro:
      'Handmade in Mumbai, delivered across Canada: crochet plushies, bouquets that never wilt and custom keychains. Order on WhatsApp, pay in Canadian dollars, and track your parcel to the door.',
    occasions: [
      'Christmas and holiday gifts',
      'Diwali and Raksha Bandhan for family in Canada',
      "Valentine's Day and Mother's Day",
      'Baby showers and birthdays',
    ],
    payment:
      'Pay in Canadian dollars from your Canadian bank account, much like a local transfer. We send the account details with your quote.',
    customs:
      'Canada can charge GST/HST and duty on parcels above a small value, usually collected from the receiver on delivery. We mention it in your quote when your order is likely to be charged.',
    delivery:
      'By express courier, parcels usually reach Canada within about a week of dispatch. We confirm the courier and expected time with your quote.',
    popular: ['Plushies and character amigurumi', 'Forever-flower bouquets', 'Custom keychains'],
  },
  {
    slug: 'australia',
    code: 'AU',
    name: 'Australia',
    shortName: 'Australia',
    adjective: 'Australian',
    currency: 'AUD',
    cities: 'Sydney, Melbourne, Brisbane, Perth, Adelaide and across Australia',
    title: 'Handmade Crochet Gifts Shipped to Australia from India',
    h1: 'Handmade Crochet Gifts, Shipped from India to Australia',
    description:
      'Handmade crochet forever flowers, plushies and keychains from Mumbai, India, shipped to Sydney, Melbourne and across Australia. Pay in Australian dollars; shipping quoted before you pay.',
    intro:
      'Crochet bouquets, amigurumi plushies and custom keychains, handmade in Mumbai and shipped to Australia. Order on WhatsApp and pay in Australian dollars.',
    occasions: [
      "Mother's Day (May) and Valentine's Day",
      'Christmas gifts',
      'Diwali and Raksha Bandhan for family in Australia',
      'Birthdays and new babies',
    ],
    payment:
      'Pay in Australian dollars from your Australian bank account, much like a local transfer. We send the account details with your quote.',
    customs:
      'Australia generally charges no import duty on parcels valued under AUD 1,000, though GST rules can apply. We include a clear invoice with every parcel.',
    delivery:
      'By express courier, parcels usually reach Australia within about a week of dispatch. We confirm the courier and expected time with your quote.',
    popular: ['Forever-flower bouquets', 'Plushies', 'Custom keychains'],
  },
  {
    slug: 'saudi-arabia',
    code: 'SA',
    name: 'Saudi Arabia',
    shortName: 'Saudi Arabia',
    adjective: 'Saudi',
    currency: 'USD',
    cities: 'Riyadh, Jeddah, Dammam, Al Khobar, Makkah, Madinah and other cities',
    title: 'Handmade Crochet Gifts Delivered to Saudi Arabia from India',
    h1: 'Handmade Crochet Gifts, Delivered to Saudi Arabia',
    description:
      'Handmade crochet bouquets, plushies and keychains from Mumbai, India, delivered to Riyadh, Jeddah, Dammam and across Saudi Arabia. Order on WhatsApp; shipping and import charges are quoted before you pay.',
    intro:
      'Crochet bouquets that never wilt, soft amigurumi plushies and custom keychains, handmade in our Mumbai studio and sent to Saudi Arabia by tracked courier. Order on WhatsApp and we quote everything before you pay.',
    occasions: [
      'Eid gifts for family and friends',
      'Diwali and Raksha Bandhan for Indian families in the Kingdom',
      'Birthdays, anniversaries and new babies',
      'Gifts for colleagues and office desks',
    ],
    payment:
      'Pay by bank transfer from your Saudi bank account; we send the account details with your quote.',
    customs:
      'Saudi Arabia charges VAT (15%) on most imported goods and may charge customs duty, usually collected from the receiver. We include a clear invoice with every parcel and mention expected charges in your quote.',
    delivery:
      'By express courier, parcels usually reach Saudi Arabia within about a week of dispatch. We confirm the courier and expected time with your quote.',
    popular: ['Forever-flower bouquets', 'Plushies for children', 'Custom name keychains'],
  },
  {
    slug: 'singapore',
    code: 'SG',
    name: 'Singapore',
    shortName: 'Singapore',
    adjective: 'Singapore',
    currency: 'SGD',
    cities: 'anywhere in Singapore',
    title: 'Handmade Crochet Gifts Shipped to Singapore from India',
    h1: 'Handmade Crochet Gifts, Shipped from India to Singapore',
    description:
      'Handmade crochet forever flowers, plushies and keychains from Mumbai, India, shipped anywhere in Singapore. Pay in Singapore dollars by bank transfer; shipping quoted before you pay.',
    intro:
      'Handmade crochet bouquets, plushies and keychains from our Mumbai studio, shipped to Singapore by tracked courier. Order on WhatsApp and pay in Singapore dollars.',
    occasions: [
      "Valentine's Day and anniversaries",
      'Deepavali and Raksha Bandhan for Indian families in Singapore',
      'Christmas and birthdays',
      "Teachers' Day and thank-you gifts",
    ],
    payment:
      'Pay in Singapore dollars from your Singapore bank account, much like a local transfer. We send the account details with your quote.',
    customs:
      'Singapore generally charges no GST at the border on parcels valued up to SGD 400 that arrive by air; above that, GST and any duty are collected from the receiver.',
    delivery:
      'By express courier, parcels usually reach Singapore within about a week of dispatch, often sooner. We confirm the courier and expected time with your quote.',
    popular: ['Forever-flower bouquets', 'Amigurumi plushies', 'Custom keychains'],
  },
];

export function marketBySlug(slug) {
  return INTERNATIONAL_MARKETS.find((m) => m.slug === slug) || null;
}
