// pages/api/testimonials/index.js
// Public endpoint for GENERAL customer reviews (the /reviews page).
// Product reviews live in pages/api/reviews.js and are not touched here.
//
//   GET  → approved testimonials only, newest first, paginated
//   POST → submit a new testimonial; always stored as pending (approved: false)

import os from 'os';
import { IncomingForm } from 'formidable';
import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Testimonial from '../../../models/Testimonial';
import { enforceRateLimit, getClientIp } from '../../../lib/rateLimit';
import { isValidEmail, sanitizeHTML } from '../../../lib/security';
import {
  displayText,
  summarizeRatings,
  TESTIMONIAL_LIMITS,
  TESTIMONIALS_PAGE_SIZE,
  toPublicTestimonial,
} from '../../../lib/testimonials';
import {
  containsLink,
  contentFingerprint,
  deleteTestimonialPhoto,
  findCompletedOrderByNumber,
  hashValue,
  hasCompletedOrderForUser,
  removeTempFile,
  uploadTestimonialPhoto,
  validateTestimonialPhoto,
} from '../../../lib/testimonialServer';

export const config = {
  api: { bodyParser: false },
};

// A real person needs more than a couple of seconds to read the form, pick a
// rating and write something. Bots usually post instantly.
const MIN_FILL_MS = 3000;
const MAX_PENDING_PER_IP = 3;
const DUPLICATE_WINDOW_MS = 60 * 24 * 60 * 60 * 1000;

class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const field = (fields, key) => {
  const value = fields?.[key];
  return String((Array.isArray(value) ? value[0] : value) ?? '');
};

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    let rejectedType = false;
    const form = new IncomingForm({
      multiples: false,
      keepExtensions: true,
      maxFiles: 1,
      maxFileSize: TESTIMONIAL_LIMITS.photoMaxBytes,
      maxTotalFileSize: TESTIMONIAL_LIMITS.photoMaxBytes,
      maxFields: 12,
      maxFieldsSize: 20 * 1024,
      allowEmptyFiles: false,
      minFileSize: 1,
      uploadDir: process.env.VERCEL ? '/tmp' : os.tmpdir(),
      filter: ({ name, mimetype }) => {
        const ok = name === 'photo' && Boolean(mimetype && mimetype.startsWith('image/'));
        if (!ok && name === 'photo') rejectedType = true;
        return ok;
      },
    });
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err);
      const raw = files?.photo;
      const photo = Array.isArray(raw) ? raw[0] : raw;
      resolve({ fields, photo: photo && photo.size > 0 ? photo : null, rejectedType });
    });
  });
}

async function handleGet(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  const page = Math.max(1, Math.min(200, parseInt(req.query.page, 10) || 1));
  const limit = Math.max(1, Math.min(24, parseInt(req.query.limit, 10) || TESTIMONIALS_PAGE_SIZE));

  // `approved: true` is hard-coded; nothing in the query string can widen it.
  const filter = { approved: true };
  const [docs, total, agg] = await Promise.all([
    Testimonial.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name rating comment photo verifiedPurchase createdAt')
      .lean(),
    Testimonial.countDocuments(filter),
    Testimonial.aggregate([{ $match: filter }, { $group: { _id: null, average: { $avg: '$rating' } } }]),
  ]);

  return res.status(200).json({
    success: true,
    testimonials: docs.map(toPublicTestimonial),
    page,
    hasMore: page * limit < total,
    stats: summarizeRatings(total, agg[0]?.average),
  });
}

