// lib/priceList.js
// Live price list for the guides: every active piece grouped by what it is
// (its name decides, because some keychains are filed under Plushies), so
// "crochet rose bouquet price" and similar searches get a real number.

export const PRICE_KINDS = ['Keychains', 'Bouquets', 'Dolls', 'Car hangings & covers', 'Single flowers & pots', 'Plushies'];

// First match wins, so "Sunflower Bouquet Keychain" is a keychain.
const RULES = [
  ['Keychains', /keychain|charm/i],
  ['Bouquets', /bouquet|bunny in bloom/i],
  ['Dolls', /\bdolls?\b/i],
  ['Car hangings & covers', /hanging|cover/i],
  ['Single flowers & pots', /flower|rose|tulip|sunflower|carnation|daisy/i],
];

export const kindOf = (name = '') => RULES.find(([, rule]) => rule.test(name))?.[0] || 'Plushies';

/** pieces: [{ name, price, href }] → [{ kind, min, max, items }], cheapest first. */
export function buildPriceList(pieces = []) {
  return PRICE_KINDS.map((kind) => {
    const items = pieces
      .filter((piece) => piece.price > 0 && kindOf(piece.name) === kind)
      .sort((a, b) => a.price - b.price);
    return items.length ? { kind, min: items[0].price, max: items[items.length - 1].price, items } : null;
  }).filter(Boolean);
}

const rupees = (value) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const priceRangeText = ({ min, max }) => (min === max ? rupees(min) : `${rupees(min)} to ${rupees(max)}`);

/** Replaces {price:Keychains} in guide text with the live range. */
export function fillPrices(text, list = []) {
  return String(text).replace(/\{price:([^}]+)\}/g, (_, kind) => {
    const group = list.find((g) => g.kind === kind);
    return group ? priceRangeText(group) : 'a price that depends on the design';
  });
}
