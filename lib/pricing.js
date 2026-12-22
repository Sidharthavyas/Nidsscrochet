// lib/pricing.js
// The ONE place an order total is worked out. The cart page, checkout page and
// both order APIs (Razorpay and COD) call priceOrder(), so the total a shopper
// sees is exactly what the server charges. Before Oct 2026 each of them did the
// maths separately and they drifted apart:
//   - shipping was worked out AFTER the coupon, so a big coupon pushed the
//     order under ₹500 and raised delivery to ₹70;
//   - a fixed coupon was capped at the product price, so it never covered
//     delivery (₹799 item + ₹60 delivery with an ₹858 coupon still cost ₹70);
//   - percentage coupons were rounded differently in the browser and server.
//
// Rules:
//   1. Delivery is based on the product value BEFORE any coupon.
//   2. A fixed-amount coupon applies to the whole order, delivery included.
//      A percentage coupon applies to the products.
//   3. At least MIN_PAYABLE is always left to pay (Razorpay's minimum is ₹1).

import { computeShipping } from './shipping.js';

export const MIN_PAYABLE = 1;

export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const unitPrice = (item) => parseFloat(String(item?.price ?? '').replace(/[^\d.]/g, '')) || 0;

/**
 * @param {Array<{price, quantity, shipping_charges}>} items
 * @param {{discountType: 'percentage'|'fixed', discountValue: number}|null} coupon
 * @returns {{subtotal: number, shipping: number, discount: number, total: number}}
 */
export function priceOrder(items = [], coupon = null) {
  const subtotal = money(
    items.reduce((sum, item) => sum + unitPrice(item) * (Number(item?.quantity) || 0), 0)
  );
  const shipping = money(computeShipping(items, subtotal));

  let discount = 0;
  if (coupon && subtotal > 0) {
    const value = Number(coupon.discountValue) || 0;
    discount = coupon.discountType === 'percentage'
      ? Math.floor(subtotal * (value / 100))
      : value;
    const maxDiscount = Math.max(0, money(subtotal + shipping - MIN_PAYABLE));
    discount = money(Math.min(Math.max(0, discount), maxDiscount));
  }

  return {
    subtotal,
    shipping,
    discount,
    total: money(subtotal + shipping - discount),
  };
}
