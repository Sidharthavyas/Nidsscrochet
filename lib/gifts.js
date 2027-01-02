// lib/gifts.js
// Premium gift pages (/gifts and /gifts/[slug]), Dec 2026.
//
// Why: Search Console showed 410 gift impressions and 0 clicks in 3 months,
// because no page was about a person or an occasion. Google India's own
// suggestions show what people type: "handmade gifts for girlfriend",
// "handmade gift for best friend", "mothers day gift handmade", "gift for long
// distance girlfriend", "anniversary gift for wife". See
// Gifting-SEO-Plan-2026-12.md in the project folder.
//
// Positioning (owner, Dec 2026): premium only. Pages lead with the fuller,
// higher-value pieces, never with "cheap" or "budget" framing, and there are
// no price-band gift pages.
//
// Each page picks its own real products by name, so the pages never become
// copies of each other (Google treats near-identical landing pages as doorway
// pages). Character and brand-name pieces are never listed on gift pages.

import { WHATSAPP_DISPLAY } from './contact';
import { CITY } from './seo';
import { MIN_ORDER } from './bulkOrders';

const CHARACTERS =
  /spider|naruto|kirby|kageyama|tobio|courage|kenpachi|bleach|minion|stitch|haikyuu|goggle buddy/i;

const MAKE_AND_DELIVER =
  'Every piece is crocheted to order, which takes 7 to 14 working days, and then usually reaches any address in India within 3 to 7 days.';

