import test from 'node:test';
import assert from 'node:assert/strict';
import { bookableMonths, currentMonth, makeBooking, publicPlaces } from '../lib/commissionPlaces.js';
import { commissionCardSvg } from '../lib/commissionCard.js';

const now = new Date('2027-01-10T12:00:00+05:30');
const filled = (counts) => Object.entries(counts).flatMap(([month, n]) =>
  Array.from({ length: n }, (_, i) => ({ month, year: 2027, number: i + 1, piece: 'Bouquet' })));
const book = (counts = {}, extra = {}) => ({ active: true, limit: 15, checkedAt: now, bookings: filled(counts), ...extra });

test('nothing shows until it is switched on, or once the numbers are old', () => {
  assert.equal(publicPlaces(null, now), null);
  assert.equal(publicPlaces(book({}, { active: false }), now), null);
  assert.equal(publicPlaces(book({}, { checkedAt: null }), now), null);
  assert.equal(publicPlaces(book(), new Date('2027-01-25T12:00:00+05:30')), null);
});

test('the words follow the real bookings', () => {
  const words = (...counts) => { const p = publicPlaces(book(Object.fromEntries(counts.map((n, i) => [`2027-0${i + 1}`, n]))), now); return [p.button, p.status, p.line]; };
  assert.deepEqual(words(0), ['Reserve your place', 'January is open', 'January is open.']);
  assert.deepEqual(words(9), ['Reserve your place', '6 left in January', '6 places left in January.']);
  assert.deepEqual(words(14), ['Reserve your place', '1 left in January', '1 place left in January.']);
  assert.deepEqual(words(15, 2), ['Reserve for February', 'January is full', 'January is full. Now booking February.']);
  assert.deepEqual(words(15, 15), ['Reserve for March', 'February is full', 'January and February are full. Now booking March.']);
  assert.deepEqual(words(15, 15, 15), ['Join the waiting list', 'Full until April', 'January to March are full.']);
});

test('visitors never receive the bookings themselves', () => {
  assert.deepEqual(Object.keys(publicPlaces(book({ '2027-01': 9 }), now)).sort(), ['button', 'limit', 'line', 'status']);
});

test('months turn over at midnight in India and across the year', () => {
  assert.equal(currentMonth(new Date('2027-01-31T23:59:00+05:30')), '2027-01');
  assert.equal(currentMonth(new Date('2027-02-01T00:01:00+05:30')), '2027-02');
  assert.deepEqual(bookableMonths(new Date('2027-11-15T12:00:00Z')), ['2027-11', '2027-12', '2028-01']);
});

test('bookings are numbered through the year and stop at the limit', () => {
  const b = book({ '2027-01': 14 });
  const { booking } = makeBooking(b, { month: '2027-01', piece: '  Rose   bouquet ' }, now);
  assert.deepEqual([booking.number, booking.piece], [15, 'Rose bouquet']);
  b.bookings.push(booking);
  assert.match(makeBooking(b, { month: '2027-01', piece: 'Doll' }, now).error, /full/);
  assert.equal(makeBooking(b, { month: '2027-02', piece: 'Doll' }, now).booking.number, 16);
  for (const bad of [{ month: '2026-12', piece: 'x' }, { month: '2027-09', piece: 'x' }, { month: '2027-01', piece: ' ' }, {}]) assert.ok(makeBooking(b, bad, now).error);
});

test('the card shows the number and treats the piece name as plain text', () => {
  const svg = commissionCardSvg({ number: 14, year: 2027, month: '2027-01', piece: '<script>alert(1)</script>' });
  assert.ok(svg.includes('No. 014') && svg.includes('January 2027'));
  assert.ok(!svg.includes('<script'));
});
