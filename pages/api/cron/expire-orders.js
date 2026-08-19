import crypto from 'crypto';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';

function safeEqual(a, b) {
  if (!a || !b) return false;
  const left = crypto.createHash('sha256').update(String(a), 'utf8').digest();
  const right = crypto.createHash('sha256').update(String(b), 'utf8').digest();
  return crypto.timingSafeEqual(left, right);
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('[cron/expire-orders] CRON_SECRET is not configured; refusing to run');
    return res.status(503).json({ error: 'Cron is not configured' });
  }

  const bearer = (req.headers.authorization || '').startsWith('Bearer ')
    ? req.headers.authorization.slice(7).trim()
    : '';
  if (!safeEqual(bearer, cronSecret)) return res.status(401).json({ error: 'Unauthorized' });

  try {
    await connectDB();
    const now = new Date();
    const result = await Order.updateMany(
      {
        paymentMethod: 'online',
        paymentVerified: false,
        status: { $in: ['pending', 'created'] },
        expiresAt: { $lt: now, $ne: null },
      },
      { $set: { status: 'cancelled', failureReason: 'payment_window_expired' } }
    );

    return res.status(200).json({ success: true, expiredCount: result.modifiedCount, timestamp: now.toISOString() });
  } catch (error) {
    console.error('[cron/expire-orders] Error:', error?.message || error);
    return res.status(500).json({ error: 'Failed to expire orders' });
  }
}