// Order-by dates are worked back from the occasion: up to 14 working days to
// make, plus delivery. Update them each year.
export const GIFT_PAGES = [
  {
    slug: 'valentines-day',
    nav: "Valentine's Day",
    title: "Handmade Valentine's Day Gifts That Last Forever | Nidsscrochet",
    h1: "Handmade Valentine's Day Gifts That Last Forever",
    kicker: "Valentine's Day, 14 February",
    metaDescription:
      "Premium handmade crochet Valentine's gifts: rose bouquets, initial-heart bouquets, couple dolls and plushies that never wilt. Made in India, delivered across India.",
    intro:
      'Fresh roses are gone in a week. A crochet rose bouquet, a pair of couple dolls or a bunny tucked into flowers stays on the shelf for years, as a reminder of the day. Every piece here is crocheted by hand by our artists, one stitch at a time.',
    orderUntil: '2027-01-20',
    orderByShort: "For Valentine's Day, please order by 20 January 2027.",
    orderBy:
      "For Valentine's Day, place made-to-order pieces by 20 January 2027. Pieces that are already made can ship sooner, so message us to check before you order.",
    orderPassed:
      "The order date for this Valentine's Day has passed. Message us before ordering and we will tell you what can still arrive in time.",
    match: /rose|heart|tulip|couple|bunny in bloom|plushie bouquet|teddy/i,
    exclude: /keychain/i,
    sections: [
      {
        h: 'Why a crochet gift for Valentine’s Day?',
        p: 'Because it is the one gift that is still there in March. A handmade crochet bouquet never needs water, never drops petals and keeps its colour for years. It also says something a shop-bought gift cannot: that someone spent hours making it, by hand, for this one person.',
      },
      {
        h: 'Gifts for each day of Valentine’s week',
        p: 'You do not need a gift for all eight days. These are the ones that suit something handmade, with the last safe day to order each.',
        table: {
          head: ['Day', 'Order by', 'A handmade idea'],
          rows: [
            ['Rose Day, 7 February', '13 January', 'A crochet rose bouquet that outlasts the week'],
            ['Propose Day, 8 February', '14 January', 'The rose bouquet with an initial crocheted into its heart'],
            ['Teddy Day, 10 February', '16 January', 'A crochet teddy, in their favourite colour if you like'],
            ['Hug Day, 12 February', '19 January', 'Bunny in Bloom, a soft plushie tucked into flowers'],
            ['Valentine’s Day, 14 February', '20 January', 'A full bouquet or a pair of couple dolls'],
          ],
        },
      },
      {
        h: 'For him',
        p: 'Flowers are for men too: try a bouquet in deep blue or his team’s colours. If he would rather have something for his car, keys or desk, see our gifts for him.',
        link: { href: '/gifts/for-boyfriend', label: 'Handmade gifts for your boyfriend' },
      },
      {
        h: 'Make it personal',
        p: 'The rose bouquet with a custom initial heart carries their initial. Any bouquet can be made in their favourite colours, and couple dolls can be matched to the two of you, down to the outfits and hair. Share a photo or an idea on WhatsApp and we will confirm the design and price before you order.',
      },
      {
        h: 'A bouquet, a plushie, or both?',
        p: 'A rose or tulip bouquet is the classic choice. A plushie bouquet or Bunny in Bloom adds something cuddly to the flowers. For an anniversary that falls close to Valentine’s Day, the 19-flower grand bouquet is our fullest arrangement.',
      },
    ],
    faqs: [
      {
        q: "What is a good handmade Valentine's Day gift for my girlfriend?",
        a: 'A crochet rose bouquet is the most chosen gift, because it lasts long after 14 February. For something more personal, the rose bouquet with a custom initial heart or a pair of couple dolls made to look like the two of you.',
      },
      {
        q: "When should I order a crochet Valentine's gift?",
        a: `By 20 January 2027 for made-to-order pieces. ${MAKE_AND_DELIVER} If you are late, message us on WhatsApp at ${WHATSAPP_DISPLAY} and we will tell you honestly what can still arrive in time.`,
      },
      {
        q: 'Can you add a name, initial or message?',
        a: 'Yes. Initials can be crocheted into a heart, colours can be matched to an outfit or a favourite shade, and a handwritten note can go in with the gift. Tell us when you order.',
      },
      {
        q: 'What is a good Rose Day or Teddy Day gift?',
        a: 'For Rose Day (7 February), a crochet rose bouquet that stays after the petals of a fresh one have dropped. For Teddy Day (10 February), a crocheted teddy in their favourite colour. Order by 13 January for Rose Day and 16 January for Teddy Day.',
      },
      {
        q: 'Do crochet roses look real?',
        a: 'They look like crochet roses: soft, textured and clearly handmade, rather than imitation plastic. That is the point. Most people keep them on a desk or shelf for years.',
      },
    ],
    related: ['for-girlfriend', 'anniversary', 'long-distance'],
  },
  {
    slug: 'birthday',
    nav: 'Birthday',
    title: 'Handmade Birthday Gifts: Crochet Bouquets & Plushies | Nidsscrochet',
    h1: 'Handmade Birthday Gifts',
    kicker: 'Made for one person, once a year',
    metaDescription:
      'Handmade crochet birthday gifts in their colours: forever bouquets and plushies, made to order in India. From abroad, order on WhatsApp.',
    intro:
      'A birthday gift is a small way of saying “I know you”. A crochet piece can say it exactly: the flower they always choose, the animal they love, the colour they wear most. Our artists make it by hand after you order, and it stays with them long after the cake.',
    match: /bouquet|plushie|teddy|bunny|turtle|elephant|deer|owl|book cover|flower pot|couple/i,
    exclude: /keychain|emoji|car hanging/i,
    sections: [
      {
        h: 'How to choose a birthday gift they will keep',
        p: 'Start with the person, not the product. For someone who loves flowers, choose a bouquet in their colours. For someone sentimental, choose a plushie of an animal that means something to the two of you. For a reader, a crochet book cover gets used every day.',
      },
      {
        h: 'Make it theirs',
        p: 'Change the colours, add an initial, or start from a photo of a pet or a favourite toy. Tell us the birthday when you message us and we will say honestly whether it can be ready in time.',
      },
      {
        h: 'Sending it to them',
        p: 'We can deliver straight to them anywhere in India and add a handwritten note. If either of you lives abroad, order on WhatsApp and we will quote the shipping before you pay.',
      },
    ],
    faqs: [
      {
        q: 'What is a unique handmade birthday gift?',
        a: 'One made around the person: a crochet bouquet in their favourite colours, a plushie of an animal they love, or a pair of dolls made to look like the two of you. Each piece is crocheted by hand after you order.',
      },
      {
        q: 'How early should I order a birthday gift?',
        a: `About a month ahead is comfortable. ${MAKE_AND_DELIVER} Parcels going abroad need longer, so message us first.`,
      },
      {
        q: 'Can you make something from a photo?',
        a: `Yes. Send a photo of a pet, a toy or a favourite flower on WhatsApp at ${WHATSAPP_DISPLAY}. We confirm the design and price before you pay.`,
      },
      {
        q: 'Can I send a birthday gift to another country?',
        a: `Often, yes. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the country and the date. We check that we can ship there and quote the cost before you pay.`,
      },
    ],
    related: ['for-best-friend', 'for-girlfriend', 'for-mom'],
  },
  {
    slug: 'for-girlfriend',
    nav: 'For your girlfriend',
    title: 'Handmade Gifts for Girlfriend: Crochet Bouquets & Plushies | Nidsscrochet',
    h1: 'Handmade Gifts for Your Girlfriend',
    kicker: 'Birthdays, anniversaries and just because',
    metaDescription:
      'Premium handmade gifts for your girlfriend: crochet rose bouquets, forever flowers, plushies and dolls made by hand in India. Personalise colours and initials.',
    intro:
      'Something she will keep, not something she will use up. These crochet bouquets, forever flowers, plushies and dolls are made by hand by our artists, and almost every one can be crocheted in her favourite colours.',
    match:
      /bouquet|rose|tulip|bunny|teddy|doll|sunflower|daisy|carnation|deer|elephant|moon and star|penguin|\bowl\b/i,
    exclude: /keychain|steering|football|couple/i,
    sections: [
      {
        h: 'Gifts she will keep for years',
        p: 'Crochet flowers never wilt and crochet plushies keep their shape, so the gift is still on her shelf or bed long after the birthday or anniversary. Each piece is worked stitch by stitch by hand, which is exactly why it feels different from anything shop-bought.',
      },
      {
        h: 'Choosing the right piece',
        p: 'A rose or tulip bouquet is the romantic choice. A single forever flower or a sunflower pot suits a desk or a dressing table. A teddy bunny, a deer or a little hooded doll is for the girl who loves soft toys. Not sure? Tell us a little about her on WhatsApp and we will suggest something.',
      },
      {
        h: 'Personalise it',
        p: 'Her favourite colour, her initial in a heart, a flower she loves, or a plushie of her pet. Custom pieces usually take 7 to 14 days to make, and we confirm the design and price before you pay.',
      },
    ],
    faqs: [
      {
        q: 'What is the best handmade gift for a girlfriend in India?',
        a: 'A crochet flower bouquet is the most popular, because it is romantic and lasts for years. A crochet plushie or doll is a close second for anyone who loves soft toys. Both can be personalised in her colours.',
      },
      {
        q: 'Can I get a crochet gift made in her favourite colour?',
        a: `Yes. Almost every bouquet, flower and plushie can be remade in the colours you choose. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the colours and we will confirm the price and timeline first.`,
      },
      {
        q: 'Can it be delivered straight to her?',
        a: `Yes. Enter her address at checkout and mention that it is a gift. ${MAKE_AND_DELIVER}`,
      },
      {
        q: 'Is a crochet gift good for a first date or a new relationship?',
        a: 'A single crochet rose or a sunflower is a thoughtful, low-pressure gift early on. Save the full bouquet or a custom piece for a birthday or anniversary.',
      },
    ],
    related: ['valentines-day', 'anniversary', 'long-distance'],
  },
  {
    slug: 'for-boyfriend',
    nav: 'For your boyfriend',
    title: 'Handmade Gifts for Boyfriend: Crochet Keepsakes for Him | Nidsscrochet',
    h1: 'Handmade Gifts for Your Boyfriend',
    kicker: 'For his car, his keys, his desk',
    metaDescription:
      'Premium handmade gifts for him: crochet car hangings, a steering wheel cover, desk plushies, keychains and custom pieces. Crocheted by hand in India.',
    intro:
      'Men are hard to shop for, and most gifts for him end up in a drawer. These crochet pieces go where he will see them every day: in his car, on his keys or on his desk. Each one is crocheted by hand by our artists.',
    match:
      /hanging|steering|cover|coffee|earth|globe|turtle|penguin|\bowl\b|football|hedgehog|lobster|deer|elephant|keychain|teddy bear/i,
    exclude: /bouquet|bunny|doll|heart|daisy|strawberry|moon and star|charm/i,
    sections: [
      {
        h: 'Gifts he will actually use',
        p: 'A crochet car hanging or a steering wheel cover he sees on every drive, a keychain that goes everywhere his keys do, a coffee or earth plushie for his desk, or a book cover for the novel he is reading. Practical, but clearly made with care.',
      },
      {
        h: 'Make something only he has',
        p: 'His favourite animal, his football team’s colours, his pet, or an inside joke between the two of you. Send us a photo or an idea on WhatsApp and we will tell you what can be crocheted and what it will cost.',
      },
      {
        h: 'A bouquet for him',
        p: 'Plenty of men have never been given flowers. A crochet bouquet in navy, rust, forest green or his team’s colours is a lovely first one, and he does not need to own a vase. Choose any bouquet and tell us the colours.',
        link: { href: '/collections/bouquet', label: 'See our crochet bouquets' },
      },
    ],
    faqs: [
      {
        q: 'What is a good handmade gift for a boyfriend?',
        a: 'Something he will see every day: a crochet car hanging, a steering wheel cover, a keychain or a small plushie for his desk. A custom piece of his pet or favourite animal is the most personal option.',
      },
      {
        q: 'Do boys like crochet gifts?',
        a: 'Yes, when the gift suits him. Car accessories, desk plushies and keychains in colours he likes are popular choices, and many of our custom orders are gifts for men.',
      },
      {
        q: 'Can I give a man a crochet bouquet?',
        a: 'Yes. Ask for darker or sportier colours, such as navy, rust or his team’s, and sunflowers or tulips if roses feel too formal. It lasts for years and needs no water.',
      },
      {
        q: 'Can you make a crochet gift in his team’s or his favourite colours?',
        a: `Yes. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the colours or a reference. We confirm the design, price and timeline before you pay.`,
      },
    ],
    related: ['for-best-friend', 'anniversary', 'long-distance'],
  },
  {
    slug: 'anniversary',
    nav: 'Anniversary',
    title: 'Handmade Anniversary Gifts for Wife, Husband & Couples | Nidsscrochet',
    h1: 'Handmade Anniversary Gifts',
    kicker: 'For your wife, your husband, or your parents',
    metaDescription:
      'Premium handmade anniversary gifts: crochet couple dolls, rose bouquets and our 19-flower grand bouquet. Personalised and made by hand in India.',
    intro:
      'An anniversary is about time, so give something that lasts. Crochet rose bouquets, couple dolls and our 19-flower grand bouquet are made by hand by our artists and stay exactly as they are, year after year.',
    match: /rose bouquet|couple|19 forever|lily|blue & white mixed|mixed flower bouquet|daisy bouquet|yellow rose|tulip bouquet/i,
    exclude: /keychain/i,
    sections: [
      {
        h: 'A gift that lasts as long as you have',
        p: 'Fresh flowers last days. A crochet bouquet lasts for years with nothing more than an occasional dusting, which makes it a fitting way to mark another year together. For a milestone anniversary, the 19-flower grand bouquet is our fullest arrangement.',
      },
      {
        h: 'Couple dolls made to look like you',
        p: 'Our custom couple dolls are crocheted to match two real people: hair, outfits and little details from a photo you send. They are one of the most personal anniversary gifts we make, so allow 7 to 14 days and order early.',
      },
      {
        h: 'Anniversary gifts for parents',
        p: 'For your mother and father, a full mixed bouquet in their favourite colours, or a pair of couple dolls, makes a keepsake for their home. Tell us the year they are celebrating and we can add a note with the gift.',
      },
    ],
    faqs: [
      {
        q: 'What is a good handmade anniversary gift for my wife?',
        a: 'A crochet rose bouquet, or custom couple dolls made to look like the two of you. Both last for years, and both can be made in her favourite colours.',
      },
      {
        q: 'What is a good anniversary gift for parents?',
        a: 'A full crochet flower bouquet for their home, or a pair of couple dolls crocheted to look like them. Many customers send these for a 25th or 50th anniversary.',
      },
      {
        q: 'How early should I order?',
        a: `Two to three weeks before the date. ${MAKE_AND_DELIVER} Custom couple dolls need the full time, so message us on WhatsApp at ${WHATSAPP_DISPLAY} as early as you can.`,
      },
    ],
    related: ['valentines-day', 'for-girlfriend', 'for-mom'],
  },
  {
    slug: 'for-mom',
    nav: 'For your mother',
    title: "Handmade Gifts for Mom & Mother's Day: Crochet Flowers | Nidsscrochet",
    h1: "Handmade Gifts for Your Mother",
    kicker: "Birthdays, anniversaries and Mother's Day",
    metaDescription:
      "Premium handmade gifts for your mother: crochet flower bouquets, lilies, sunflowers and keepsakes that never wilt. Made in India, delivered across India.",
    intro:
      'Mothers keep the gifts their children make, so give her something made by hand. These crochet bouquets and forever flowers are crocheted by our artists and will sit in her home for years without a single wilted petal.',
    orderUntil: '2027-04-15',
    orderBy:
      "Mother's Day is on 9 May 2027. Place made-to-order pieces by 15 April 2027 so they arrive in time.",
    orderPassed:
      "The order date for this Mother's Day has passed. Message us before ordering and we will tell you what can still arrive in time.",
    match: /bouquet|lily|lilies|daisy|sunflower|carnation|rose|tulip|flower pot|book cover/i,
    exclude: /keychain|plushie bouquet|heart|kenpachi/i,
    sections: [
      {
        h: 'Flowers that never need water',
        p: 'A crochet bouquet is the easiest flower gift for a busy mother: no vase, no water and no wilting. Lilies, daisies, sunflowers and carnations are the most chosen, and any arrangement can be made in her favourite colours.',
      },
      {
        h: 'For the mother who reads, prays or gardens',
        p: 'A crochet book cover for the book she always has with her, a single forever flower for her prayer corner, or a sunflower pot for a windowsill. Small pieces, made with care, that she will use every day.',
      },
      {
        h: "Mother's Day and birthdays",
        p: 'Many customers send these for Mother’s Day, her birthday or a parents’ anniversary. Enter her address at checkout and we deliver straight to her anywhere in India. Living abroad? See sending gifts to India.',
      },
    ],
    faqs: [
      {
        q: 'What is a good handmade gift for my mother?',
        a: 'A crochet flower bouquet is the most popular, because it brightens her home for years and needs no care. A crochet book cover or a sunflower pot suits mothers who prefer something useful.',
      },
      {
        q: "When should I order for Mother's Day?",
        a: `Mother's Day is on 9 May 2027, so order made-to-order pieces by 15 April 2027. ${MAKE_AND_DELIVER}`,
      },
      {
        q: 'Can you deliver directly to my mother?',
        a: 'Yes. Put her address at checkout and mention it is a gift. If you live outside India, you can order on WhatsApp and we deliver to her address in India.',
      },
    ],
    related: ['anniversary', 'long-distance', 'farewell'],
  },
  {
    slug: 'for-best-friend',
    nav: 'For your best friend',
    title: 'Handmade Gifts for Best Friend: Crochet Plushies & Flowers | Nidsscrochet',
    h1: 'Handmade Gifts for Your Best Friend',
    kicker: 'Birthdays, farewells and friendship days',
    metaDescription:
      'Premium handmade gifts for your best friend: crochet plushies, dolls, forever flowers and keychains, made by hand in India. Custom colours and designs.',
    intro:
      'For the friend who has everything, a handmade piece is the one thing they will not already have. Crochet plushies, little dolls, forever flowers and keychains, all made by hand by our artists.',
    match: /plush|doll|sunflower|daisy|tulip|strawberry|moon and star|coffee|duck|penguin|\bowl\b|bunny|keychain|monkey/i,
    exclude: /couple|heart|steering|19 forever|grand/i,
    sections: [
      {
        h: 'Something only your best friend gets',
        p: 'A plushie of their pet, a doll in their favourite outfit, a keychain in their colours, or a flower they love. Crochet makes it easy to turn an inside joke or a shared memory into a gift.',
      },
      {
        h: 'Matching gifts for the two of you',
        p: 'Matching keychains or a pair of little plushies, one for each of you, are popular for friends who live apart or are moving away. Ask on WhatsApp and we will make a matching pair.',
      },
    ],
    faqs: [
      {
        q: 'What is a good handmade gift for my best friend?',
        a: 'A crochet plushie or a little doll for someone who loves soft toys, a forever flower for someone who loves flowers, or matching keychains for the two of you. A custom piece of their pet is the most personal choice.',
      },
      {
        q: 'Can you make matching gifts for two friends?',
        a: `Yes. Matching keychains, flowers or plushies can be made as a pair. Message us on WhatsApp at ${WHATSAPP_DISPLAY} with the design and colours.`,
      },
      {
        q: 'Can I send it straight to my friend?',
        a: `Yes. Enter their address at checkout. ${MAKE_AND_DELIVER}`,
      },
    ],
    related: ['for-girlfriend', 'for-boyfriend', 'farewell'],
  },
  {
    slug: 'long-distance',
    nav: 'Long distance',
    title: 'Long Distance Relationship Gifts, Handmade & Delivered | Nidsscrochet',
    h1: 'Handmade Gifts for Long Distance',
    kicker: 'For partners, friends and family far away',
    metaDescription:
      'Premium handmade gifts for a long distance girlfriend, boyfriend, friend or family: crochet bouquets and plushies delivered to their door across India.',
    intro:
      'When you cannot be there, send something they can hold. Crochet bouquets, plushies and couple dolls are made by hand by our artists and delivered straight to their door, wherever they are in India.',
    match: /bouquet|plush|teddy|doll|rose|sunflower|couple|moon and star|tulip/i,
    exclude: /keychain|kenpachi/i,
    sections: [
      {
        h: 'Something to hug until you meet',
        p: 'A crochet plushie or teddy is a long distance favourite: something soft to keep close until the next visit. A bouquet that never wilts is the other: it stays on their table for the whole time you are apart.',
      },
      {
        h: 'Delivered straight to them',
        p: 'Order on the website with their address, mention that it is a gift, and we pack it to arrive in shape. Want a handwritten note inside? Tell us the message when you order.',
      },
      {
        h: 'Sending from outside India?',
        p: 'If you live abroad and want to send a gift to someone in India, order on WhatsApp. We confirm the gift and the price, you pay by bank transfer, and we deliver to their address in India.',
      },
    ],
    faqs: [
      {
        q: 'What is a good gift for a long distance girlfriend or boyfriend?',
        a: 'A crochet plushie to hold until you meet, or a crochet bouquet that stays fresh the whole time you are apart. Matching keychains or couple dolls are popular too.',
      },
      {
        q: 'Can I add a personal message?',
        a: 'Yes. Tell us the message when you order and we will include a handwritten note with the gift.',
      },
      {
        q: 'Can I order from outside India for someone in India?',
        a: `Yes. Order on WhatsApp at ${WHATSAPP_DISPLAY}. We confirm the gift and price, you pay by bank transfer, and we deliver to their address anywhere in India.`,
      },
    ],
    related: ['valentines-day', 'for-girlfriend', 'for-mom'],
  },
  {
    slug: 'farewell',
    nav: 'Farewell',
    title: 'Handmade Farewell Gifts for Colleagues, Seniors & Teachers | Nidsscrochet',
    h1: 'Handmade Farewell Gifts',
    kicker: 'For colleagues, seniors and teachers',
    metaDescription:
      'Premium handmade farewell gifts: crochet bouquets, desk flowers, book covers and keepsakes for colleagues, seniors and teachers. Made by hand in India.',
    intro:
      'A farewell gift should be remembered long after the last day. Crochet bouquets, desk flowers and book covers are made by hand by our artists, and sit on a new desk or bookshelf for years.',
    match: /bouquet|sunflower|flower pot|daisy|carnation|rose|tulip|book cover|earth|globe/i,
    exclude: /heart|couple|keychain|plushie bouquet|kenpachi|bunny in bloom/i,
    sections: [
      {
        h: 'For a colleague or a boss',
        p: 'A crochet bouquet or a sunflower pot for their next desk, or a book cover for the reader in the team. They are thoughtful without being too personal, and they last far longer than a card or a cake.',
      },
      {
        h: 'For teachers and seniors',
        p: 'A forever flower bouquet from a whole class or team makes a lovely goodbye. For several gifts at once, or a large group order, see our bulk and corporate orders.',
      },
    ],
    faqs: [
      {
        q: 'What is a good farewell gift for a colleague?',
        a: 'A crochet bouquet or a sunflower pot for their new desk, or a crochet book cover for a reader. Each is handmade and lasts for years.',
      },
      {
        q: 'Can our team order one gift together?',
        a: `Yes. One person can order on the website, or message us on WhatsApp at ${WHATSAPP_DISPLAY} for colours, a team note, or several gifts at once.`,
      },
      {
        q: 'What is a good handmade gift for a teacher?',
        a: 'A forever flower bouquet from the class, a single crochet flower, or a book cover. For a whole school or batch, ask about bulk orders.',
      },
    ],
    related: ['for-mom', 'for-best-friend', 'anniversary'],
  },
  {
    slug: 'graduation',
    nav: 'Graduation',
    title: 'Handmade Graduation Gifts: Crochet Bouquets & Bears | Nidsscrochet',
    h1: 'Handmade Graduation Gifts',
    kicker: 'For the day they have worked for',
    metaDescription:
      'Handmade graduation gifts: crochet bouquets and teddies in school colours, made to order in India. From abroad, order on WhatsApp.',
    intro:
      'Graduation flowers are held for the photographs and thrown away that week. A crochet bouquet is held for the same photographs, then goes with them to the first flat, the first desk and the first job.',
    match: /bouquet|sunflower|daisy|rose|tulip|carnation|teddy|owl|earth|book cover/i,
    exclude: /keychain|heart|couple|bunny in bloom|plushie bouquet/i,
    sections: [
      {
        h: 'A bouquet in their school colours',
        p: 'Any bouquet can be made in the colours of a school, college or university. Send us the colours, or a photo of the gown or crest, and we will match the yarn as closely as we can and confirm the design before you pay.',
      },
      {
        h: 'Something small in a cap',
        p: 'Ask us to crochet a little graduation cap for a teddy or an owl, or to dress a small doll like the graduate. These are made as commissions, so share the idea and we will quote it.',
      },
      {
        h: 'When to order',
        p: 'Ceremonies have fixed dates, so message us at least six weeks ahead, and earlier for anything travelling abroad. We will tell you honestly if a date is too close.',
      },
    ],
    faqs: [
      {
        q: 'What is a good handmade graduation gift?',
        a: 'A crochet flower bouquet in their school colours. It looks lovely in the photographs, needs no water during a long ceremony, and they can keep it for years.',
      },
      {
        q: 'Can you make a graduation bear or doll?',
        a: `Yes, as a commission. Tell us on WhatsApp at ${WHATSAPP_DISPLAY} what you have in mind, and we confirm the design, price and timing before you pay.`,
      },
      {
        q: 'Can you make gifts for a whole class?',
        a: 'Yes. For a class, a team or a batch of graduates, see our bulk orders page or message us with the number and the date.',
      },
    ],
    related: ['farewell', 'birthday', 'for-best-friend'],
  },
  {
    slug: 'womens-day',
    nav: "Women's Day",
    title: "Handmade Women's Day Gifts for Her & Your Team | Nidsscrochet",
    h1: "Handmade Women's Day Gifts",
    kicker: "International Women's Day, 8 March",
    metaDescription:
      "Handmade crochet Women's Day gifts: forever flowers and bouquets for your mother, wife, friend or team. Made by hand in India, in the colours you choose.",
    intro:
      "Most Women's Day flowers are gone by the weekend. A crochet flower stays on her desk, and it was made by another pair of skilled hands. These are pieces for one woman you admire, or for everyone on your team.",
    orderUntil: '2027-02-08',
    orderByShort: "For Women's Day, please order by 8 February 2027.",
    orderBy:
      "International Women's Day is on Monday, 8 March 2027. Order single gifts by 8 February, and confirm team orders by 1 February.",
    orderPassed:
      "The order date for this Women's Day has passed. Message us before ordering and we will tell you what can still arrive in time.",
    match: /bouquet|sunflower|daisy|carnation|rose|tulip|flower pot|book cover/i,
    exclude: /keychain|heart|couple|plushie bouquet|bunny in bloom/i,
    sections: [
      {
        h: 'For one woman who matters',
        p: 'A bouquet in her favourite colours for your mother, wife, sister or mentor. A single carnation or a sunflower pot is a quieter gesture for a friend or a teacher, and fits on any desk.',
      },
      {
        h: 'For the women on your team',
        p: `One crochet flower or keychain for each person, in your company's colours. Team orders start from ${MIN_ORDER.flowers} single flowers or ${MIN_ORDER.keychains} keychains, and designs can be mixed. Up to about 100 small pieces take 2 to 3 weeks to make, so send us the number and the office address early.`,
        link: { href: '/bulk-orders/corporate-gifts', label: 'See corporate gifts and how a team order works' },
      },
      {
        h: 'Add a few words',
        p: 'A handwritten note with the reason you chose her says more than a printed card. Tell us the words when you order and we will put the note in with the gift.',
      },
    ],
    faqs: [
      {
        q: "What is a good handmade Women's Day gift?",
        a: 'A crochet flower or bouquet in her favourite colours. It keeps the meaning of flowers, needs no water, and stays on her desk or shelf for years.',
      },
      {
        q: "What can we give employees on Women's Day?",
        a: `A single crochet flower or a keychain for each person, in your company's colours. Team orders start from ${MIN_ORDER.flowers} single flowers or ${MIN_ORDER.keychains} keychains, with the price quoted per order. You can also order a paid sample first.`,
      },
      {
        q: "When should I order for Women's Day?",
        a: `Women's Day is on 8 March 2027. Order single gifts by 8 February and confirm team orders by 1 February. ${MAKE_AND_DELIVER}`,
      },
    ],
    related: ['for-mom', 'farewell', 'for-best-friend'],
  },
  {
    slug: 'wedding-bouquet',
    nav: 'For a wedding',
    title: 'Crochet Wedding Bouquets: Bridal Flowers You Can Keep | Nidsscrochet',
    h1: 'Crochet Wedding Bouquets',
    kicker: 'Made for your day, kept after it',
    metaDescription:
      'Commission a crochet wedding bouquet in the colours of your outfit: bridal, bridesmaid and buttonhole flowers, made by hand in India and kept for years.',
    intro:
      'A wedding bouquet is carried for one day. In crochet, it can stand on a shelf at home on every anniversary after that. We make each one to order, around your outfit, your colours and the flowers you love. The bouquets above show our work; yours is designed with you.',
    match: /bouquet/i,
    exclude: /keychain|heart|plushie|bunny in bloom|sunflower/i,
    sections: [
      {
        h: 'Designed around your outfit',
        p: 'Send us a photo of the lehenga, saree, gown or sherwani, and the flowers you have in mind. We suggest the yarn colours, the size and the wrap, and agree the design and the price with you before you pay.',
        link: { href: '/commission', label: 'Start with a few taps on our commission page' },
      },
      {
        h: 'Flowers for the people beside you',
        p: 'Smaller bouquets for bridesmaids, a buttonhole for the groom, or a single flower for each parent can be made in the same colours, so that everyone keeps a piece of the day.',
      },
      {
        h: 'When to ask',
        p: 'Message us at least eight weeks before the wedding, and earlier if you need several pieces. That leaves time to agree the design, make it by hand and deliver it with days to spare. If the date is closer, ask anyway and we will tell you honestly whether it can be done.',
      },
      {
        h: 'What crochet flowers will not do',
        p: 'They have no scent, and up close they look like crochet rather than fresh petals. Some couples carry fresh flowers and have a crochet bouquet made to keep. Both are good choices.',
      },
    ],
    faqs: [
      {
        q: 'Can you make a crochet bridal bouquet to match my outfit?',
        a: `Yes, as a commission. Send a photo of the outfit and your favourite flowers on WhatsApp at ${WHATSAPP_DISPLAY}. We confirm the colours, size, price and timing before you pay.`,
      },
      {
        q: 'How much does a crochet wedding bouquet cost?',
        a: 'It depends on the number of flowers, the size and the detail, so each one is quoted. The bouquets on this page show our current prices for finished designs, which gives you a starting point.',
      },
      {
        q: 'How early should I order a crochet wedding bouquet?',
        a: 'At least eight weeks before the wedding, and earlier for a set with bridesmaid bouquets or buttonholes.',
      },
      {
        q: 'Will a crochet wedding bouquet last?',
        a: 'Yes, for years. Keep it out of direct sunlight so the colours stay true, and dust it gently. It never needs water.',
      },
    ],
    related: ['anniversary', 'for-girlfriend', 'for-mom'],
  },
];

