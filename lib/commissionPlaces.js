// lib/commissionPlaces.js
// Monthly places for custom commissions.
//
// The owner keeps orders in a separate inventory app and types in how many custom
// orders are booked each month. Shop pieces and bulk orders never use a place.

export const DEFAULT_LIMIT = 15;
export const MAX_LIMIT = 99;
/** This month and the two after it can be booked. */
export const MONTHS_AHEAD = 3;
/** If nobody has touched the numbers for this long, the site stops showing them. */
export const STALE_AFTER_DAYS = 14;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const monthName = (key) => MONTH_NAMES[Number(key.slice(5, 7)) - 1];
export const monthLabel = (key) => `${monthName(key)} ${key.slice(0, 4)}`;

const addMonths = (key, count) => {
  const index = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
};

/** The month it is in India, as '2027-01'. */
export const currentMonth = (now = new Date()) =>
  new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 7);

export const bookableMonths = (now = new Date()) =>
  Array.from({ length: MONTHS_AHEAD }, (_, i) => addMonths(currentMonth(now), i));

export const takenIn = (book, month) => (book?.taken || []).find((m) => m.month === month)?.count || 0;

export const isStale = (book, now = new Date()) =>
  !book?.checkedAt || now.getTime() - new Date(book.checkedAt).getTime() > STALE_AFTER_DAYS * 86400000;

/** What visitors see, or null for nothing. Safe to send to the browser. */
export function publicPlaces(book, now = new Date()) {
  if (!book?.active || isStale(book, now)) return null;
  const { limit } = book;
  const months = bookableMonths(now);
  const open = months.find((month) => takenIn(book, month) < limit);

  // `status` sits inside the button; `line` is the same news as a sentence.
  if (!open) {
    return {
      limit,
      button: 'Join the waiting list',
      status: `Full until ${monthName(addMonths(months.at(-1), 1))}`,
      line: `${monthName(months[0])} to ${monthName(months.at(-1))} are full.`,
    };
  }
  const name = monthName(open);
  if (open !== months[0]) {
    const before = monthName(months[months.indexOf(open) - 1]);
    const first = monthName(months[0]);
    return {
      limit,
      button: `Reserve for ${name}`,
      status: `${before} is full`,
      line: `${before === first ? `${first} is full.` : `${first} and ${before} are full.`} Now booking ${name}.`,
    };
  }
  const left = limit - takenIn(book, open);
  // Early in the month the limit says more than the count does.
  const early = left > (limit * 2) / 3;
  return {
    limit,
    button: 'Reserve your place',
    status: early ? `${name} is open` : `${left} left in ${name}`,
    line: early ? `${name} is open.` : `${left} ${left === 1 ? 'place' : 'places'} left in ${name}.`,
  };
}

/** Checks what the owner typed. Returns { error } or the values to save. */
export function checkPlaces({ active, limit, taken } = {}, now = new Date()) {
  const whole = (value, min) => Number.isInteger(value) && value >= min && value <= MAX_LIMIT;
  if (typeof active !== 'boolean') return { error: 'active must be true or false' };
  if (!whole(limit, 1)) return { error: `The monthly limit must be a whole number from 1 to ${MAX_LIMIT}` };
  const months = bookableMonths(now).map((month) => ({ month, count: taken?.[month] }));
  const wrong = months.find((m) => !whole(m.count, 0));
  if (wrong) return { error: `${monthLabel(wrong.month)} must be a whole number from 0 to ${MAX_LIMIT}. Refresh the page if that month is not shown.` };
  return { active, limit, taken: months };
}

export const commissionNumber = (number) => String(number).padStart(3, '0');
