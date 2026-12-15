import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../lib/mongodb';
import UserProfile from '../../models/UserProfile';
import { enforceRateLimit } from '../../lib/rateLimit';
import { isValidEmail, sanitizeHTML } from '../../lib/security';

function clean(value, max) {
  return sanitizeHTML(String(value || '')).trim().slice(0, max);
}

export default async function handler(req, res) {
  const { userId } = getAuth(req);
  res.setHeader('Cache-Control', 'no-store');
  if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ success: false, message: 'Method not allowed' });

  if (req.method === 'POST') {
    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'profile_write',
      key: userId,
      points: 30,
      duration: 10 * 60,
      blockDuration: 60,
    });
    if (!allowed) return;
  }

  try {
    await connectDB();

    if (req.method === 'GET') {
      const profile = await UserProfile.findOne({ clerkUserId: userId }).lean();
      return res.status(200).json({ success: true, profile: profile || null });
    }

    const { name, email, phone, address } = req.body || {};
    if (name === undefined && email === undefined && phone === undefined && address === undefined) {
      return res.status(400).json({ success: false, message: 'No data provided' });
    }

    const update = {};
    if (name !== undefined) update.name = clean(name, 200);
    if (email !== undefined) {
      const normalized = String(email || '').trim().toLowerCase().slice(0, 320);
      if (normalized && !isValidEmail(normalized)) return res.status(400).json({ success: false, message: 'Invalid email address' });
      update.email = normalized;
    }
    if (phone !== undefined) {
      const normalized = String(phone || '').trim().slice(0, 30);
      if (normalized && !/^\+?[0-9 ()-]{7,30}$/.test(normalized)) return res.status(400).json({ success: false, message: 'Invalid phone number' });
      update.phone = normalized;
    }
    if (address !== undefined) update.address = clean(address, 1000);

    const profile = await UserProfile.findOneAndUpdate(
      { clerkUserId: userId },
      { $set: update, $setOnInsert: { clerkUserId: userId } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    );
    return res.status(200).json({ success: true, profile });
  } catch (error) {
    console.error('[user-profile] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
