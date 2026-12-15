import { getAuth } from '@clerk/nextjs/server';
import connectDb from '../../lib/mongodb';
import Cart from '../../models/Cart';
import { enforceRateLimit } from '../../lib/rateLimit';
import { normalizeCartItems } from '../../lib/cartValidation';

export default async function handler(req, res) {
  const { userId } = getAuth(req);
  res.setHeader('Cache-Control', 'no-store');

  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  if (req.method !== 'GET') {
    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'cart_write',
      key: userId,
      points: 120,
      duration: 5 * 60,
      blockDuration: 60,
      message: 'Too many cart updates. Please try again shortly.',
    });
    if (!allowed) return;
  }

  try {
    await connectDb();

    if (req.method === 'GET') {
      const cart = await Cart.findOne({ userId }).lean();
      return res.status(200).json({ items: cart?.items || [] });
    }

    if (req.method === 'POST') {
      let items;
      try {
        items = normalizeCartItems(req.body?.items);
      } catch (error) {
        return res.status(400).json({ error: error.message || 'Invalid cart data' });
      }

      const cart = await Cart.findOneAndUpdate(
        { userId },
        { $set: { items }, $setOnInsert: { userId } },
        { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
      );

      return res.status(200).json({ success: true, message: 'Cart saved successfully', items: cart.items });
    }

    await Cart.findOneAndUpdate(
      { userId },
      { $set: { items: [] }, $setOnInsert: { userId } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    );
    return res.status(200).json({ success: true, message: 'Cart cleared successfully', items: [] });
  } catch (error) {
    console.error('[cart] Error:', error?.message || error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