async function handlePost(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const ip = getClientIp(req);
  const hourly = await enforceRateLimit(req, res, {
    keyPrefix: 'testimonial_submit_hour',
    points: 3,
    duration: 60 * 60,
    key: ip,
    message: 'You’ve sent a few reviews already. Please try again in an hour.',
  });
  if (!hourly) return;
  const daily = await enforceRateLimit(req, res, {
    keyPrefix: 'testimonial_submit_day',
    points: 6,
    duration: 24 * 60 * 60,
    key: ip,
    message: 'You’ve reached today’s review limit. Please try again tomorrow.',
  });
  if (!daily) return;

  let photoFile = null;
  let uploadedPhoto = null;

  try {
    let parsed;
    try {
      parsed = await parseMultipart(req);
    } catch (error) {
      const tooLarge = error?.httpCode === 413 || /maxFileSize|maxTotalFileSize|exceeded/i.test(String(error?.message));
      throw new InputError(tooLarge ? 'That photo is too large. Please use one under 3.5 MB.' : 'The review could not be read. Please try again.', tooLarge ? 413 : 400);
    }
    const { fields, photo, rejectedType } = parsed;
    photoFile = photo;

    // Honeypot: a hidden field real visitors never see. Pretend it worked so the
    // bot has no signal to adapt to, but store nothing.
    if (field(fields, 'website').trim()) {
      return res.status(201).json({ success: true, message: 'Thank you! Your review will appear once it’s approved.' });
    }
    const startedAt = Number(field(fields, 'startedAt'));
    if (!Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) {
      throw new InputError('That was quick! Please take a moment and submit again.');
    }

    if (rejectedType) throw new InputError('Photos must be JPG, PNG or WebP images.');

    // ---- Content ---------------------------------------------------------
    const name = sanitizeHTML(field(fields, 'name')).replace(/\s+/g, ' ').trim();
    const comment = sanitizeHTML(field(fields, 'comment')).replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    const rating = Number(field(fields, 'rating'));

    if (!name) throw new InputError('Please add your name.');
    // Limits are measured on the text the customer typed, not the escaped form.
    const nameLength = displayText(name).length;
    const commentLength = displayText(comment).length;
    if (nameLength > TESTIMONIAL_LIMITS.nameMax) throw new InputError(`Name can be up to ${TESTIMONIAL_LIMITS.nameMax} characters.`);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new InputError('Please choose a rating from 1 to 5 stars.');
    if (commentLength < TESTIMONIAL_LIMITS.commentMin) throw new InputError(`Please write at least ${TESTIMONIAL_LIMITS.commentMin} characters.`);
    if (commentLength > TESTIMONIAL_LIMITS.commentMax) throw new InputError(`Reviews can be up to ${TESTIMONIAL_LIMITS.commentMax} characters.`);
    if (containsLink(comment) || containsLink(name)) throw new InputError('Links can’t be included in reviews. Please remove them and try again.');

    await connectDB();

    // ---- Identity & verification -----------------------------------------
    // Signing in is optional. When a Clerk session is present we use it for
    // verification and to keep it to one review per account.
    const { userId } = getAuth(req);
    const orderIdInput = field(fields, 'orderId').trim().slice(0, TESTIMONIAL_LIMITS.orderIdMax);
    const emailInput = field(fields, 'email').trim().toLowerCase().slice(0, 320);

    if (userId && (await Testimonial.exists({ clerkUserId: userId }))) {
      throw new InputError('You’ve already shared a review — thank you so much!', 409);
    }

    let verifiedPurchase = false;
    let verifiedOrderId;

    if (orderIdInput || emailInput) {
      if (!orderIdInput || !emailInput) throw new InputError('To verify your order, enter both the order number and the email you used at checkout.');
      if (!isValidEmail(emailInput)) throw new InputError('Please enter a valid email address.');
      const order = await findCompletedOrderByNumber(orderIdInput, emailInput);
      if (!order) {
        throw new InputError('We couldn’t match that order number and email. Check both, or leave them blank to post without verification.');
      }
      if (await Testimonial.exists({ verifiedOrderId: order.orderId })) {
        throw new InputError('A review has already been shared for this order — thank you!', 409);
      }
      verifiedPurchase = true;
      verifiedOrderId = order.orderId;
    } else if (userId) {
      verifiedPurchase = await hasCompletedOrderForUser(userId);
    }

    // ---- Duplicate & flood protection ------------------------------------
    const ipHash = hashValue(`ip:${ip}`);
    const contentHash = contentFingerprint(comment);
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS);

    const [duplicate, pendingFromIp] = await Promise.all([
      // Same words from the same connection or the same name = a resubmission.
      Testimonial.exists({ contentHash, createdAt: { $gte: since }, $or: [{ ipHash }, { name }] }),
      Testimonial.countDocuments({ ipHash, approved: false }),
    ]);
    if (duplicate) throw new InputError('This review has already been submitted — thank you!', 409);
    if (pendingFromIp >= MAX_PENDING_PER_IP) {
      throw new InputError('You already have reviews waiting for approval. Please check back soon.', 429);
    }

    // ---- Optional photo ---------------------------------------------------
    // Uploaded only after every other check passes, so rejected reviews never
    // leave files behind on Cloudinary.
    if (photoFile) {
      const check = await validateTestimonialPhoto(photoFile);
      if (!check.valid) throw new InputError(check.error || 'That photo could not be used.');
      try {
        uploadedPhoto = await uploadTestimonialPhoto(photoFile);
      } catch (error) {
        console.error('[testimonials/post] Photo upload failed:', error?.message || error);
        throw new InputError('Your photo couldn’t be uploaded. Try again, or submit without a photo.', error?.isConfigError ? 503 : 502);
      }
    }

    // Whitelisted fields only. approved/featured are fixed to false here and
    // verifiedPurchase comes from the checks above — never from the request.
    await Testimonial.create({
      name,
      rating,
      comment,
      photo: uploadedPhoto || undefined,
      clerkUserId: userId || undefined,
      verifiedOrderId,
      verifiedPurchase,
      approved: false,
      featured: false,
      ipHash,
      contentHash,
    });

    return res.status(201).json({
      success: true,
      verifiedPurchase,
      message: 'Thank you! Your review will appear once it’s approved.',
    });
  } catch (error) {
    if (uploadedPhoto?.publicId) await deleteTestimonialPhoto(uploadedPhoto.publicId);

    if (error instanceof InputError) {
      return res.status(error.status).json({ success: false, message: error.message });
    }
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: 'You’ve already shared a review — thank you so much!' });
    }
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Some details look invalid. Please check the form and try again.' });
    }
    console.error('[testimonials/post] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Something went wrong while sending your review. Please try again.' });
  } finally {
    await removeTempFile(photoFile);
  }
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      await connectDB();
      return await handleGet(req, res);
    }
    if (req.method === 'POST') return await handlePost(req, res);

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (error) {
    console.error('[testimonials] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
}
