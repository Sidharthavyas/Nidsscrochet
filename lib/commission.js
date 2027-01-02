// lib/commission.js
// Everything behind "commission a piece": the choices in the form, the
// pre-written WhatsApp message, and the copy on /commission.
//
// The form sends nothing to our server. It only builds a wa.me link, so the
// visitor's answers stay on their phone until they press send in WhatsApp.
//
// Copy rule: every claim here has to be true today. No invented waiting lists,
// "only 2 left" or client names. The monthly places come from recorded bookings
// (lib/commissionPlaces.js), never from a number typed in by hand.

import { whatsappUrl } from './contact.js';

export const COMMISSION_PATH = '/commission';

// Three taps, no typing: everything else is easier to say in the chat.
export const PIECE_TYPES = ['Bouquet', 'Couple dolls', 'Plushie', 'Character', 'Keychain', 'Something else'];
export const RECIPIENTS = ['My partner', 'A parent', 'A friend', 'A child', 'Myself', 'Someone else'];
export const TIMINGS = ['Within 3 weeks', 'In a month or more', 'No rush'];

const clean = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The WhatsApp message for whatever the visitor tapped (all optional). */
export function commissionMessage({ piece, type, recipient, timing } = {}) {
  const lines = [
    ['Inspired by', clean(piece, 120)],
    ['Piece', clean(type, 60)],
    ['For', clean(recipient, 60)],
    ['When', clean(timing, 60)],
  ].filter(([, value]) => value);

  const opening = "Hi Nidsscrochet! I'd like to commission a piece.";
  if (lines.length === 0) return opening;
  return `${opening}\n\n${lines.map(([label, value]) => `${label}: ${value}`).join('\n')}`;
}

export const commissionUrl = (answers) => whatsappUrl(commissionMessage(answers));

/** Link to the form with a shop piece as the starting point. */
export const commissionPathFor = (pieceName) =>
  pieceName ? `${COMMISSION_PATH}?piece=${encodeURIComponent(clean(pieceName, 120))}#start` : COMMISSION_PATH;

// The name for how every commission runs. The photos in step 3 and the card in
// step 4 are promises to the customer: remove them here if we stop doing them.
export const PROCESS_NAME = 'The Story Brief';

export const COMMISSION_STEPS = [
  {
    title: 'Tell us the story',
    text: 'Who it is for, the occasion, a colour, a photo, a memory. A rough idea is enough to begin.',
  },
  {
    title: 'We design it with you',
    text: 'You talk directly to the studio on WhatsApp. We agree the design, size, yarn, price and date before you pay anything.',
  },
  {
    title: 'You see it being made',
    text: 'One of our artists crochets it by hand, usually in 7 to 14 working days. We send you a photo halfway and another when it is finished, before it ships.',
  },
  {
    title: 'It arrives with its story',
    text: 'A card in the box says who it was made for and why you chose each detail, so they know how much thought went into it.',
  },
];

// Shop pieces that show the range of commissioned work, by product slug (slugs
// stay the same when a product is renamed).
export const COMMISSION_EXAMPLES = [
  { slug: 'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu', title: 'The two of you', text: 'Hair, glasses, the jumper you always wear.' },
  { slug: 'crochet-mixed-flower-bouquet-19-forever-flowers', title: 'A grand bouquet', text: 'Your flowers, your colours, as full as you like.' },
  { slug: 'bunny-in-bloom-custom-crochet-bouquet', title: 'A companion in flowers', text: 'A small character held in a bouquet.' },
  { slug: 'kenpachi-zaraki-crochet-plushie-and-4-rose-bouquet-bleach-inspired', title: 'Their favourite character', text: 'Paired with roses, made for one fan.' },
];

export const COMMISSION_FAQS = [
  {
    q: 'How do I commission a custom crochet piece?',
    a: 'Tap a few choices on this page, or message us directly on WhatsApp. A photo or a voice note is enough to begin. We reply with questions, then confirm the design, size, price and date. We start only after you approve them.',
  },
  {
    q: 'How much does a commissioned piece cost?',
    a: 'It depends on the size, the detail and the hours of handwork. We give you one clear price before you pay anything. The pieces in our shop, with their prices, are a good guide.',
  },
  {
    q: 'How long does a commission take?',
    a: 'Most take 7 to 14 working days to make, plus 3 to 7 days for delivery in India. Detailed dolls and large pieces take longer. If you have a date in mind, tell us first and we will say honestly whether we can meet it.',
  },
  {
    q: 'Can you make something from a photo?',
    a: 'Yes. Send a photo of a person, a pet, a flower or a drawing on WhatsApp. Crochet simplifies fine detail, so we agree what matters most to capture before we begin.',
  },
  {
    q: 'Will I see my piece before it ships?',
    a: 'Yes. For every commission we send a photo on WhatsApp about halfway through and another when it is finished, before we pack it.',
  },
  {
    q: 'Can I commission a piece from outside India?',
    a: 'Yes. Message us on WhatsApp with your country. We confirm that we can ship there and give you the total, including delivery, before you pay.',
  },
];
