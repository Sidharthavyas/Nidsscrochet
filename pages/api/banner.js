import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Banner from '../../models/Banner';
import { sanitizeHTML } from '../../lib/security';

export default async function handler(req, res) {
  const { method } = req;
  res.setHeader('Cache-Control', method === 'GET' ? 'public, s-maxage=60, stale-while-revalidate=300' : 'no-store');

  if (method === 'OPTIONS') return res.status(204).end();

  try {
    await connectDB();

    if (method === 'GET') {
      const banner = await Banner.findOne().sort({ updatedAt: -1 }).lean();
      return res.status(200).json({ success: true, data: banner || { text: '', active: false } });
    }

    const auth = verifyAdmin(req);
    if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

    if (method === 'PUT') {
      const { text, active } = req.body || {};
      if (active !== undefined && typeof active !== 'boolean') {
        return res.status(400).json({ success: false, message: 'active must be a boolean' });
      }
      if (text !== undefined && typeof text !== 'string') {
        return res.status(400).json({ success: false, message: 'text must be a string' });
      }
      const cleanText = text === undefined ? undefined : sanitizeHTML(text).trim().slice(0, 500);

      let banner = await Banner.findOne();
      if (banner) {
        if (cleanText !== undefined) banner.text = cleanText;
        if (active !== undefined) banner.active = active;
        await banner.save();
      } else {
        banner = await Banner.create({ text: cleanText || '', active: active ?? true });
      }

      try { await res.revalidate('/'); } catch (_) { /* best effort */ }
      return res.status(200).json({ success: true, message: 'Banner updated successfully', data: banner });
    }

    res.setHeader('Allow', ['GET', 'PUT']);
    return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
  } catch (error) {
    console.error('[banner] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
