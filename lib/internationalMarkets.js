// lib/internationalMarkets.js
// Country landing pages under /international/<slug>. Picked from Search
// Console and site analytics (Dec 2026): the USA sends the most overseas
// visitors (New York and Virginia), then the UAE, UK, Canada and Australia.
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
    slug: 'uk',
    code: 'GB',
    name: 'the UK',
    shortName: 'UK',
    adjective: 'British',
    currency: 'GBP',
    cities: 'London, Birmingham, Manchester, Leicester, Leeds, Glasgow and across the UK',
    title: 'Handmade Crochet Gifts Shipped to the UK from India',
    h1: 'Handmade Crochet Gifts, Shipped from India to the UK',
    description:
      'Handmade crochet forever flowers, plushies and keychains from Mumbai, India, shipped to London and across the UK. Pay in pounds by bank transfer; shipping is quoted before you pay.',
    intro:
      'From our Mumbai studio to homes across the UK: crochet bouquets that never wilt, cuddly amigurumi plushies and custom keychains. Order on WhatsApp and pay in pounds sterling.',
    occasions: [
      "Mother's Day (March) and Valentine's Day",
      'Christmas gifts',
      'Diwali and Raksha Bandhan for family in the UK',
      'Birthdays, new babies and get-well gifts',
    ],
    payment:
      'Pay in pounds sterling from your UK bank account, much like a local transfer. We send the account details with your quote.',
    customs:
      'The UK charges VAT on most imported parcels, and sometimes duty; the courier usually collects it from the receiver, often with a small handling fee. We include a clear invoice so clearance is quick.',
    delivery:
      'By express courier, parcels usually reach the UK within about a week of dispatch. We confirm the courier and expected time with your quote.',
    popular: ['Rose and tulip forever-flower bouquets', 'Amigurumi plushies', 'Personalised keychains'],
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
];

export function marketBySlug(slug) {
  return INTERNATIONAL_MARKETS.find((m) => m.slug === slug) || null;
}
