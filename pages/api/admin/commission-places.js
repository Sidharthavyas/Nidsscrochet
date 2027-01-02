// Monthly commission places: the limit, how many are booked, and whether the
// site shows them. Admin only. Rules are in lib/commissionPlaces.js.
import { verifyAdmin } from '../../../lib/authMiddleware';
import connectDB from '../../../lib/mongodb';
import CommissionBook from '../../../models/CommissionBook';
import { DEFAULT_LIMIT, bookableMonths, checkPlaces, isStale, monthLabel, takenIn } from '../../../lib/commissionPlaces';

const view = (book) => ({
  active: book.active,
  limit: book.limit,
  stale: isStale(book),
  months: bookableMonths().map((key) => ({ key, label: monthLabel(key), taken: takenIn(book, key) })),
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

    const { error, ...values } = checkPlaces(req.body || {});
    if (error) return res.status(400).json({ success: false, message: error });
    book.set({ ...values, checkedAt: new Date() });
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
