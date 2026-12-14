// pages/api/bulk-enquiry.js
// Receives the /bulk-orders enquiry form and emails it to the business inbox
// (lib/email.js sendBulkEnquiryEmail). Nothing is stored. Visitors who prefer
// WhatsApp send the same details from the page without calling this route.

import { enforceRateLimit } from '../../lib/rateLimit';
import { isValidEmail, sanitizeText } from '../../lib/security';
import { sendBulkEnquiryEmail } from '../../lib/email';
import { ENQUIRY_AUDIENCES, ENQUIRY_PRODUCTS } from '../../lib/bulkOrders';

const clean = (value, max) => sanitizeText(String(value ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const body = req.body || {};

  // Honeypot: a hidden field people never fill in. Pretend success to bots.
  if (String(body.website || '').trim()) return res.status(200).json({ success: true });

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'bulk_enquiry',
    points: 5,
    duration: 60 * 60,
    message: 'Too many enquiries from this connection. Please try again later or message us on WhatsApp.',
  });
  if (!allowed) return undefined;

  const enquiry = {
    name: clean(body.name, 100),
    company: clean(body.company, 120),
    email: clean(body.email, 254).toLowerCase(),
    phone: clean(body.phone, 30),
    audience: ENQUIRY_AUDIENCES.includes(body.audience) ? body.audience : '',
    products: (Array.isArray(body.products) ? body.products : []).filter((p) => ENQUIRY_PRODUCTS.includes(p)).slice(0, ENQUIRY_PRODUCTS.length),
    quantity: clean(body.quantity, 60),
    deadline: clean(body.deadline, 40),
    message: sanitizeText(String(body.message ?? '')).trim().slice(0, 2000),
  };

  const errors = [];
  if (enquiry.name.length < 2) errors.push('Please enter your name.');
  if (!isValidEmail(enquiry.email)) errors.push('Please enter a valid email address.');
  if (enquiry.message.length < 10) errors.push('Please tell us a little about what you need.');
  if (errors.length) return res.status(400).json({ success: false, message: errors.join(' ') });

  const result = await sendBulkEnquiryEmail(enquiry);
  if (!result.success) {
    return res.status(502).json({
      success: false,
      message: 'We could not send your enquiry by email right now. Please send it on WhatsApp instead.',
    });
  }
  return res.status(200).json({ success: true });
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
