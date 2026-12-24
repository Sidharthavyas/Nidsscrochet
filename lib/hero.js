// lib/hero.js
// The homepage hero and "Our story" photos: a different piece each day (India time), in this
// order, then round again. To change the rotation, edit this list.
//
// `slug` is the product's slug (stays the same when a product is renamed);
// a piece that is missing or has no photo is skipped. `photo` is the file name of
// the photo to use (its main photo when left out, or if that one is deleted), and
// `position` is the part to keep when the photo is cropped.

export const HERO_PIECES = [
  { slug: 'handmade-crochet-white-elephant-plushie-amigurumi-toy', caption: 'The white elephant', photo: 'nmnljer2wz37krchbhwj', position: '50% 68%' },
  { slug: 'crochet-mixed-flower-bouquet-19-forever-flowers', caption: 'The grand bouquet, 19 flowers', position: '50% 45%' },
  { slug: 'custom-crochet-couple-dolls-handmade-personalized-amigurumi-couple-plu', caption: 'The two of you, as dolls', position: '50% 45%' },
  { slug: 'bunny-in-bloom-custom-crochet-bouquet', caption: 'A companion in blue flowers', position: '50% 50%' },
  { slug: 'handmade-crochet-blue-and-white-mixed-flower-bouquet', caption: 'Blue and white bouquet', photo: 'uuya4ick2wfdxyiexnie', position: '50% 45%' },
  { slug: 'handmade-crochet-deer-plushie', caption: 'The deer with a flower crown', photo: 'ean2m7bmbxbrwnv4dcab', position: '50% 45%' },
  { slug: 'handmade-crochet-rose-bouquet-with-custom-initial-heart', caption: 'Roses with their initial', photo: 'dup3pxditfwfowuznmas', position: '50% 50%' },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2026, 11, 22) / DAY_MS; // the elephant's day

const piecesWithPhotos = (products) =>
  HERO_PIECES.map((piece) => {
    const product = products.find((p) => p.slug === piece.slug);
    const image = product && (
      (piece.photo && product.images?.find((url) => url.includes(`/${piece.photo}.`)))
      || product.images?.[0] || product.image
    );
    return image ? { ...piece, image } : null;
  }).filter(Boolean);

function pieceForDay(pieces, now, ahead) {
  if (pieces.length === 0) return null;
  const day = Math.floor((now + IST_OFFSET_MS) / DAY_MS) - FIRST_DAY + ahead;
  return pieces[((day % pieces.length) + pieces.length) % pieces.length];
}

/** Today's hero from the products that exist, or null when none match. */
export function heroForDay(products, now = Date.now()) {
  return pieceForDay(piecesWithPhotos(products), now, 0);
}

/** Today's "Our story" photo: half the list ahead, so it never matches the hero. */
export function storyForDay(products, now = Date.now()) {
  const pieces = piecesWithPhotos(products);
  return pieces.length < 2 ? null : pieceForDay(pieces, now, Math.floor(pieces.length / 2));
}
