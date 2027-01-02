// lib/commissionPlaces.js
// Monthly places for custom commissions.
//
// The count is never typed in. It is the number of bookings recorded in the
// admin, so the site cannot show a place as taken unless an order took it.
// Shop pieces and bulk orders are separate and never use a place.

export const DEFAULT_LIMIT = 15;
export const MAX_LIMIT = 99;
/** This month and the two after it can be booked. */
export const MONTHS_AHEAD = 3;
/** If nobody has touched the numbers for this long, the site stops showing them. */
export const STALE_AFTER_DAYS = 14;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_KEY = /^20\d\d-(0[1-9]|1[0-2])$/;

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

export const takenIn = (book, month) => (book?.bookings || []).filter((b) => b.month === month).length;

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

/** Checks a new booking. Returns { error } or { booking }. */
export function makeBooking(book, { month, piece } = {}, now = new Date()) {
  if (!MONTH_KEY.test(String(month)) || !bookableMonths(now).includes(month)) return { error: 'Choose one of the months shown' };
  const name = String(piece || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) return { error: 'Write what the piece is, for example Rose and daisy bouquet' };
  if (takenIn(book, month) >= book.limit) return { error: `${monthLabel(month)} is full. Book the next month, or raise the limit first.` };
  const year = Number(month.slice(0, 4));
  const last = Math.max(0, ...(book.bookings || []).filter((b) => b.year === year).map((b) => b.number));
  return { booking: { month, year, number: last + 1, piece: name, at: now } };
}

export const commissionNumber = (number) => String(number).padStart(3, '0');
