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
// `sources` (optional) lists outside references. Only add a page after reading
// it and checking that it supports the claim.

import { BRAND, CITY } from './seo';
import { WHATSAPP_DISPLAY } from './contact';
import { GIFT_COMPARISON } from './gifts';

const PUBLISHED = '2026-11-18';

export const GUIDES = [
  {
    slug: 'crochet-gift-trends-2027',
    title: `Crochet Gift Trends 2027 in India, With Sources | ${BRAND}`,
    h1: 'Crochet and Handmade Gift Trends for 2027',
    kicker: 'Gift guide',
    description:
      'What is shaping handmade gifts in 2027: initials, bag and car charms, flowers that stay and richer colours. Real figures with sources, and our honest view.',
    intro:
      'Trend lists are easy to write and hard to check. This one separates what has a published figure behind it from what is only our opinion as a crochet studio, so you can judge for yourself.',
    published: '2027-01-02',
    updated: '2027-01-02',
    sections: [
      {
        h2: 'Quick answer',
        blocks: [
          { p: 'In 2027, handmade gifts are becoming more personal and smaller in scale: names and initials, charms for bags and cars, and gifts chosen for one person rather than one festival. Crochet itself is part of a wider return to offline hobbies. For a gift, the safest choice is still a piece that would mean something to them in any year.' },
        ],
      },
      {
        h2: 'What the figures say',
        blocks: [
          {
            table: {
              head: ['What is growing', 'The figure', 'What it means for a crochet gift'],
              rows: [
                ['Offline hobbies', 'Pinterest’s 2027 forecast names “Hobby Hangs”; searches for “cozy hobbies aesthetic” rose 130%', 'More people know how long crochet takes, and value it'],
                ['Names and initials', 'In the same forecast, searches for “monogram embroidery” rose 75%', 'An initial crocheted into a heart, or a colour that is theirs'],
                ['Gifts for one person', 'The founder of IGP says demand for occasion- and recipient-specific gifts grew 45%', 'A piece designed around someone, not a standard hamper'],
                ['Personalised gifts', 'Ferns N Petals says personalised products were up to 20% of its orders in early 2026', 'Ask for their flower, their pet or their colours'],
                ['Purple with berry red', 'Pinterest calls it “Royalberry”; searches for “royal purple outfit” rose 245%', 'A bouquet in plum, violet and deep red'],
              ],
            },
          },
          { p: 'A fair warning: Pinterest’s figures are worldwide and are given as percentages without the number of searches, and the other two come from companies that sell gifts. Read them as a direction, not as proof.' },
        ],
      },
      {
        h2: 'Small charms for bags and cars',
        blocks: [
          { p: 'We checked what Google suggests to people in India on 2 January 2027. “Crochet bag charm” is completed with “for women”, “price” and “flower”, and “crochet car hanging” with “for men” and “evil eye”. People are clearly looking for small handmade things they can see every day.' },
          { p: 'Our view: a charm is the best first crochet gift. It is light and personal, and it gets used.' },
        ],
      },
      {
        h2: 'Flowers that stay after the day',
        blocks: [
          { p: 'Fast delivery is growing quickly. Ferns N Petals reported nearly 100% yearly growth through quick-delivery apps in early 2026. Handmade cannot compete with that, and should not try. A crochet bouquet is for the opposite need: when you have three weeks and want something they will still have next year.' },
        ],
      },
      {
        h2: 'What we would not chase',
        blocks: [
          { ul: [
            'A character that is popular this month, unless the person truly loves it.',
            'A colour because it is in fashion. Their own favourite will last longer.',
            'The biggest size. A small piece with one right detail is usually remembered more.',
            'Very cheap “crochet”. It is often machine-made fabric that only looks like the real thing.',
          ] },
        ],
      },
    ],
    faqs: [
      { q: 'Is crochet still in trend in 2027?', a: 'Yes. Pinterest’s 2027 forecast includes crochet circles in a trend it calls “Hobby Hangs”, about spending time on offline hobbies together.' },
      { q: 'Which crochet gifts are popular in 2027?', a: 'Personalised pieces, such as a bouquet with an initial, small charms for bags and cars, and flowers that can be kept. The best choice still depends on the person.' },
      { q: 'Which colours are in trend for 2027?', a: 'Pinterest forecasts purple with red, which it calls “Royalberry”. Almost any bouquet can be made in plum, violet and berry shades, or simply in their favourite colour.' },
      { q: 'How early should I order a handmade gift?', a: `Allow 7 to 14 working days for making and 3 to 7 days for delivery in India. For a closer date, ask ${BRAND} on WhatsApp at ${WHATSAPP_DISPLAY} first.` },
    ],
    sources: [
      { claim: 'Hobby Hangs, monogram embroidery and Royalberry figures, and the limits of Pinterest’s data.', label: 'PPC Land: Pinterest’s 2027 forecast', href: 'https://ppc.land/pinterests-2027-forecast-21-trends-189-numbers-and-no-time-frame/' },
      { claim: 'Demand for occasion- and recipient-specific gifts grew 45%, according to IGP.', label: 'BW Marketing World, September 2026', href: 'https://www.bwmarketingworld.com/article/the-new-indian-gifting-is-personal-premium-purposeful-625085' },
      { claim: 'Personalised products and quick delivery at Ferns N Petals.', label: 'BW Retail World, February 2026', href: 'https://bwretailworld.com/sector/e-commerce-marketplaces/gen-z-drives-personalisation-quick-commerce-surge-in-indias-v-day-gifting-fnp-cmo' },
    ],
    related: [
      { href: '/gifts', label: 'Crochet gifts by person and occasion' },
      { href: '/collections/keychains', label: 'Crochet keychains and bag charms' },
      { href: '/commission', label: 'Commission a gift for one person' },
    ],
    products: ['handmade-crochet-rose-bouquet-with-custom-initial-heart', 'handmade-crochet-panda-car-hanging', 'handmade-crochet-sunflower-bouquet-keychain', 'crochet-mixed-flower-bouquet-19-forever-flowers'],
  },

  {
    slug: 'crochet-gifts-vs-other-gifts',
    title: `Crochet Gifts vs Flowers, Chocolates & Photo Gifts | ${BRAND}`,
    h1: 'Crochet Gifts vs Flowers, Chocolates and Photo Gifts',
    kicker: 'Gift guide',
    description:
      'How a handmade crochet gift compares with fresh flowers, chocolates and photo gifts: how long each lasts, how personal it is and how soon it arrives.',
    intro:
      'Flowers, chocolates and photo gifts are popular for good reasons. A handmade crochet gift does something different: it is designed around one person, and it stays. Here is how they compare, including when another gift is the better choice.',
    published: '2026-12-22',
    updated: '2026-12-22',
    sections: [
      {
        h2: 'Quick answer',
        blocks: [
          { p: 'Choose a handmade crochet gift when you want something made for one person that they can keep for years, and you have three to four weeks. Choose fresh flowers or chocolates when you need a gift today, and a printed photo gift when the picture itself is what matters.' },
        ],
      },
      { h2: 'Side-by-side comparison', blocks: [{ table: GIFT_COMPARISON }] },
      {
        h2: 'When a crochet gift is the right one',
        blocks: [
          { ul: [
            'An anniversary, a proposal or a first Valentine’s Day, when you want a reminder of the day that stays on the shelf.',
            'Someone who already has everything. A piece designed around them is not something they could have bought.',
            'Someone far away. Crochet travels by courier without wilting or melting.',
            'A story only the two of you know: a flower, a pet, a jumper, a character or an initial.',
          ] },
        ],
      },
      {
        h2: 'When to choose something else',
        blocks: [
          { p: 'If the occasion is this week, a piece made by hand will usually not be ready in time. If you are feeding a room full of people, chocolates are kinder. If they love the scent of flowers, yarn cannot replace it. Some people give both: fresh flowers on the day, and a crochet flower that remains afterwards.' },
        ],
      },
      {
        h2: 'What makes a crochet gift exclusive',
        blocks: [
          { p: `It is made after you ask for it. You tell us about the person, we agree the design, size, colours and price with you on WhatsApp, and one of our artists begins. Because every stitch is worked by hand, no two pieces come out exactly alike.` },
        ],
      },
    ],
    faqs: [
      { q: 'Is crochet a good gift?', a: 'Yes, when you want a gift that is personal and lasts. A crochet piece can be made in their colours or around their story, needs almost no care and keeps for years. It does need planning, because it is made by hand after you order.' },
      { q: 'Is a crochet gift better than flowers?', a: 'It lasts longer and can be personalised, but it has no natural scent and cannot be made the same day. For a keepsake choose crochet; for today choose fresh flowers.' },
      { q: 'How early should I order a handmade crochet gift?', a: `Allow 7 to 14 working days for making and 3 to 7 days for delivery in India, so about three to four weeks to be safe. For a closer date, ask ${BRAND} on WhatsApp at ${WHATSAPP_DISPLAY} before ordering.` },
    ],
    related: [
      { href: '/gifts', label: 'Crochet gifts by person and occasion' },
      { href: '/commission', label: 'Commission a gift for one person' },
      { href: '/guides/crochet-flowers-vs-real-flowers', label: 'Crochet bouquet vs real flowers' },
    ],
    products: ['handmade-crochet-white-elephant-plushie-amigurumi-toy', 'crochet-mixed-flower-bouquet-19-forever-flowers', 'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu', 'handmade-crochet-blue-and-white-mixed-flower-bouquet'],
  },

  {
    slug: 'crochet-flowers-vs-real-flowers',
    title: `Crochet Bouquet vs Real Flowers: Which Gift Lasts Longer? | ${BRAND}`,
    h1: 'Crochet Bouquet vs Real Flowers: Which Is the Better Gift?',
    kicker: 'Buyer guide',
    description:
      'Crochet (crosia) bouquets and fresh flowers compared honestly: how long each lasts, care, allergies, delivery time and which makes the better gift.',
    intro:
      'Fresh flowers and crochet flowers are both lovely gifts, but they suit different moments. Here is an honest side-by-side from a studio that makes crochet bouquets every week, including when fresh flowers are the better choice.',
    published: PUBLISHED,
    updated: '2026-12-22',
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
    sources: [
      { claim: 'Cut roses usually last between four and twelve days in a vase.', label: 'Illinois Extension: Help your Valentine’s flowers last longer', href: 'https://extension.illinois.edu/blogs/over-garden-fence/2020-02-10-help-your-valentines-flowers-last-longer' },
      { claim: 'Lilies are toxic to cats.', label: 'ASPCA: Toxic and non-toxic plants, Lily', href: 'https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/lily' },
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
      'How to wash crochet plushies, dust and spot-clean crochet (crosia) flowers, and store them so they keep their shape and colour for years.',
    intro:
      'Handmade crochet is easy to look after once you know a few rules. This is the same advice we give every customer when their order ships.',
    published: PUBLISHED,
    updated: '2026-12-29',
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
        h2: 'How to wash crochet plushies and keychains',
        blocks: [
{ p: 'Spot-clean first, in the same way as flowers. If a plushie needs a full wash, do it by hand:' },
          { ul: [
            'Fill a bowl with cool water and a little mild detergent.',
            'Press the plushie gently in the water. Do not scrub or twist it.',
            'Rinse in clean, cool water until the soap is gone.',
            'Roll it in a towel and squeeze the water out. Do not wring.',
            'Reshape it and dry it flat in the shade, turning it now and then, until the stuffing is dry too.',
          ] },
          { p: 'Avoid tumble dryers and ironing, which can melt acrylic yarn.' },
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
      { q: 'How do you wash a crochet plushie?', a: 'Hand-wash it in cool water with mild detergent, squeeze the water out inside a towel without wringing, reshape it and dry it flat in the shade. Do not tumble dry or iron it.' },
      { q: 'Can I wash a crochet flower bouquet?', a: 'Not by soaking or in a machine. Spot-clean with a damp cloth and mild soap, press dry with a towel and air-dry in the shade, because most stems contain wire.' },
      { q: 'Will crochet flowers fade?', a: 'Only slowly, and mainly in strong direct sunlight. Kept out of a sunny window, the colours last for years.' },
      { q: 'How do I remove dust from crochet flowers?', a: 'Use a soft, dry brush, such as a makeup brush, or a hair dryer on the cool setting every few weeks.' },
    ],
    sources: [
      { claim: 'Light fades dyes and weakens fibres, and dust builds up on textiles left on open display.', label: 'Museums Galleries Scotland: Caring for textile collections', href: 'https://www.museumsgalleriesscotland.org.uk/advice-article/caring-for-textile-collections/' },
      { claim: 'Textiles are best displayed away from direct sunlight, because lost colour cannot be restored.', label: 'North Carolina Historic Sites: Caring for your textiles', href: 'https://historicsites.nc.gov/resources/collections/artifact-care/caring-your-textiles' },
    ],
    related: [
      { href: '/collections/flowers', label: 'Shop crochet flowers' },
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
      { href: '/guides/crochet-flowers-vs-real-flowers', label: 'Crochet vs real flowers' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-teddy-bunny-face-keychain', 'handmade-crochet-sunflower-forever-flower', 'handmade-crochet-daisy-forever-flower', 'handmade-crochet-white-teddy-bunny-plushie'],
  },

  {
    slug: 'crochet-gift-ideas',
    title: `Handmade Crochet Gift Ideas for Every Occasion in India | ${BRAND}`,
    h1: 'Handmade Crochet Gift Ideas for Every Occasion',
    kicker: 'Gift guide',
    description:
      'Crochet (crosia) gift ideas for birthdays, anniversaries, Valentine’s Day, farewells and baby showers, and how to make each one personal.',
    intro:
      'Not sure which handmade crochet gift to choose? These are the pieces customers order most for each occasion, and what to ask for when you want it personalised.',
    published: PUBLISHED,
    updated: '2026-12-22',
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
                ['Baby shower or newborn', 'Soft amigurumi plushie', 'Nursery colours, with stitched eyes instead of small parts'],
                ['Return gifts and parties', 'Keychains and single flowers', 'Theme colours, in quantity'],
                ['Corporate and team gifts', 'Keychains, desk flowers, mascot plushies', 'Brand colours or your mascot'],
              ],
            },
          },
        ],
      },
      {
        h2: 'Small gifts with the same handwork',
        blocks: [
          { p: 'Keychains, single forever flowers and small plushies are made with the same care as our large bouquets. They suit a first gift, a desk or a whole team. Our gift pages show pieces picked for each person and occasion.' },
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
      { href: '/gifts', label: 'Handmade gifts by person and occasion' },
      { href: '/collections/custom', label: 'Custom crochet orders' },
      { href: '/bulk-orders', label: 'Bulk and corporate orders' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-chick-keychain', 'handmade-crochet-football-keychain', 'custom-crochet-hedgehog-keychain', 'crochet-earth-globe-handmade-earth-amigurumi'],
  },

  {
    slug: 'crosia-vs-crochet',
    title: `Crosia vs Crochet: Meaning in English, Difference & Uses | ${BRAND}`,
    h1: 'What Is Crosia? Crosia vs Crochet, the Crosia Needle and Real Handmade Work',
    kicker: 'Explainer',
    description:
      'Is crosia the same as crochet? What crosia means in English, how Indian crosia work compares, and which crosia needle to use.',
    intro:
      'If you grew up in India, you may know crochet as “crosia”, the word used for the craft and for its hook. Here is what it means, and how to tell genuine handmade crosia work from mass-produced lookalikes.',
    published: PUBLISHED,
    updated: '2026-12-22',
    sections: [
      {
        // Featured-snippet answer (40–55 words) for "crosia in English".
        h2: 'Quick answer: what is crosia called in English?',
        blocks: [
          { p: 'Crosia is called crochet in English. In India, “crosia” (also spelled krosia or kroshia) means both the craft of looping yarn or thread into fabric with a single hooked needle and the needle itself, the crochet hook. Crosia flowers, toys and doilies are simply crochet flowers, toys and doilies.' },
        ],
      },
      {
        h2: 'What is crosia?',
        blocks: [
          { p: 'Crosia is the name used across India for crochet, the craft of making fabric by pulling loops of yarn through each other with a single hooked needle. Crosia work includes flowers, bouquets, toys, keychains, doilies and covers, all made by hand one stitch at a time.' },
        ],
      },
      {
        h2: 'Is crosia the same as crochet?',
        blocks: [
          { p: 'Yes. “Crosia” is the common Indian name for crochet. It refers both to the craft and to the hooked needle used to make it (often called a crosia needle or crosia hook). Crosia flowers, crosia bouquets and crosia toys are the same thing as crochet flowers, crochet bouquets and crochet plushies.' },
        ],
      },
      {
        h2: 'What is a crosia needle?',
        blocks: [
          { p: 'A crosia needle is a crochet hook: one short needle with a small hook at the tip, used to pull the yarn through each loop. Its size is given in millimetres, and the right size depends on the yarn.' },
          { ul: [
            'Thin cotton thread (doilies, fine lace): steel hooks of about 0.6 to 1.75 mm.',
            'Regular cotton or acrylic yarn (flowers, keychains, small toys): about 2 to 4 mm.',
            'Thick or chunky yarn (blankets, chenille plushies): about 5 mm and up.',
          ] },
          { p: 'For amigurumi toys, makers often use a hook a little smaller than the yarn label suggests, so the stitches stay tight and the stuffing does not show through.' },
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
          { p: `Every ${BRAND} piece is crocheted by hand in India from soft cotton and acrylic yarn, one stitch at a time. Nothing is machine-knitted or bought in and resold. Pieces are made to order, so you can choose colours, and the studio was founded in 2024 by crochet artist Nidhi Tripathi.` },
        ],
      },
    ],
    faqs: [
      { q: 'What is crosia in English?', a: 'Crosia is crochet. In India the word is used for both the craft and the hook used to make it.' },
      { q: 'Where can I buy handmade crosia flowers online in India?', a: `${BRAND} sells handmade crochet (crosia) flowers, bouquets, plushies and keychains online, crocheted by hand in India and delivered across India.` },
      { q: 'Can crochet be made by machine?', a: 'True crochet stitches are made by hand. Mass-produced items that look like crochet are usually knitted or made from machine-made fabric.' },
    ],
    sources: [
      { claim: 'The word crochet comes from French, where it means a hook.', label: 'Merriam-Webster: Crochet', href: 'https://www.merriam-webster.com/dictionary/crochet' },
      { claim: 'Hook numbers and letters vary between makers, so go by the millimetre size.', label: 'Craft Yarn Council: Hooks and needles', href: 'https://www.craftyarncouncil.com/standards/hooks-and-needles' },
    ],
    related: [
      { href: '/collections/flowers', label: 'Shop crosia flowers' },
      { href: '/collections/bouquet', label: 'Shop crosia bouquets' },
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
    ],
    // Product pages featured on this guide (fetched from the database; missing or
    // inactive ones are skipped).
    products: ['handmade-crochet-deer-plushie', 'handmade-crochet-strawberry-keychain', 'crochet-earth-globe-handmade-earth-amigurumi', 'handmade-crochet-blue-and-white-mixed-flower-bouquet'],
  },

  // ---- Added 1 Dec 2026 for searches already showing in Search Console:
  // "crochet plushies price", "custom crochet keychain", "crochet plushies".

  // Added 29 Dec 2026: "crochet mumbai", "crochet flowers near me" and "best
  // crochet and gifts in mumbai" had views but no page of their own.
  // Do not add a walk-in shop, same-day delivery or area pages: not true.
  {
    slug: 'crochet-gifts-in-mumbai',
    title: `Crochet Gifts in Mumbai: Where to Buy & How to Order | ${BRAND}`,
    h1: 'Handmade Crochet Gifts in Mumbai: Where to Buy and How to Order',
    kicker: 'Mumbai guide',
    description:
      'Where to buy handmade crochet in Mumbai: flowers, bouquets, plushies and custom gifts, with live prices, delivery times and how to spot real crochet.',
    intro:
      'You can buy handmade crochet in Mumbai from studios that take orders online, at craft markets and on marketplaces. Nidsscrochet is a Mumbai crochet studio: you order on this website or on WhatsApp, and we deliver to your door. Our bouquets cost {price:Bouquets} and our keychains {price:Keychains}.',
    published: '2026-12-29',
    updated: '2026-12-29',
    sections: [
      {
        h2: 'Where to buy crochet in Mumbai',
        blocks: [
          { p: 'Each option suits a different need. The main questions are how soon you need it and whether you want it made for one person.' },
          { table: {
            head: ['Where', 'Good for', 'Keep in mind'],
            rows: [
              ['A crochet studio', 'Custom colours, characters and gifts for one person', 'Made to order, so plan ahead. Ours take 7 to 14 working days'],
              ['Craft fairs and pop-up markets', 'Seeing and feeling the piece before you buy', 'You choose from what is on the table that day'],
              ['Online marketplaces', 'Ready pieces that ship quickly', 'Check that it is hand crochet, and read the reviews with photos'],
              ['A crochet workshop', 'Making a gift yourself', 'Allow time to learn. A first bouquet is slow work'],
            ],
          } },
        ],
      },
      {
        h2: 'How to order from our Mumbai studio',
        blocks: [
          { ul: [
            'Ready designs: choose a piece in the shop and pay by UPI, card or netbanking.',
            'Custom pieces: send a photo, a colour or an idea on WhatsApp. We agree the design, price and date before you pay.',
            'Your date: every piece is made to order and leaves in 7 to 14 working days. Ask first if you need it for a birthday or anniversary.',
            'Delivery: to your door in Mumbai, Thane, Navi Mumbai and across India. We do not offer same-day delivery.',
          ] },
        ],
      },
      {
        h2: 'Crochet gifts to choose from',
        blocks: [
          { ul: [
            'Crochet flower bouquets for birthdays and anniversaries, because they never wilt.',
            'Plushies and teddies for someone who would like something soft to keep.',
            'Keychains for friends, colleagues and return gifts.',
            'Dolls made to look like a couple, from a photo.',
          ] },
        ],
      },
      {
        h2: 'How to tell real hand crochet from machine-made',
        blocks: [
          { ul: [
            'Look for small differences between stitches. Perfectly identical rows usually mean a machine.',
            'Ask for a photo of the piece being made. A real maker can show you one.',
            'Ask if the colour can be changed. If nothing can change, it is probably ready stock.',
            'Be careful with very low prices. A bouquet takes hours, flower by flower.',
          ] },
        ],
      },
    ],
    faqs: [
      { q: 'Where can I buy handmade crochet flowers in Mumbai?', a: 'Nidsscrochet, a crochet studio in Mumbai, makes crochet flowers and bouquets by hand and delivers across the city. Bouquets cost {price:Bouquets}. Order on nidsscrochet.in or on WhatsApp.' },
      { q: 'Is there a crochet shop near me in Mumbai?', a: `Nidsscrochet takes orders online rather than over a shop counter. Choose a piece on the website, or message ${WHATSAPP_DISPLAY} on WhatsApp for a custom one, and it is delivered to your door.` },
      { q: 'Can I get a crochet bouquet the same day in Mumbai?', a: 'Not from us. Every bouquet is crocheted to order and leaves in 7 to 14 working days. If your date is close, message us first and we will tell you honestly whether it can be done.' },
      { q: 'Can I get a custom crochet gift made in Mumbai?', a: 'Yes. Send a photo, character or colours on WhatsApp. We confirm the design, price and date before you pay.' },
    ],
    related: [
      { href: '/collections/flowers', label: 'Shop crochet flowers' },
      { href: '/collections/bouquet', label: 'Shop crochet bouquets' },
      { href: '/commission', label: 'Commission a custom piece' },
      { href: '/guides/handmade-crochet-price-india', label: 'See the full price list' },
    ],
    products: ['crochet-mixed-flower-bouquet-19-forever-flowers', 'handmade-crochet-deer-plushie', 'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu', 'handmade-crochet-rose-bouquet-with-custom-initial-heart'],
  },

  {
    slug: 'handmade-crochet-price-india',
    title: `Crochet Price List India: Keychains, Plushies & Bouquets | ${BRAND}`,
    h1: 'How Much Does Handmade Crochet Cost in India?',
    kicker: 'Price guide',
    description:
      'Live crochet price list for India: every keychain, plushie, flower, bouquet and doll we make, why prices differ, and how to get a custom quote.',
    intro:
      'At Nidsscrochet, handmade crochet keychains cost {price:Keychains}, plushies {price:Plushies} and bouquets {price:Bouquets}. These are our live shop prices, with every piece listed below.',
    published: '2026-12-01',
    updated: '2027-01-02',
    // Filled from the live catalogue on every rebuild, so the numbers never go stale.
    priceList: true,
    sections: [
      {
        h2: 'Why prices range so widely',
        blocks: [
          { p: 'Every piece is crocheted by hand, stitch by stitch, so the price mostly reflects making time. A small keychain is a few hours of work; a large plushie or a full bouquet can take several days.' },
          { ul: [
            'Size and stitch count: bigger pieces need more rounds and more yarn.',
            'Detail: faces, embroidery, multiple colours and small parts take longer than a plain shape.',
            'Number of pieces: a bouquet is many flowers made one by one, then arranged and wrapped.',
            'Yarn: plush chenille and good cotton yarn cost more than basic acrylic, and look and feel better.',
            'Custom design: a piece made from your photo or character needs design time before making starts.',
          ] },
        ],
      },
      {
        h2: 'Why handmade costs more than cheap “crochet” online',
        blocks: [
          { p: 'Very low prices usually mean machine-made fabric or mass-produced imports that only look like crochet. Genuine hand crochet takes hours per piece, so it cannot be sold at factory prices. In return you get a piece that is made for you, can be customised, and lasts for years.' },
        ],
      },
      {
        h2: 'Delivery and bulk prices',
        blocks: [
          { p: 'Shipping is charged by order value and is free above a set amount; the exact rates are shown at checkout and on our shipping page. Ordering for a team, an event or a shop? Bulk orders start from 20 soft toys, 30 single flowers or 40 keychains, with prices quoted per order.' },
        ],
      },
      {
        h2: 'Getting a custom quote',
        blocks: [
          { p: 'Send a photo or idea on WhatsApp with the colours and the date you need it by. We confirm the design, exact price and timeline before you pay anything, and an advance confirms the order.' },
        ],
      },
    ],
    faqs: [
      { q: 'How much does a crochet plushie cost in India?', a: 'At Nidsscrochet, handmade crochet plushies cost {price:Plushies}. Large or detailed amigurumi cost more because they take days to make.' },
      { q: 'How much does a crochet keychain cost?', a: 'Our handmade crochet keychains cost {price:Keychains}. Characters and custom designs cost more than simple shapes because they need more detail.' },
      { q: 'What is the price of a crochet flower bouquet?', a: 'Our crochet bouquets cost {price:Bouquets}, depending on the number of flowers. Single flowers and flower pots cost {price:Single flowers & pots}.' },
      { q: 'How much do crochet dolls cost?', a: 'Our handmade crochet dolls cost {price:Dolls}. Dolls made to look like someone are quoted from your photo.' },
      { q: 'Why is handmade crochet expensive?', a: 'Each piece is crocheted by hand, one stitch at a time, which takes hours or days. Cheap “crochet” products are usually machine-made imitations.' },
      { q: 'Do you give discounts on bulk orders?', a: 'Yes. Shops get wholesale prices and bulk gifting orders are quoted per order, from 20 soft toys, 30 single flowers or 40 keychains. The more pieces you order, the bigger the discount.' },
    ],
    related: [
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
      { href: '/collections/keychains', label: 'Shop crochet keychains' },
      { href: '/gifts', label: 'Handmade gifts by person and occasion' },
      { href: '/bulk-orders', label: 'Bulk and wholesale prices' },
    ],
    products: ['handmade-crochet-strawberry-keychain', 'handmade-crochet-penguin-plushie-cute-amigurumi-toy', 'handmade-crochet-sunflower-forever-flower', 'handmade-crochet-rose-bouquet'],
  },

  {
    slug: 'custom-crochet-keychains',
    title: `Custom Crochet Keychains & Bag Charms: Ideas & Price | ${BRAND}`,
    h1: 'Custom Crochet Keychains and Bag Charms: Ideas, Price and How to Order',
    kicker: 'Custom orders',
    description:
      'Get a custom crochet (crosia) keychain or bag charm made from your pet, favourite character, initials or colours: ideas, live prices, making time and how to order.',
    intro:
      'A custom crochet keychain is one of the most personal small gifts you can give: a tiny version of a pet, a favourite character or an inside joke, made by hand. Here is how it works.',
    published: '2026-12-01',
    updated: '2027-01-02',
    priceList: ['Keychains'],
    sections: [
      {
        h2: 'Custom keychain ideas',
        blocks: [
          { ul: [
            'Your pet: a dog, cat, hamster or rabbit in its own colours.',
            'Favourite characters from anime, cartoons and games, made as fan pieces.',
            'Food and fruit: strawberries, coffee cups, sushi, cupcakes.',
            'Flowers: a sunflower, rose or daisy, or a mini bouquet charm.',
            'Couple keychains: two matching pieces, one for each of you.',
            'Initials or a small heart in someone’s favourite colours.',
          ] },
          { p: 'Recent custom keychains include a hedgehog made from a customer’s reference photo and a Courage the Cowardly Dog charm.' },
        ],
      },
      {
        h2: 'Keychain or bag charm?',
        blocks: [
          { p: 'They are the same handwork, used differently. A keychain lives in a pocket and is handled all day, so choose a compact shape without long ears or petals. A bag charm hangs in the open, so it can be softer and more detailed: a flower, a little bouquet or an animal with ears.' },
          { ul: [
            'For a tote or handbag: pick one colour from the bag and one that stands out.',
            'For a school or college bag: a tightly stitched shape wears best.',
            'For a zip puller: keep it small, so that it does not catch.',
            'Tell us if you need a longer chain or a clip instead of a ring.',
          ] },
        ],
      },
      {
        h2: 'How to order',
        blocks: [
          { ul: [
            `Send a photo or reference on WhatsApp at ${WHATSAPP_DISPLAY}, with colours and any details.`,
            'We confirm what can be made, the price and the timeline before you pay.',
            'Your keychain is crocheted by hand once the order is confirmed.',
            'It is shipped across India from Mumbai.',
          ] },
        ],
      },
      {
        h2: 'Price and making time',
        blocks: [
          { p: 'Simple shapes cost less than detailed characters. Our current keychain prices are shown below. Custom keychains usually take 7 to 14 days to make, plus delivery, so message early if you need it by a date.' },
        ],
      },
      {
        h2: 'Keychains in bulk',
        blocks: [
          { p: 'Custom keychains make great return gifts, team gifts and merchandise. Bulk orders start from 40 keychains, with mixed designs, and can be made in your theme or brand colours.' },
        ],
      },
    ],
    faqs: [
      { q: 'Can you make a crochet keychain of my pet?', a: 'Yes. Send a clear photo of your pet on WhatsApp and we will tell you what can be made, the price and how long it will take.' },
      { q: 'How much does a crochet bag charm cost?', a: 'The same as our keychains: {price:Keychains}. A custom charm is quoted from your photo or idea.' },
      { q: 'How long does a custom crochet keychain take?', a: 'Usually 7 to 14 days to make, plus delivery time within India.' },
      { q: 'Can I order custom keychains in bulk?', a: 'Yes. From 40 keychains, in your colours or design, with prices quoted per order.' },
    ],
    related: [
      { href: '/collections/keychains', label: 'Shop crochet keychains' },
      { href: '/collections/custom', label: 'Custom crochet orders' },
      { href: '/bulk-orders/return-gifts', label: 'Keychains as return gifts' },
    ],
    products: ['custom-crochet-hedgehog-keychain', 'courage-the-cowardly-dog-crochet-keychain', 'handmade-crochet-strawberry-keychain', 'handmade-crochet-chick-keychain'],
  },

  {
    slug: 'crochet-plushies-buying-guide',
    title: `Crochet Plushies Buying Guide: Safety, Care & Gifting | ${BRAND}`,
    h1: 'Crochet Plushies Buying Guide: Safety, Care and Gifting',
    kicker: 'Buying guide',
    description:
      'Before you buy a handmade crochet plushie (amigurumi) in India: what it is made of, safety for babies and children, care, price and gifting.',
    intro:
      'Crochet plushies, also called amigurumi, are soft toys crocheted by hand. They feel different from shop-bought stuffed toys, so here is what to know before you buy one.',
    published: '2026-12-01',
    updated: '2026-12-22',
    priceList: ['Plushies'],
    sections: [
      {
        h2: 'What is a crochet plushie?',
        blocks: [
          { p: 'Amigurumi is the Japanese name for small crocheted stuffed toys. Each one is worked in tight spiral rounds of yarn so the stuffing stays inside, then shaped, stuffed and finished by hand. The result is firmer and more textured than a fabric teddy, and every piece is slightly different.' },
        ],
      },
      {
        h2: 'Are crochet plushies safe for babies and kids?',
        blocks: [
          { p: 'Plushies are made from soft yarn and stuffing, but handmade toys can include small details such as safety eyes. Supervise children under three. If the plushie is for a baby or toddler, tell us when you order and we will finish it with fully stitched features instead.' },
        ],
      },
      {
        h2: 'Choosing the right plushie',
        blocks: [
          { ul: [
            'For hugging and kids: a soft chenille-yarn plushie, such as a teddy or bunny.',
            'For a desk or shelf: a small detailed amigurumi or a character.',
            'For fans: anime, cartoon and game characters, made as fan pieces.',
            'For a car: a small hanging plushie for the rear-view mirror.',
            'Something unique: a custom plushie of a pet or favourite animal from your photo.',
          ] },
        ],
      },
      {
        h2: 'Care',
        blocks: [
          { p: 'Spot-clean with a damp cloth and mild soap, and air-dry in the shade. Avoid machine washing, tumble drying and ironing, and keep plushies out of long direct sunlight so the colours stay bright.' },
        ],
      },
    ],
    faqs: [
      { q: 'What is the difference between amigurumi and a normal stuffed toy?', a: 'Amigurumi is crocheted by hand from yarn in tight rounds, so it is firmer, more textured and one of a kind. Normal stuffed toys are sewn from machine-made fabric.' },
      { q: 'Can I get a custom crochet plushie made?', a: 'Yes. Send a photo of your pet, character or idea on WhatsApp, and we confirm the design, price and timeline before you order.' },
      { q: 'How do I wash a crochet plushie?', a: 'Spot-clean with a damp cloth and mild soap and air-dry it. Do not machine-wash or tumble-dry it.' },
    ],
    sources: [
      { claim: 'Small parts are a choking hazard for children under three, so toys made for that age must not contain them.', label: 'US Consumer Product Safety Commission: Small parts ban', href: 'https://www.cpsc.gov/Business--Manufacturing/Business-Education/Business-Guidance/Small-Parts-for-Toys-and-Childrens-Products' },
    ],
    related: [
      { href: '/collections/plushies', label: 'Shop crochet plushies' },
      { href: '/guides/how-to-care-for-crochet-flowers', label: 'Full care guide' },
      { href: '/guides/handmade-crochet-price-india', label: 'Crochet price guide' },
    ],
    products: ['handmade-crochet-penguin-plushie-cute-amigurumi-toy', 'handmade-crochet-deer-plushie', 'handmade-crochet-turtle-plushie-amigurumi-toy', 'handmade-crochet-white-teddy-bunny-plushie'],
  },
  {
    slug: 'buying-handmade-crochet-from-india-abroad',
    title: `Buying Crochet from India: Shipping, Customs & Payment | ${BRAND}`,
    h1: 'Buying Handmade Crochet from India When You Live Abroad',
    kicker: 'International buyer guide',
    description:
      'How ordering handmade crochet from India works: delivery times, shipping costs, import duty, paying in your own currency and avoiding scams.',
    intro:
      'Indian handmade crochet costs far less than similar pieces made in the USA, Europe or the Gulf, but ordering from abroad raises fair questions about delivery, customs and payment. Here is how it works with us, including the parts that cost extra.',
    published: '2026-12-14',
    updated: '2026-12-22',
    sections: [
      {
        h2: 'Quick answer',
        blocks: [
          { p: `Message us on WhatsApp with what you want and your country. We quote the piece, the international shipping and the expected delivery date before you pay anything. You pay by bank transfer in your own currency, we make the piece by hand in India in 7 to 14 days, then send it by tracked courier. Import duty or VAT, where your country charges it, is paid by the receiver.` },
        ],
      },
      {
        h2: 'Delivery time',
        blocks: [
          { table: {
            head: ['Step', 'Usual time'],
            rows: [
              ['Making your piece by hand', '7 to 14 working days'],
              ['Express courier to the USA, UAE, Canada, Australia, Saudi Arabia or Singapore', 'About 4 to 8 days'],
              ['Economy post', 'Often 2 to 5 weeks, sometimes longer'],
            ],
          } },
          { p: 'For a birthday or festival abroad, message us about four weeks ahead. We recommend express courier for anything with a date: economy post is cheaper but can be slow and unpredictable.' },
        ],
      },
      {
        h2: 'Shipping cost',
        blocks: [
          { p: 'International shipping depends on the parcel weight and the destination, so we quote it with every order before you pay. Small pieces like keychains cost little to send; a large bouquet or plushie needs a bigger box and costs more. Ordering several pieces together in one parcel is the cheapest way to ship.' },
        ],
      },
      {
        h2: 'Customs and import duty',
        blocks: [
          { p: 'Every parcel travels with a clear invoice that lists what is inside and its value. Whether the receiver pays anything depends on the destination country and the parcel value:' },
          { ul: [
            'USA: import duty now applies to almost all parcels from overseas, including small gifts; we tell you the expected amount before you pay.',
            'UAE and Saudi Arabia: VAT (5% in the UAE, 15% in Saudi Arabia) and sometimes duty, usually collected on delivery.',
            'Canada and Australia: GST and duty apply above set values.',
            'Singapore: usually nothing to pay at the border on air parcels up to SGD 400.',
          ] },
          { p: 'Rules change, so we confirm the current position for your country with your quote. We never under-declare the value of a parcel.' },
        ],
      },
      {
        h2: 'Paying from abroad, safely',
        blocks: [
          { p: 'You pay by bank transfer in your own currency (US, Canadian, Australian or Singapore dollars and more), much like a local payment, through a regulated cross-border payment service. We send the details with your quote.' },
          { ul: [
            'We never ask for card numbers, passwords or one-time codes on WhatsApp.',
            `Only trust payment details sent from our official WhatsApp number, ${WHATSAPP_DISPLAY}.`,
            'You get a written quote and an invoice for every order.',
          ] },
        ],
      },
      {
        h2: 'How to tell a genuine Indian crochet maker',
        blocks: [
          { ul: [
            'Real photos and videos of the actual pieces, not stock images.',
            'A named business with a physical location and a registration (we are Udyam-registered and hold an Import Export Code).',
            'Clear terms for damage in transit and custom orders, written down before you pay.',
            'Reviews from real customers you can read.',
          ] },
        ],
      },
    ],
    faqs: [
      { q: 'Do you ship handmade crochet outside India?', a: 'Yes. We ship to the USA, UAE, Canada, Australia, Saudi Arabia, Singapore and other countries by tracked courier. Orders from abroad are taken on WhatsApp.' },
      { q: 'Who pays import duty on my parcel?', a: 'The receiver pays any import duty or VAT the destination country charges. We tell you what to expect when we quote.' },
      { q: 'Can I order on the website from abroad?', a: 'Website checkout delivers within India only. For delivery abroad, message us on WhatsApp and we quote everything before you pay.' },
      { q: 'What if my parcel arrives damaged?', a: 'Message us soon after delivery with an unboxing photo or video showing the damage, and we will make it right, as set out in our Shipping and Returns policy.' },
    ],
    sources: [
      { claim: 'USA: the duty-free exemption for low-value parcels sent by post is suspended.', label: 'US Federal Register, June 2026', href: 'https://www.federalregister.gov/documents/2026/06/24/2026-12669/indefinite-suspension-of-the-de-minimis-exemption-for-mail-shipments-and-new-postal-informal-entry' },
      { claim: 'Canada: how duty and tax are worked out on parcels.', label: 'Canada Border Services Agency: Importing by mail or courier', href: 'https://www.cbsa-asfc.gc.ca/import/courier/menu-eng.html' },
      { claim: 'Australia: what applies to goods above and below AUD 1,000.', label: 'Australian Border Force: Buying online', href: 'https://www.abf.gov.au/buying-online/buying-online' },
      { claim: 'Singapore: GST relief on air and postal parcels worth up to SGD 400.', label: 'Singapore Customs: Paying GST and duty for postal and courier items', href: 'https://www.customs.gov.sg/personal-shipment/buying-from-overseas/paying-gst-duty-for-postal-courier-items/' },
    ],
    related: [
      { href: '/international', label: 'International orders' },
      { href: '/send-gifts-to-india', label: 'Send a gift to India from abroad' },
      { href: '/shipping-and-returns', label: 'Shipping and returns' },
      { href: '/guides/handmade-crochet-price-india', label: 'Crochet price guide' },
    ],
  },
];

export const getGuide = (slug) => GUIDES.find((guide) => guide.slug === slug) || null;

// Which guides each collection page links to (by collection slug).
const GUIDES_BY_COLLECTION = {
  bouquet: ['crochet-flowers-vs-real-flowers', 'how-to-care-for-crochet-flowers', 'handmade-crochet-price-india'],
  flowers: ['crochet-gifts-in-mumbai', 'crochet-flowers-vs-real-flowers', 'how-to-care-for-crochet-flowers'],
  plushies: ['crochet-plushies-buying-guide', 'handmade-crochet-price-india', 'crochet-gift-ideas'],
  keychains: ['custom-crochet-keychains', 'handmade-crochet-price-india', 'crochet-gift-ideas'],
  covers: ['how-to-care-for-crochet-flowers', 'crosia-vs-crochet'],
  custom: ['custom-crochet-keychains', 'handmade-crochet-price-india', 'crochet-gift-ideas'],
};

export const guidesForCollection = (collectionSlug) =>
  (GUIDES_BY_COLLECTION[collectionSlug] || ['crochet-gift-ideas', 'crosia-vs-crochet'])
    .map(getGuide)
    .filter(Boolean);
