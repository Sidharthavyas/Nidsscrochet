import { verifyAdmin } from '../../lib/authMiddleware';
import { enforceRateLimit } from '../../lib/rateLimit';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ message: 'Use POST request' });
  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ message: auth.error || 'Invalid admin session' });

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'admin_revalidate',
    points: 10,
    duration: 60,
    key: auth.user.username || 'admin',
    message: 'Too many updates. Wait a minute and try again.',
  });
  if (!allowed) return;

  try {
    await res.revalidate('/');
    await connectDB();
    const products = await Product.find({ active: true }).select('_id slug category').limit(1000).lean();

    // Revalidation is intentionally sequential in modest batches to avoid creating a
    // sudden outbound/function spike if the catalogue grows.
    for (const product of products) {
      try {
        await res.revalidate(`/product/${product.slug || product._id.toString()}`);
      } catch (error) {
        console.warn(`[revalidate] Product ${product._id} failed:`, error?.message || error);
      }
    }

    return res.status(200).json({ success: true, message: 'Homepage and product pages updated', timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('[revalidate] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal error' });
  }
}