import mongoose from 'mongoose';
import { sanitizeHTML, isValidURL } from './security';

const MAX_CART_ITEMS = 100;

function finiteNumber(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) return null;
  return number;
}

export function normalizeCartItems(items, { dropInvalid = false } = {}) {
  if (!Array.isArray(items)) throw new Error('Items must be an array');
  if (items.length > MAX_CART_ITEMS) throw new Error(`Cart cannot contain more than ${MAX_CART_ITEMS} line items`);

  const byProduct = new Map();
  for (const raw of items) {
    try {
      const productId = String(raw?.productId || raw?.id || '').trim();
      if (!mongoose.Types.ObjectId.isValid(productId)) throw new Error('Invalid productId');

      const name = sanitizeHTML(String(raw?.name || '')).trim().slice(0, 100);
      if (!name) throw new Error('Invalid product name');

      const price = finiteNumber(raw?.price, { min: 0, max: 10_000_000 });
      if (price === null) throw new Error('Invalid price');

      const quantity = Number(raw?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error('Invalid quantity');

      const image = String(raw?.image || '').trim().slice(0, 2048);
      const isLocalImage = /^\/[A-Za-z0-9_./?=&%~-]+$/.test(image) && !image.includes('..');
      if (!image || (!isValidURL(image) && !isLocalImage)) throw new Error('Invalid image URL');

      let shipping = null;
      if (raw?.shipping_charges !== null && raw?.shipping_charges !== undefined && raw?.shipping_charges !== '') {
        shipping = finiteNumber(raw.shipping_charges, { min: 0, max: 1_000_000 });
        if (shipping === null) throw new Error('Invalid shipping charge');
      }

      const existing = byProduct.get(productId);
      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + quantity);
        existing.name = name;
        existing.price = price;
        existing.image = image;
        existing.shipping_charges = shipping;
        existing.cod_available = raw?.cod_available === true;
      } else {
        byProduct.set(productId, {
          productId,
          name,
          price,
          image,
          quantity,
          shipping_charges: shipping,
          cod_available: raw?.cod_available === true,
        });
      }
    } catch (error) {
      if (!dropInvalid) throw error;
    }
  }

  return Array.from(byProduct.values()).slice(0, MAX_CART_ITEMS);
}
