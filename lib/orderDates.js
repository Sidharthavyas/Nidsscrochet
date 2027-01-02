// lib/orderDates.js

/**
 * True until the end of the last order day (India time). Pages with an order-by
 * date stop asking for orders by a day that has gone.
 */
export const isOrderOpen = (page, now = new Date()) =>
  !page?.orderUntil || now.getTime() <= new Date(`${page.orderUntil}T23:59:59+05:30`).getTime();
