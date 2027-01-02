// Monthly commission places: the limit, the bookings, and whether the site
// shows them. Admin only. Rules are in lib/commissionPlaces.js.
import { verifyAdmin } from '../../../lib/authMiddleware';
import connectDB from '../../../lib/mongodb';
import CommissionBook from '../../../models/CommissionBook';
import { DEFAULT_LIMIT, MAX_LIMIT, bookableMonths, isStale, makeBooking, monthLabel, publicPlaces, takenIn } from '../../../lib/commissionPlaces';

const view = (book) => ({
  active: book.active,
  limit: book.limit,
  checkedAt: book.checkedAt,
  stale: isStale(book),
  months: bookableMonths().map((key) => ({ key, label: monthLabel(key), taken: takenIn(book, key) })),
  bookings: [...book.bookings]
    .sort((a, b) => b.year - a.year || b.number - a.number)
    .map(({ _id, month, year, number, piece }) => ({ id: String(_id), month, year, number, piece })),
  preview: publicPlaces({ active: true, limit: book.limit, checkedAt: new Date(), bookings: book.bookings }),
});

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ success: false, message: `Method ${req.method} not allowed` });
  }

  try {
    await connectDB();
    const book = (await CommissionBook.findById('main')) || new CommissionBook({ _id: 'main', limit: DEFAULT_LIMIT });
    if (req.method === 'GET') return res.status(200).json({ success: true, data: view(book) });

    const fail = (message) => res.status(400).json({ success: false, message });
    const { action, month, piece, id, limit, active } = req.body || {};
    if (action === 'book') {
      const { booking, error } = makeBooking(book, { month, piece });
      if (error) return fail(error);
      book.bookings.push(booking);
    } else if (action === 'remove') {
      const booking = book.bookings.find((b) => String(b._id) === String(id));
      if (!booking) return fail('That booking is already gone');
      book.bookings.pull(booking._id);
    } else if (action === 'settings') {
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) return fail(`The limit must be a whole number from 1 to ${MAX_LIMIT}`);
      if (typeof active !== 'boolean') return fail('active must be true or false');
      book.limit = limit;
      book.active = active;
    } else if (action !== 'confirm') {
      return fail('Unknown action');
    }
    book.checkedAt = new Date();
    await book.save();

    await Promise.all(['/', '/commission'].map((path) => res.revalidate(path).catch(() => {}))); // best effort
    return res.status(200).json({ success: true, data: view(book) });
  } catch (error) {
    if (error?.name === 'VersionError' || error?.code === 11000) {
      return res.status(409).json({ success: false, message: 'The numbers changed in another tab. Refresh and try again.' });
    }
    console.error('[commission-places] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

export const config = { api: { bodyParser: { sizeLimit: '8kb' } } };
