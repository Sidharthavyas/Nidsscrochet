// lib/collectionMembership.js
// A product has one database category, but many pieces belong to more than one
// shopping collection. Plushies such as the duck, coffee cup, earth and couple
// dolls are filed under "Custom" or "Doll", so /collections/plushies (the page
// ranking ~9 for "crochet plushies", Dec 2026 Search Console) listed only about
// ten pieces, and those product pages never linked to it.
//
// These rules let a collection page also list matching pieces from other
// categories, and let product pages link to every collection they belong to.
// The product's own category still decides its breadcrumb and canonical URL.

const RULES = [
  {
    slug: 'plushies',
    match: /plush|amigurumi|teddy|\bdolls?\b|soft toy/i,
    // Keychains, car hangings, covers and bouquets are not plushies, even when
    // their name says "amigurumi" or they sit in the Plushies category.
    exclude: /keychain|key ring|keyring|hanging|cover|bouquet/i,
    // Pieces filed in Plushies itself stay (the panda car hanging), except a
    // keychain that was filed there by mistake — it is listed on keychains.
    excludeOwn: /keychain|key ring|keyring/i,
    list: true,
  },
  {
    slug: 'keychains',
    match: /keychain|key ring|keyring/i,
    exclude: null,
    list: true,
  },
  {
    // Link only: bouquets stay on the bouquet page, but a bouquet page should
    // still point at /collections/flowers, which Google ranks below the
    // 4-flower bouquet product for "crochet flowers".
    slug: 'flowers',
    match: /flower|rose|tulip|daisy|sunflower|carnation/i,
    exclude: null,
    list: false,
  },
];

const ruleFor = (slug) => RULES.find((rule) => rule.slug === slug);

/**
 * True when `product` should not be listed on collection `slug`. `ownCategory`
 * says whether the product's own category is this collection.
 */
export function excludedFromCollection(slug, product, ownCategory) {
  const rule = ruleFor(slug);
  const pattern = ownCategory ? rule?.excludeOwn : rule?.exclude;
  return Boolean(pattern && pattern.test(String(product?.name || '')));
}

/**
 * Mongo filter for the extra pieces collection `slug` should list from other
 * categories, or null when the collection only lists its own category.
 */
export function extraMembersFilter(slug) {
  const rule = ruleFor(slug);
  if (!rule || !rule.list) return null;
  return { name: { $regex: rule.match.source, $options: 'i' } };
}

/**
 * Collection slugs a product also belongs to, besides its own category.
 * Used for "also in" links on product pages.
 */
export function extraCollectionsFor(product, ownSlug) {
  const name = String(product?.name || '');
  return RULES.filter(
    (rule) =>
      rule.slug !== ownSlug &&
      rule.match.test(name) &&
      !(rule.exclude && rule.exclude.test(name))
  ).map((rule) => rule.slug);
}
