// lib/adminRoute.js
// Shared guard for admin-only API routes: verified admin session (JWT, admin
// role, same-origin check on writes), no caching, allowed methods. The single
// admin's username from the verified token is passed on for audit logging.

import { verifyAdmin } from './authMiddleware';

export function withAdmin(methods, handler) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods);
      return res.status(405).json({ success: false, message: 'Method not allowed' });
    }
    const auth = verifyAdmin(req);
    if (!auth.valid || auth.user?.role !== 'admin') {
      return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });
    }
    try {
      return await handler(req, res, { actor: String(auth.user.username || 'admin') });
    } catch (error) {
      // Log the route and error type only — never request bodies (they can
      // hold names, phone numbers and notes).
      console.error(`[admin] ${req.method} ${String(req.url || '').split('?')[0]}:`, error?.name || 'Error', error?.code || '');
      if (error?.name === 'ValidationError' || error?.name === 'CastError') {
        return res.status(400).json({ success: false, message: 'Some fields are not valid.' });
      }
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, message: 'That record is already linked elsewhere.' });
      }
      return res.status(500).json({ success: false, message: 'Something went wrong.' });
    }
  };
}
