// pages/api/admin/leads/[id]/payments.js
// Admin-only. Record money actually received (advance / payment) or refunded
// for a lead, or remove a wrongly entered payment. "Amount received" is always
// computed from these rows — never typed in or inferred from the status.

import mongoose from 'mongoose';
import connectDB from '../../../../../lib/mongodb';
import Lead, { Payment } from '../../../../../models/Lead';
import { audit } from '../../../../../models/AuditLog';
import { withAdmin } from '../../../../../lib/adminRoute';
import { PAYMENT_KINDS, PAYMENT_METHODS, leadMoney } from '../../../../../lib/leadMetrics';
import { cleanAmount, cleanDate, cleanText } from '../../../../../lib/leadServer';

export default withAdmin(['POST', 'DELETE'], async (req, res, { actor }) => {
  const { id } = req.query;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ success: false, message: 'Lead not found' });
  await connectDB();
  const lead = await Lead.findById(id).select('_id orderValue').lean();
  if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

  if (req.method === 'POST') {
    const body = req.body || {};
    const amount = cleanAmount(body.amount);
    const receivedAt = cleanDate(body.receivedAt) ?? new Date();
    if (!PAYMENT_KINDS.includes(body.kind)) return res.status(400).json({ success: false, message: 'Choose advance, payment or refund.' });
    if (!amount || amount <= 0) return res.status(400).json({ success: false, message: 'Enter an amount above zero.' });
    if (!receivedAt) return res.status(400).json({ success: false, message: 'Payment date is not valid.' });

    const payment = await Payment.create({
      lead: lead._id,
      kind: body.kind,
      amount,
      receivedAt,
      method: PAYMENT_METHODS.includes(body.method) ? body.method : 'other',
      reference: cleanText(body.reference, 100),
    });
    await audit(actor, `payment.add_${body.kind}`, 'lead', id, ['payments']);
    const payments = await Payment.find({ lead: lead._id }).lean();
    return res.status(201).json({ success: true, data: { paymentId: payment._id, money: leadMoney(lead.orderValue, payments) } });
  }

  const paymentId = String(req.query.paymentId || '');
  if (!mongoose.isValidObjectId(paymentId)) return res.status(404).json({ success: false, message: 'Payment not found' });
  const result = await Payment.deleteOne({ _id: paymentId, lead: lead._id });
  if (!result.deletedCount) return res.status(404).json({ success: false, message: 'Payment not found' });
  await audit(actor, 'payment.delete', 'lead', id, ['payments']);
  const payments = await Payment.find({ lead: lead._id }).lean();
  return res.status(200).json({ success: true, data: { money: leadMoney(lead.orderValue, payments) } });
});
