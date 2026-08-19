import Razorpay from 'razorpay';

let client;

export function getRazorpayClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay credentials are not configured');
  }
  if (!client) {
    client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return client;
}

export async function ensureCapturedPayment(paymentId, expectedOrderId, expectedAmountPaise) {
  const razorpay = getRazorpayClient();
  let payment = await razorpay.payments.fetch(paymentId);

  const validate = (entity) => {
    if (!entity || entity.order_id !== expectedOrderId) {
      const err = new Error('Payment does not belong to this order');
      err.code = 'PAYMENT_ORDER_MISMATCH';
      throw err;
    }
    if (Number(entity.amount) !== Number(expectedAmountPaise) || entity.currency !== 'INR') {
      const err = new Error('Payment amount or currency does not match the order');
      err.code = 'PAYMENT_AMOUNT_MISMATCH';
      throw err;
    }
  };

  validate(payment);

  if (payment.status === 'captured' || payment.captured === true) return payment;

  if (payment.status === 'authorized') {
    try {
      await razorpay.payments.capture(paymentId, expectedAmountPaise, 'INR');
    } catch (captureError) {
      // Auto-capture can race with this request. Refetch before deciding it failed.
      console.warn('[razorpay] Capture attempt returned an error; refetching payment:', captureError?.message || captureError);
    }
    payment = await razorpay.payments.fetch(paymentId);
    validate(payment);
    if (payment.status === 'captured' || payment.captured === true) return payment;
  }

  const err = new Error(`Payment is not captured (status: ${payment.status || 'unknown'})`);
  err.code = 'PAYMENT_NOT_CAPTURED';
  throw err;
}

export async function createIdempotentRefund({ paymentId, amountPaise, idempotencyKey, reason }) {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay credentials are not configured');
  }

  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
      'X-Refund-Idempotency': idempotencyKey,
    },
    body: JSON.stringify({
      amount: Math.round(amountPaise),
      speed: 'normal',
      notes: { reason: String(reason || 'order_refund').slice(0, 200) },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.error?.description || data?.error?.reason || 'Razorpay refund request failed');
    err.status = response.status;
    err.razorpay = data;
    throw err;
  }
  return data;
}
