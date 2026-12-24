// lib/metaDescription.js
// The text Google shows under a result. Whole sentences only: a description cut
// mid-phrase ("featuring a rose, daisy…") reads as broken and loses clicks.

export const META_LIMIT = 160;

const tidy = (text) => String(text || '').replace(/\s+/g, ' ').trim();

/** `lead` plus the first ending that fits; the last ending is the shortest. */
export function withEnding(lead, endings, limit = META_LIMIT) {
  const text = tidy(lead);
  const ending = endings.find((e) => `${text} ${e}`.length <= limit);
  return ending ? `${text} ${ending}` : text;
}

/** What the piece is, in complete sentences, then its price and delivery. */
export function productMeta({ name, description, price }) {
  const endings = [`${price}. Made to order, delivered across India.`, `${price}, delivered across India.`, `${price}.`];
  const room = META_LIMIT - endings[1].length - 1;

  const clean = tidy(description).replace(/^["“”'\s]+/, '');
  const sentences = (clean.match(/[^.!?]+[.!?]+(?=\s|$)/g) || []).map((s) => s.trim());
  let lead = '';
  for (const sentence of sentences) {
    const next = lead ? `${lead} ${sentence}` : sentence;
    if (next.length > room) break;
    lead = next;
  }
  // "A bouquet of 19 flowers: roses, tulips, …" still makes sense up to the colon.
  if (!lead && sentences[0]?.includes(':')) lead = `${sentences[0].split(':')[0].trim()}.`;
  // Nothing useful fits (or only a slogan does): say plainly what it is.
  if (lead.length < 45) lead = `${tidy(name)}, made by hand in India by our artists.`;

  return withEnding(lead, endings);
}
