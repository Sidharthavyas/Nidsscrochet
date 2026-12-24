import { v2 as cloudinary } from 'cloudinary';
import { IncomingForm } from 'formidable';
import fs from 'fs';
import os from 'os';
import { promisify } from 'util';
import mongoose from 'mongoose';
import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { sanitizeHTML, sanitizeText } from '../../lib/security';
import { slugify } from '../../lib/slug';
import { pingIndexNow } from '../../lib/indexnow';
import { ALLOWED_MAKING_DAYS } from '../../lib/shipping';

const unlinkFile = promisify(fs.unlink);
const MAX_IMAGES = 6;
const MAX_PRICE = 10_000_000;

// Vercel rejects request bodies larger than ~4.5 MB before the function ever
// runs, and the client never sees a JSON error when that happens — just an
// opaque 413. Staying under that ceiling here means oversized uploads fail with
// a readable message from our own code instead.
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

const CLOUDINARY_TIMEOUT_MS = 20_000;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
  secure: true,
});

export const config = {
  api: {
    bodyParser: false,
    // Multipart is streamed to disk by formidable; the value below only guards
    // against an absurdly large body being buffered by the platform adapter.
    responseLimit: false,
  },
};

class ProductInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProductInputError';
  }
}

// A misconfigured Cloudinary account used to surface as a bare
// "Internal server error" with nothing in the UI to act on. Fail loudly and
// early instead, naming the variable that is missing.
function assertCloudinaryConfigured() {
  const missing = [
    ['CLOUDINARY_CLOUD_NAME', process.env.CLOUDINARY_CLOUD_NAME],
    ['CLOUDINARY_API_KEY', process.env.CLOUDINARY_API_KEY],
    ['CLOUDINARY_API_SECRET', process.env.CLOUDINARY_API_SECRET],
  ].filter(([, value]) => !String(value || '').trim()).map(([name]) => name);

  if (missing.length > 0) {
    const error = new Error(`Image hosting is not configured. Missing environment variable(s): ${missing.join(', ')}`);
    error.isConfigError = true;
    throw error;
  }
}

const parseFormData = (req) => new Promise((resolve, reject) => {
  const uploadDir = process.env.VERCEL ? '/tmp' : os.tmpdir();

  try {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
  } catch (error) {
    reject(new Error(`Cannot create upload directory ${uploadDir}: ${error?.message || error}`));
    return;
  }

  const rejectedFiles = [];

  const form = new IncomingForm({
    multiples: true,
    keepExtensions: true,
    maxFileSize: MAX_FILE_BYTES,
    maxTotalFileSize: MAX_TOTAL_BYTES,
    maxFiles: MAX_IMAGES,
    uploadDir,
    filter: ({ mimetype }) => {
      const ok = Boolean(mimetype && mimetype.startsWith('image/'));
      // Formidable drops filtered parts silently. Remembering them lets the
      // handler say "that file wasn't an image" instead of the misleading
      // "at least one product image is required".
      if (!ok) rejectedFiles.push(mimetype || 'unknown type');
      return ok;
    },
  });

  form.parse(req, (err, fields, files) => {
    if (err) {
      console.error('[products] Form parse error:', err?.message || err, 'code:', err?.code);
      reject(err);
      return;
    }
    resolve({ fields, files, rejectedFiles });
  });
});

