// lib/testimonialServer.js
// Server-only helpers for general customer reviews. Never import from a page
// component — this pulls in Node crypto, fs and the Cloudinary SDK.

import crypto from 'crypto';
import fs from 'fs';
import { v2 as cloudinary } from 'cloudinary';
import Order from '../models/Order';
import { validateImageUpload, validateMagicBytes } from './security';

const CLOUDINARY_TIMEOUT_MS = 20_000;
const TESTIMONIAL_FOLDER = 'Nidsscrochet/testimonials';

// Same account the product uploads use (pages/api/products.js). Configuring the
// SDK again with identical values is harmless; products.js is left untouched.
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
  secure: true,
});

// Orders that count as a real purchase. Mirrors the gate the product-review API
// already uses, without being tied to a single product.
export const COMPLETED_ORDER_FILTER = {
  $or: [
    {
      paymentMethod: 'online',
      paymentVerified: true,
      status: { $in: ['paid', 'processing', 'shipped', 'delivered'] },
    },
    { paymentMethod: 'cod', status: 'delivered' },
  ],
};

const HASH_SALT = process.env.JWT_SECRET || 'nidsscrochet-testimonials';

export function hashValue(value) {
  return crypto.createHmac('sha256', HASH_SALT).update(String(value || '')).digest('hex');
}

// Fingerprint used to spot the same review being pasted again. Case, spacing
// and punctuation are ignored so trivial edits do not slip past.
export function contentFingerprint(text) {
  const normalized = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return hashValue(`content:${normalized}`);
}

// Links are the most common spam payload in open review forms. Mentioning the
// store itself ("nidsscrochet.in") is fine.
export function containsLink(text) {
  const withoutOwnDomain = String(text || '').replace(/(https?:\/\/)?(www\.)?nidsscrochet\.in\S*/gi, '');
  if (/https?:\/\/|www\./i.test(withoutOwnDomain)) return true;
  // Bare domains: lowercase only, and only TLDs that are not everyday words, so
  // a missing space after a full stop ("arrived safely.In love") isn't flagged.
  return /\b[a-z0-9-]{2,}\.(com|net|org|io|xyz|ru|biz|co)\b/.test(withoutOwnDomain);
}

/**
 * Returns the matching completed order (lean, minimal fields) or null.
 * A guest proves the purchase with order number + the email used at checkout,
 * the same pair the existing guest order-tracking flow uses.
 */
export async function findCompletedOrderByNumber(orderId, email) {
  if (!orderId || !email) return null;
  return Order.findOne({
    orderId,
    'customer.email': email,
    ...COMPLETED_ORDER_FILTER,
  })
    .select('_id orderId')
    .lean();
}

export async function hasCompletedOrderForUser(clerkUserId) {
  if (!clerkUserId) return false;
  const exists = await Order.exists({ 'customer.clerkUserId': clerkUserId, ...COMPLETED_ORDER_FILTER });
  return Boolean(exists);
}

function cloudinaryConfigured() {
  return ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
    .every((name) => String(process.env[name] || '').trim());
}

/**
 * Validates a formidable file (MIME, size and real file signature) before it is
 * sent anywhere. Returns { valid, error }.
 */
export async function validateTestimonialPhoto(file) {
  const basic = validateImageUpload(file);
  if (!basic.valid) return basic;

  let handle;
  try {
    handle = await fs.promises.open(file.filepath, 'r');
    const buffer = Buffer.alloc(12);
    await handle.read(buffer, 0, 12, 0);
    const magic = validateMagicBytes(buffer);
    if (!magic.valid) return { valid: false, error: 'That file is not a supported image. Use a JPG, PNG or WebP photo.' };
    return { valid: true };
  } catch {
    return { valid: false, error: 'The photo could not be read. Try a different image.' };
  } finally {
    await handle?.close().catch(() => {});
  }
}

export async function uploadTestimonialPhoto(file) {
  if (!cloudinaryConfigured()) {
    const error = new Error('Photo uploads are not configured');
    error.isConfigError = true;
    throw error;
  }
  const result = await cloudinary.uploader.upload(file.filepath, {
    folder: TESTIMONIAL_FOLDER,
    resource_type: 'image',
    // Incoming transformation only (see the note in pages/api/products.js).
    transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto:good' }],
    timeout: CLOUDINARY_TIMEOUT_MS,
  });
  return { url: result.secure_url, publicId: result.public_id };
}

export async function deleteTestimonialPhoto(publicId) {
  if (!publicId) return;
  // Only ever delete assets inside the testimonials folder.
  if (!String(publicId).startsWith(`${TESTIMONIAL_FOLDER}/`)) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error('[testimonials] Cloudinary delete error:', error?.message || error);
  }
}

export async function removeTempFile(file) {
  const filepath = file?.filepath;
  if (!filepath) return;
  try {
    await fs.promises.unlink(filepath);
  } catch {
    /* already gone */
  }
}

// Homepage + /reviews are statically generated. Refresh both after moderation so
// changes appear without waiting for the ISR window. Best effort, like banner.js.
export async function revalidateTestimonialPages(res) {
  if (typeof res.revalidate !== 'function') return;
  await Promise.allSettled(['/', '/reviews'].map((path) => res.revalidate(path)));
}