// How a commissioned crochet gift compares with the usual ones. Shown on the
// homepage, /gifts and the comparison guide. Keep it fair: the last two rows are
// where the other gifts win, and saying so is what makes the rest believable.
export const GIFT_COMPARISON = {
  head: ['', 'Handmade crochet', 'Fresh flowers', 'Chocolates', 'Printed photo gifts'],
  rows: [
    ['How long it stays', 'Years, with a little dusting', 'About a week', 'Until the box is empty', 'Years'],
    ['Made for them', 'Designed around one person', 'Chosen from what is in season', 'The same box for everyone', 'Their photo on a standard item'],
    ['How it is made', 'By hand, stitch by stitch', 'Grown, then arranged', 'Usually in a factory', 'Printed by machine'],
    ['How soon', '7 to 14 working days, plus delivery', 'Often the same day', 'Often the same day', 'Usually a few days'],
    ['Best when', 'You want it kept', 'You need it today, or want the scent', 'You are sharing with a group', 'The photo is the gift'],
  ],
};

export const GIFT_COMPARISON_PATH = '/guides/crochet-gifts-vs-other-gifts';

export const GIFT_HUB = {
  title: 'Premium Handmade Crochet Gifts for Every Person & Occasion | Nidsscrochet',
  h1: 'Handmade Crochet Gifts',
  kicker: 'Made by hand, kept for years',
  metaDescription:
    'Premium handmade crochet gifts for your girlfriend, boyfriend, mother, best friend and every occasion. Forever flowers, plushies and custom pieces from Mumbai.',
  intro:
    `A gift that someone spent hours making, by hand, for one person. Every bouquet, plushie and keepsake here is crocheted stitch by stitch by our artists in Mumbai and across India, and none of them wilt, fade or end up in a drawer. Choose by the person or the occasion below, or ask us to make something only they will have.`,
  faqs: [
    {
      q: 'Why give a handmade crochet gift?',
      a: 'Because it lasts. Crochet flowers never wilt and crochet plushies keep their shape for years, and every piece is made by hand for one person, which is what people remember.',
    },
    {
      q: 'Can every gift be personalised?',
      a: `Most can. Colours, initials, a favourite flower, a pet or a person from a photo can all be crocheted. Message us on WhatsApp at ${WHATSAPP_DISPLAY} and we confirm the design and price before you pay.`,
    },
    {
      q: 'How long does a handmade gift take?',
      a: MAKE_AND_DELIVER,
    },
    {
      q: 'Can you deliver the gift straight to the person?',
      a: 'Yes. Enter their address at checkout and mention it is a gift. We pack every piece to arrive in shape, and we can add a handwritten note.',
    },
  ],
};