const uploadToCloudinary = async (file) => {
  const filePath = file?.filepath;
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Temporary upload file not found: ${filePath}`);
  }

  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'Nidsscrochet',
    resource_type: 'image',
    // IMPORTANT: this is an *incoming* transformation (applied while storing the
    // asset). `fetch_format: 'auto'` (f_auto) is a delivery-only parameter and
    // Cloudinary rejects the whole upload when it appears here — which is what
    // made every "Add product" fail with a generic 500. Format negotiation is
    // already handled at delivery time by next/image.
    transformation: [
      { width: 1200, height: 1200, crop: 'limit', quality: 'auto:good' },
    ],
    // `allowed_formats` used to reject perfectly valid phone uploads (HEIC/AVIF)
    // with an unreadable error. `resource_type: 'image'` already refuses
    // anything that is not an image, so the extra allow-list only caused harm.
    timeout: CLOUDINARY_TIMEOUT_MS,
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
};

// Uploading five images one after another routinely pushed the request past the
// 30s function limit, so the product was saved but the admin saw a timeout.
// Cloudinary handles these concurrently without trouble.
const uploadAllToCloudinary = async (files) => {
  if (files.length === 0) return [];
  assertCloudinaryConfigured();

  const settled = await Promise.allSettled(files.map((file) => uploadToCloudinary(file)));
  const uploaded = [];
  const failures = [];

  settled.forEach((entry, index) => {
    if (entry.status === 'fulfilled') uploaded.push(entry.value);
    else failures.push({ index, reason: entry.reason });
  });

  if (failures.length > 0) {
    // Clean up whatever did land before bubbling the first real reason up.
    await Promise.all(uploaded.map((item) => deleteFromCloudinary(item.publicId)));
    throw failures[0].reason;
  }

  return uploaded;
};

const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    // The database is the source of truth. A failed media cleanup must not make
    // an otherwise-valid product mutation fail for the admin.
    console.error('Cloudinary delete error:', error?.message || error);
  }
};

const getFieldValue = (field) => {
  if (Array.isArray(field)) return field[0];
  return field ?? '';
};

const hasField = (fields, key) => Object.prototype.hasOwnProperty.call(fields || {}, key);

// The storefront renders these straight into the page, so strip markup here the
// same way the categories route already does.
const cleanText = (value, max) => sanitizeHTML(String(value ?? '')).trim().slice(0, max);
// Name and description are only ever rendered through React / JSON-LD / XML
// escaping, so store them as plain text. HTML-escaped storage showed "&amp;" in
// titles and H1s. Category keeps the escaped form so it still matches the names
// /api/categories stores.
const cleanPlainText = (value, max) => sanitizeText(String(value ?? '')).trim().slice(0, max);

const getImageFiles = (files) => {
  const images = files?.images;
  if (!images) return [];
  return (Array.isArray(images) ? images : [images]).filter((file) => file && file.size > 0);
};

const getTempFilePaths = (files) => {
  const images = files?.images;
  if (!images) return [];
  return (Array.isArray(images) ? images : [images])
    .map((file) => file?.filepath)
    .filter(Boolean);
};

const cleanupTempFiles = async (paths) => {
  for (const filepath of paths) {
    try {
      if (filepath && fs.existsSync(filepath)) await unlinkFile(filepath);
    } catch (error) {
      console.error('Temp file cleanup error:', error?.message || error);
    }
  }
};

function normalizeMoney(value, label, { optional = false } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw && optional) return null;
  if (!raw) throw new ProductInputError(`${label} is required`);

  // Accept the legacy values already present in some catalogue records (for
  // example "₹1,299") while storing one canonical numeric string going forward.
  if (!/^(?:₹\s*)?[\d,]+(?:\.\d{1,2})?$/.test(raw)) {
    throw new ProductInputError(`${label} must be a valid amount with at most 2 decimal places`);
  }

  const normalized = raw.replace(/^₹\s*/, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new ProductInputError(`${label} must be a valid amount with at most 2 decimal places`);
  }

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > MAX_PRICE) {
    throw new ProductInputError(`${label} must be greater than 0 and no more than ₹${MAX_PRICE.toLocaleString('en-IN')}`);
  }

  // Remove unnecessary leading zeroes without losing user-entered decimal precision.
  const [whole, decimals] = normalized.split('.');
  const canonicalWhole = whole.replace(/^0+(?=\d)/, '') || '0';
  return decimals === undefined ? canonicalWhole : `${canonicalWhole}.${decimals}`;
}

function normalizeStock(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d+$/.test(raw)) {
    throw new ProductInputError('Stock must be a whole number between 0 and 99999');
  }
  const stock = Number(raw);
  if (!Number.isInteger(stock) || stock < 0 || stock > 99999) {
    throw new ProductInputError('Stock must be a whole number between 0 and 99999');
  }
  return stock;
}

// Making time: '' clears it (site default 7–14 days); otherwise one of the
// options the admin form offers (lib/shipping.js MAKING_TIME_OPTIONS).
function normalizeMakingDays(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const days = Number(raw);
  if (!ALLOWED_MAKING_DAYS.includes(days)) {
    throw new ProductInputError('Choose a making time from the list');
  }
  return days;
}

function normalizeShipping(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
    throw new ProductInputError('Shipping charges must be zero or a positive amount with at most 2 decimal places');
  }
  const shipping = Number(raw);
  if (!Number.isFinite(shipping) || shipping < 0 || shipping > 1_000_000) {
    throw new ProductInputError('Shipping charges must be between 0 and ₹10,00,000');
  }
  return shipping;
}

function getExistingImageRecords(product) {
  const urls = Array.isArray(product.images) && product.images.length > 0
    ? product.images.map(String)
    : (product.image ? [String(product.image)] : []);
  const ids = [...new Set([
    ...(Array.isArray(product.cloudinaryIds) ? product.cloudinaryIds : []),
    product.cloudinaryId,
  ].filter(Boolean).map(String))];

  // Older updates could leave `images` and `cloudinaryIds` out of alignment after
  // removing an image. Match IDs against the Cloudinary URL first so the next edit
  // repairs that legacy state instead of deleting the wrong asset.
  return urls.map((url, index) => {
    let decodedUrl = url;
    try { decodedUrl = decodeURIComponent(url.split('?')[0]); } catch (_) { /* keep raw URL */ }
    const matchingId = ids.find((publicId) => (
      decodedUrl.includes(`/${publicId}.`) || decodedUrl.endsWith(`/${publicId}`)
    ));
    return {
      url,
      publicId: matchingId || ids[index] || '',
    };
  });
}

function parseImagesToKeep(fieldValue, existingRecords) {
  if (fieldValue === undefined) return existingRecords;

  let requested;
  try {
    requested = JSON.parse(String(getFieldValue(fieldValue) || '[]'));
  } catch {
    throw new ProductInputError('Existing image list is invalid');
  }

  if (!Array.isArray(requested)) {
    throw new ProductInputError('Existing image list is invalid');
  }

  const recordByUrl = new Map(existingRecords.map((record) => [record.url, record]));
  const seen = new Set();
  const kept = [];

  for (const value of requested) {
    const url = String(value || '');
    const record = recordByUrl.get(url);
    if (!record) throw new ProductInputError('One or more existing images are invalid');
    if (seen.has(url)) continue;
    seen.add(url);
    kept.push(record);
  }

  return kept;
}

// Revalidation is a nice-to-have that runs *after* the product is already
// written. It used to run serially and un-capped, which could burn the rest of
// the function budget and turn a successful save into a client-visible timeout.
async function revalidateStorefront(res, { product, categories = [] } = {}) {
  if (typeof res.revalidate !== 'function') return;

  const paths = new Set(['/', '/collections']);
  if (product?._id) {
    paths.add(`/product/${product.slug || product._id.toString()}`);
  }
  categories.filter(Boolean).forEach((category) => {
    const categorySlug = slugify(category);
    if (categorySlug) paths.add(`/collections/${categorySlug}`);
  });

  const revalidateAll = Promise.all([
    ...[...paths].map((path) => Promise.resolve()
      .then(() => res.revalidate(path))
      .catch((error) => {
        console.warn(`[products] Revalidation failed for ${path}:`, error?.message || error);
      })),
    // Tell Bing / IndexNow the same pages changed (never throws, 3 s cap).
    pingIndexNow([...paths]),
  ]);

  // Never let cache warming hold the admin's response hostage.
  await Promise.race([
    revalidateAll,
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
}

// Turns the various error shapes (our own, Mongoose, formidable, Cloudinary,
// network) into a response the admin UI can actually display.
function sendKnownError(res, error) {
  if (error instanceof ProductInputError) {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (error?.isConfigError) {
    return res.status(500).json({ success: false, message: error.message });
  }

  // formidable
  if (Number.isInteger(error?.httpCode) && error.httpCode >= 400 && error.httpCode < 500) {
    let message = error.message || 'Invalid upload request';
    if (error.code === 1009) message = `Total image size is too large. Keep all images under ${Math.floor(MAX_TOTAL_BYTES / (1024 * 1024))} MB combined.`;
    if (error.code === 1016) message = `One image is too large. Each image must be under ${Math.floor(MAX_FILE_BYTES / (1024 * 1024))} MB.`;
    if (error.code === 1015) message = `Maximum ${MAX_IMAGES} images allowed`;
    return res.status(error.httpCode).json({ success: false, message });
  }

  if (error?.name === 'ValidationError') {
    const errors = Object.values(error.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: errors[0] || 'Validation failed',
      errors,
    });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ success: false, message: 'A product with this URL already exists' });
  }

  // Cloudinary SDK errors carry http_code + a human-readable message. Passing
  // it through is the difference between "Internal server error" and
  // "Invalid image file".
  const cloudinaryCode = error?.http_code ?? error?.error?.http_code;
  const cloudinaryMessage = error?.message || error?.error?.message;
  if (Number.isInteger(cloudinaryCode)) {
    const status = cloudinaryCode >= 400 && cloudinaryCode < 500 ? cloudinaryCode : 502;
    return res.status(status).json({
      success: false,
      message: `Image upload failed: ${cloudinaryMessage || 'Cloudinary rejected the image'}`,
    });
  }

  if (error?.name === 'TimeoutError' || /timeout/i.test(String(cloudinaryMessage || ''))) {
    return res.status(504).json({
      success: false,
      message: 'Image upload timed out. Try again with fewer or smaller images.',
    });
  }

  if (['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN'].includes(error?.code)) {
    return res.status(502).json({
      success: false,
      message: 'Could not reach the image host. Check the server network connection and try again.',
    });
  }

  return null;
}

export default async function handler(req, res) {
  const { method, query } = req;

  const allowedOrigins = [
    process.env.NEXT_PUBLIC_SITE_URL || 'https://www.nidsscrochet.in',
    'http://localhost:3000',
  ];
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');

  if (method === 'OPTIONS') return res.status(204).end();

  try {
    await connectDB();

    if (method === 'GET') {
      const { category, id, featured, search, sort, limit, page, includeInactive } = query;

      // The admin dashboard needs to see deactivated products too — otherwise a
      // product that is switched off disappears from the panel and can never be
      // switched back on. Anyone without a valid admin session still only ever
      // sees active products.
      const wantsInactive = String(includeInactive || '') === 'true';
      const isAdmin = wantsInactive ? verifyAdmin(req).valid : false;
      const activeFilter = isAdmin ? {} : { active: true };
      // Storage ids are only needed by the admin dashboard (to delete images).
      const publicProjection = isAdmin ? null : '-cloudinaryIds -cloudinaryId -__v';

      if (id) {
        if (!mongoose.Types.ObjectId.isValid(String(id))) {
          return res.status(400).json({ success: false, message: 'Invalid product ID' });
        }

        const product = await Product.findOne({ _id: id, ...activeFilter }, publicProjection);
        if (!product) {
          return res.status(404).json({ success: false, message: 'Product not found' });
        }

        return res.status(200).json({ success: true, data: product });
      }

      const queryFilter = { ...activeFilter };
      if (category && String(category).toLowerCase() !== 'all') queryFilter.category = category;
      if (featured === 'true') queryFilter.featured = true;
      if (search) queryFilter.$text = { $search: String(search).slice(0, 100) };

      let queryBuilder = Product.find(queryFilter, publicProjection);
      if (sort === 'price-asc') {
        queryBuilder = queryBuilder.sort({ price: 1 }).collation({ locale: 'en', numericOrdering: true });
      } else if (sort === 'price-desc') {
        queryBuilder = queryBuilder.sort({ price: -1 }).collation({ locale: 'en', numericOrdering: true });
      } else if (sort === 'name') {
        queryBuilder = queryBuilder.sort({ name: 1 });
      } else {
        queryBuilder = queryBuilder.sort({ createdAt: -1 });
      }

      const parsedPage = Number.parseInt(page, 10);
      const parsedLimit = Number.parseInt(limit, 10);
      const maxLimit = isAdmin ? 500 : 100;
      const pageNum = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const limitNum = Number.isInteger(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, maxLimit)
        : maxLimit;
      const skip = (pageNum - 1) * limitNum;

      const [products, total] = await Promise.all([
        queryBuilder.skip(skip).limit(limitNum),
        Product.countDocuments(queryFilter),
      ]);

      return res.status(200).json({
        success: true,
        count: products.length,
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        data: products,
      });
    }

    const auth = verifyAdmin(req);
    if (!auth.valid) {
      return res.status(401).json({ success: false, message: auth.error || 'Admin access required' });
    }

    if (method === 'POST') {
      let tempFilePaths = [];
      let uploadedIds = [];
      let product = null;

      try {
        const { fields, files, rejectedFiles } = await parseFormData(req);
        tempFilePaths = getTempFilePaths(files);
        const imageFiles = getImageFiles(files);

        if (imageFiles.length === 0) {
          if (rejectedFiles.length > 0) {
            throw new ProductInputError(`Only image files can be uploaded (received: ${rejectedFiles.join(', ')})`);
          }
          throw new ProductInputError('At least one product image is required');
        }
        if (imageFiles.length > MAX_IMAGES) throw new ProductInputError(`Maximum ${MAX_IMAGES} images allowed`);

        const name = cleanPlainText(getFieldValue(fields.name), 100);
        const description = cleanPlainText(getFieldValue(fields.description), 500);
        const category = cleanText(getFieldValue(fields.category), 50);
        if (!category) throw new ProductInputError('Category is required');
        if (!name) throw new ProductInputError('Product name is required');
        if (!description) throw new ProductInputError('Description is required');

        const price = normalizeMoney(getFieldValue(fields.price), 'Price');
        const salePrice = normalizeMoney(getFieldValue(fields.salePrice), 'Sale price', { optional: true });
        if (salePrice && Number(salePrice) >= Number(price)) {
          throw new ProductInputError('Sale price must be lower than regular price');
        }

        // Validate everything *before* spending time and Cloudinary quota on
        // uploads, so a typo in the price no longer leaves orphaned assets.
        const stock = normalizeStock(getFieldValue(fields.stock) || '0');
        const shippingCharges = normalizeShipping(getFieldValue(fields.shipping_charges));

        const uploadedImages = await uploadAllToCloudinary(imageFiles);
        uploadedIds = uploadedImages.map((item) => item.publicId);

        product = await Product.create({
          category,
          name,
          description,
          price,
          salePrice,
          image: uploadedImages[0].url,
          images: uploadedImages.map((item) => item.url),
          cloudinaryId: uploadedImages[0].publicId,
          cloudinaryIds: uploadedImages.map((item) => item.publicId),
          featured: getFieldValue(fields.featured) === 'true',
          stock,
          shipping_charges: shippingCharges,
          cod_available: getFieldValue(fields.cod_available) === 'true',
          madeToOrderDays: normalizeMakingDays(getFieldValue(fields.madeToOrderDays)),
          dimensions: cleanPlainText(getFieldValue(fields.dimensions), 120),
          material: cleanPlainText(getFieldValue(fields.material), 160),
          careInstructions: cleanPlainText(getFieldValue(fields.careInstructions), 300),
          active: true,
        });

        await revalidateStorefront(res, { product, categories: [product.category] });
        return res.status(201).json({
          success: true,
          message: 'Product created successfully',
          data: product,
        });
      } catch (error) {
        if (!product) {
          await Promise.all(uploadedIds.map((publicId) => deleteFromCloudinary(publicId)));
        }
        console.error('[products] POST failed:', error?.message || error);
        const response = sendKnownError(res, error);
        if (response) return response;
        throw error;
      } finally {
        await cleanupTempFiles(tempFilePaths);
      }
    }

    if (method === 'PUT') {
      let tempFilePaths = [];
      let newlyUploadedIds = [];
      let saved = false;

      try {
        const { fields, files, rejectedFiles } = await parseFormData(req);
        tempFilePaths = getTempFilePaths(files);
        const productId = String(getFieldValue(fields.id) || '');

        if (!mongoose.Types.ObjectId.isValid(productId)) {
          throw new ProductInputError('Valid product ID is required');
        }

        const product = await Product.findById(productId);
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        const previousCategory = product.category;
        const previousPublicIds = new Set([
          ...(Array.isArray(product.cloudinaryIds) ? product.cloudinaryIds : []),
          product.cloudinaryId,
        ].filter(Boolean).map(String));
        const updates = {};

        if (hasField(fields, 'category')) {
          const category = cleanText(getFieldValue(fields.category), 50);
          if (!category) throw new ProductInputError('Category is required');
          updates.category = category;
        }
        if (hasField(fields, 'name')) {
          const name = cleanPlainText(getFieldValue(fields.name), 100);
          if (!name) throw new ProductInputError('Product name is required');
          updates.name = name;
        }
        if (hasField(fields, 'description')) {
          const description = cleanPlainText(getFieldValue(fields.description), 500);
          if (!description) throw new ProductInputError('Description is required');
          updates.description = description;
        }
        if (hasField(fields, 'featured')) updates.featured = getFieldValue(fields.featured) === 'true';
        if (hasField(fields, 'stock')) updates.stock = normalizeStock(getFieldValue(fields.stock));
        if (hasField(fields, 'shipping_charges')) updates.shipping_charges = normalizeShipping(getFieldValue(fields.shipping_charges));
        if (hasField(fields, 'cod_available')) updates.cod_available = getFieldValue(fields.cod_available) === 'true';
        if (hasField(fields, 'madeToOrderDays')) updates.madeToOrderDays = normalizeMakingDays(getFieldValue(fields.madeToOrderDays));
        if (hasField(fields, 'dimensions')) updates.dimensions = cleanPlainText(getFieldValue(fields.dimensions), 120);
        if (hasField(fields, 'material')) updates.material = cleanPlainText(getFieldValue(fields.material), 160);
        if (hasField(fields, 'careInstructions')) updates.careInstructions = cleanPlainText(getFieldValue(fields.careInstructions), 300);
        if (hasField(fields, 'active')) updates.active = getFieldValue(fields.active) === 'true';

        // Canonicalize legacy money values on every edit. This is what allows an
        // unrelated edit to succeed even when the old record stored "₹299".
        const finalPrice = normalizeMoney(
          hasField(fields, 'price') ? getFieldValue(fields.price) : product.price,
          'Price'
        );
        const finalSalePrice = normalizeMoney(
          hasField(fields, 'salePrice') ? getFieldValue(fields.salePrice) : product.salePrice,
          'Sale price',
          { optional: true }
        );
        if (finalSalePrice && Number(finalSalePrice) >= Number(finalPrice)) {
          throw new ProductInputError('Sale price must be lower than regular price');
        }
        updates.price = finalPrice;
        updates.salePrice = finalSalePrice;

        const imageFiles = getImageFiles(files);
        if (imageFiles.length === 0 && rejectedFiles.length > 0) {
          throw new ProductInputError(`Only image files can be uploaded (received: ${rejectedFiles.join(', ')})`);
        }

        const existingRecords = getExistingImageRecords(product);
        const hasExistingImages = hasField(fields, 'existingImages');
        const keptExisting = parseImagesToKeep(
          hasExistingImages ? fields.existingImages : undefined,
          existingRecords
        );

        if (hasExistingImages || imageFiles.length > 0) {
          if (keptExisting.length + imageFiles.length === 0) {
            throw new ProductInputError('At least one product image is required');
          }
          if (keptExisting.length + imageFiles.length > MAX_IMAGES) {
            throw new ProductInputError(`Maximum ${MAX_IMAGES} images allowed`);
          }

          const uploadedRecords = await uploadAllToCloudinary(imageFiles);
          newlyUploadedIds = uploadedRecords.map((record) => record.publicId);

          const allRecords = [...keptExisting, ...uploadedRecords];
          updates.images = allRecords.map((record) => record.url);
          updates.image = updates.images[0];
          updates.cloudinaryIds = allRecords.map((record) => record.publicId || '');
          updates.cloudinaryId = updates.cloudinaryIds[0] || '';
        }

        product.set(updates);
        const updatedProduct = await product.save();
        saved = true;

        if (hasExistingImages) {
          const keptIds = new Set(
            getExistingImageRecords(updatedProduct)
              .map((record) => record.publicId)
              .filter(Boolean)
          );
          // Use the pre-edit snapshot so stale IDs left by the previous
          // implementation are cleaned up too.
          const orphans = [...previousPublicIds].filter(
            (publicId) => !keptIds.has(publicId) && !newlyUploadedIds.includes(publicId)
          );
          await Promise.all(orphans.map((publicId) => deleteFromCloudinary(publicId)));
        }

        await revalidateStorefront(res, {
          product: updatedProduct,
          categories: [previousCategory, updatedProduct.category],
        });

        return res.status(200).json({
          success: true,
          message: 'Product updated successfully',
          data: updatedProduct,
        });
      } catch (error) {
        if (!saved) {
          await Promise.all(newlyUploadedIds.map((publicId) => deleteFromCloudinary(publicId)));
        }
        console.error('[products] PUT failed:', error?.message || error);
        const response = sendKnownError(res, error);
        if (response) return response;
        throw error;
      } finally {
        await cleanupTempFiles(tempFilePaths);
      }
    }

    if (method === 'DELETE') {
      const { id, permanent } = query;
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) {
        return res.status(400).json({ success: false, message: 'Valid product ID is required' });
      }

      const product = await Product.findById(id);
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

      const category = product.category;
      const publicIds = new Set([
        ...(Array.isArray(product.cloudinaryIds) ? product.cloudinaryIds : []),
        product.cloudinaryId,
      ].filter(Boolean));

      if (permanent === 'true') {
        await Product.findByIdAndDelete(id);
        await Promise.all([...publicIds].map((publicId) => deleteFromCloudinary(publicId)));
        await revalidateStorefront(res, { product, categories: [category] });
        return res.status(200).json({ success: true, message: 'Product permanently deleted', data: product });
      }

      // Update only `active` here. A full document save would revalidate old
      // legacy price strings (for example "₹299") and could make deactivation
      // fail before that product has ever been opened in the new editor.
      const deactivatedProduct = await Product.findByIdAndUpdate(
        id,
        { $set: { active: false } },
        { returnDocument: 'after', runValidators: true }
      );
      await revalidateStorefront(res, { product: deactivatedProduct, categories: [category] });
      return res.status(200).json({ success: true, message: 'Product deactivated', data: deactivatedProduct });
    }

    res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
    return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
  } catch (error) {
    console.error('Products API error:', error?.stack || error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}
