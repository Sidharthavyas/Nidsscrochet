// pages/api/admin/customers/[id].js
// Admin-only. PATCH corrects a customer's details. POST { action: 'erase' }
// handles an erasure request: name, phone, country and all free-text notes on
// the customer and their leads are removed. Amounts, dates and linked order IDs
// stay where tax/accounting retention applies. Every action is audit-logged.

import mongoose from 'mongoose';
import connectDB from '../../../../lib/mongodb';
import Lead, { Customer } from '../../../../models/Lead';
import { audit } from '../../../../models/AuditLog';
import { withAdmin } from '../../../../lib/adminRoute';
import { normalisePhone } from '../../../../lib/leadMetrics';
import { cleanCountry, cleanText } from '../../../../lib/leadServer';

export default withAdmin(['PATCH', 'POST'], async (req, res, { actor }) => {
  const { id } = req.query;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ success: false, message: 'Customer not found' });
  await connectDB();
  const customer = await Customer.findById(id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
  const body = req.body || {};

  if (req.method === 'POST') {
    if (body.action !== 'erase') return res.status(400).json({ success: false, message: 'Unknown action' });
    customer.name = 'Erased customer';
    customer.phone = undefined;
    customer.country = null;
    customer.notes = '';
    customer.erasedAt = new Date();
    await customer.save();
    const result = await Lead.updateMany(
      { customer: customer._id },
      { $set: { notes: '', description: '', lostReason: '', erasedAt: new Date() } }
    );
    await audit(actor, 'customer.erase', 'customer', id, ['name', 'phone', 'country', 'notes', `leads:${result.modifiedCount}`]);
    return res.status(200).json({ success: true });
  }

  if (customer.erasedAt) return res.status(400).json({ success: false, message: 'This customer was erased.' });
  const changed = [];
  if ('name' in body) {
    const name = cleanText(body.name, 120);
    if (!name) return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    customer.name = name;
    changed.push('name');
  }
  if ('phone' in body) {
    const phone = normalisePhone(body.phone);
    if (!phone) return res.status(400).json({ success: false, message: 'Enter a valid phone number (with + and country code outside India).' });
    customer.phone = phone;
    changed.push('phone');
  }
  if ('country' in body) {
    const country = cleanCountry(body.country);
    if (country === undefined) return res.status(400).json({ success: false, message: 'Country must be a 2-letter code.' });
    customer.country = country;
    changed.push('country');
  }
  if ('notes' in body) {
    customer.notes = cleanText(body.notes, 1000);
    changed.push('notes');
  }
  await customer.save();
  if (changed.length) await audit(actor, 'customer.update', 'customer', id, changed);
  return res.status(200).json({ success: true, data: { _id: customer._id, name: customer.name, phone: customer.phone, country: customer.country, notes: customer.notes } });
});