export const getGiftPage = (slug) => GIFT_PAGES.find((page) => page.slug === slug) || null;

const priceOf = (product) => {
  const n = (v) => parseFloat(String(v || '').replace(/[^\d.]/g, '')) || 0;
  const regular = n(product?.price);
  const sale = n(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};

/** True when a product belongs on a gift page. */
export function giftPageIncludes(page, product) {
  const name = String(product?.name || '');
  if (!name || CHARACTERS.test(name)) return false;
  if (page.exclude && page.exclude.test(name)) return false;
  return page.match.test(name);
}

/**
 * Products for a gift page: matching, in stock first, then the fuller and
 * higher-value pieces first (premium positioning), at most `limit`.
 */
export function selectGiftProducts(page, products, limit = 16) {
  return products
    .filter((product) => giftPageIncludes(page, product))
    .sort((a, b) => {
      const stockA = a.stock > 0 ? 0 : 1;
      const stockB = b.stock > 0 ? 0 : 1;
      if (stockA !== stockB) return stockA - stockB;
      return priceOf(b) - priceOf(a);
    })
    .slice(0, limit);
}

/** Gift pages a product appears on, for the "Perfect gift for" line. */
export const giftPagesForProduct = (product, max = 3) =>
  GIFT_PAGES.filter((page) => giftPageIncludes(page, product)).slice(0, max);
