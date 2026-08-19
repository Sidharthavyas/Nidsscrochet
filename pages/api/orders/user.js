import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized — please sign in' });

  try {
    await connectDB();
    const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 50));
    const query = {
      'customer.clerkUserId': userId,
      status: { $nin: ['pending', 'created'] },
    };

    const [orders, total] = await Promise.all([
      Order.find(query)
        .select('-signature -processedWebhookEvents -couponRedemptionKey -checkoutTokenHash -accessTokenHash')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(query),
    ]);

    return res.status(200).json({ success: true, data: orders, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('[orders/user] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}
