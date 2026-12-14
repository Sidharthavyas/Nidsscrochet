import { getAuth } from '@clerk/nextjs/server';
import connectDb from '../../../lib/mongodb';
import Cart from '../../../models/Cart';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { normalizeCartItems } from '../../../lib/cartValidation';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'cart_merge',
    key: userId,
    points: 20,
    duration: 10 * 60,
    blockDuration: 60,
    message: 'Too many cart merge attempts. Please try again shortly.',
  });
  if (!allowed) return;

  try {
    const guestItems = normalizeCartItems(req.body?.items, { dropInvalid: true });
    await connectDb();

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = new Cart({ userId, items: guestItems });
    } else {
      cart.mergeItems(guestItems);
    }
    await cart.save();

    return res.status(200).json({ success: true, message: 'Cart merged successfully', items: cart.items });
  } catch (error) {
    console.error('[cart-merge] Error:', error?.message || error);
    return res.status(400).json({ error: 'Invalid cart data' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
