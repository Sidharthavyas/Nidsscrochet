import { v2 as cloudinary } from 'cloudinary';
import { IncomingForm } from 'formidable';
import fs from 'fs';
import os from 'os';
import { promisify } from 'util';
import mongoose from 'mongoose';
import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Product from '../../models/Product';
import { slugify } from '../../lib/slug';

const unlinkFile = promisify(fs.unlink);
const MAX_IMAGES = 5;
const MAX_PRICE = 10_000_000;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
  secure: true,
});

export const config = {
  api: {
    bodyParser: false,
  },
};

class ProductInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProductInputError';
  }
}

const parseFormData = (req) => new Promise((resolve, reject) => {
  const uploadDir = process.env.VERCEL ? '/tmp' : os.tmpdir();

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const form = new IncomingForm({
    multiples: true,
    keepExtensions: true,
    maxFileSize: 10 * 1024 * 1024,
    maxFiles: MAX_IMAGES,
    uploadDir,
    filter: ({ mimetype }) => Boolean(mimetype && mimetype.startsWith('image/')),
  });

  form.parse(req, (err, fields, files) => {
    if (err) {
      console.error('Form parse error:', err);
      reject(err);
      return;
    }
    resolve({ fields, files });
  });
});

const uploadToCloudinary = async (filePath) => {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Temporary upload file not found: ${filePath}`);
  }

  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'Nidsscrochet',
    transformation: [
      { width: 1200, height: 1200, crop: 'limit', quality: 'auto:good' },
      { fetch_format: 'auto' },
    ],
    allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'gif'],
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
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

const getImageFiles = (files) => {
  const images = files?.images;
  if (!images) return [];
  return Array.isArray(images) ? images : [images];
};

const getTempFilePaths = (files) => getImageFiles(files)
  .map((file) => file?.filepath)
  .filter(Boolean);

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

  for (const path of paths) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await res.revalidate(path);
    } catch (error) {
      console.warn(`[products] Revalidation failed for ${path}:`, error?.message || error);
    }
  }
}

function sendKnownError(res, error) {
  if (error instanceof ProductInputError) {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (Number.isInteger(error?.httpCode) && error.httpCode >= 400 && error.httpCode < 500) {
    return res.status(error.httpCode).json({
      success: false,
      message: error.message || 'Invalid upload request',
    });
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
      const { category, id, featured, search, sort, limit, page } = query;

      if (id) {
        if (!mongoose.Types.ObjectId.isValid(String(id))) {
          return res.status(400).json({ success: false, message: 'Invalid product ID' });
        }

        const product = await Product.findOne({ _id: id, active: true });
        if (!product) {
          return res.status(404).json({ success: false, message: 'Product not found' });
        }

        return res.status(200).json({ success: true, data: product });
      }

      const queryFilter = { active: true };
      if (category && String(category).toLowerCase() !== 'all') queryFilter.category = category;
      if (featured === 'true') queryFilter.featured = true;
      if (search) queryFilter.$text = { $search: String(search).slice(0, 100) };

      let queryBuilder = Product.find(queryFilter);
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
      const pageNum = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const limitNum = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 100;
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
      const uploadedIds = [];
      let product = null;

      try {
        const { fields, files } = await parseFormData(req);
        tempFilePaths = getTempFilePaths(files);
        const imageFiles = getImageFiles(files);

        if (imageFiles.length === 0) throw new ProductInputError('At least one product image is required');
        if (imageFiles.length > MAX_IMAGES) throw new ProductInputError(`Maximum ${MAX_IMAGES} images allowed`);

        const price = normalizeMoney(getFieldValue(fields.price), 'Price');
        const salePrice = normalizeMoney(getFieldValue(fields.salePrice), 'Sale price', { optional: true });
        if (salePrice && Number(salePrice) >= Number(price)) {
          throw new ProductInputError('Sale price must be lower than regular price');
        }

        const uploadedImages = [];
        for (const file of imageFiles) {
          // eslint-disable-next-line no-await-in-loop
          const uploaded = await uploadToCloudinary(file.filepath);
          uploadedImages.push(uploaded);
          uploadedIds.push(uploaded.publicId);
        }

        product = await Product.create({
          category: getFieldValue(fields.category),
          name: getFieldValue(fields.name),
          description: getFieldValue(fields.description),
          price,
          salePrice,
          image: uploadedImages[0].url,
          images: uploadedImages.map((item) => item.url),
          cloudinaryId: uploadedImages[0].publicId,
          cloudinaryIds: uploadedImages.map((item) => item.publicId),
          featured: getFieldValue(fields.featured) === 'true',
          stock: normalizeStock(getFieldValue(fields.stock) || '0'),
          shipping_charges: normalizeShipping(getFieldValue(fields.shipping_charges)),
          cod_available: getFieldValue(fields.cod_available) === 'true',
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
          for (const publicId of uploadedIds) {
            // eslint-disable-next-line no-await-in-loop
            await deleteFromCloudinary(publicId);
          }
        }
        const response = sendKnownError(res, error);
        if (response) return response;
        throw error;
      } finally {
        await cleanupTempFiles(tempFilePaths);
      }
    }

    if (method === 'PUT') {
      let tempFilePaths = [];
      const newlyUploadedIds = [];
      let saved = false;

      try {
        const { fields, files } = await parseFormData(req);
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

        if (hasField(fields, 'category')) updates.category = getFieldValue(fields.category);
        if (hasField(fields, 'name')) updates.name = getFieldValue(fields.name);
        if (hasField(fields, 'description')) updates.description = getFieldValue(fields.description);
        if (hasField(fields, 'featured')) updates.featured = getFieldValue(fields.featured) === 'true';
        if (hasField(fields, 'stock')) updates.stock = normalizeStock(getFieldValue(fields.stock));
        if (hasField(fields, 'shipping_charges')) updates.shipping_charges = normalizeShipping(getFieldValue(fields.shipping_charges));
        if (hasField(fields, 'cod_available')) updates.cod_available = getFieldValue(fields.cod_available) === 'true';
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

          const uploadedRecords = [];
          for (const file of imageFiles) {
            // eslint-disable-next-line no-await-in-loop
            const uploaded = await uploadToCloudinary(file.filepath);
            uploadedRecords.push(uploaded);
            newlyUploadedIds.push(uploaded.publicId);
          }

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
          for (const publicId of previousPublicIds) {
            if (!keptIds.has(publicId) && !newlyUploadedIds.includes(publicId)) {
              // eslint-disable-next-line no-await-in-loop
              await deleteFromCloudinary(publicId);
            }
          }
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
          for (const publicId of newlyUploadedIds) {
            // eslint-disable-next-line no-await-in-loop
            await deleteFromCloudinary(publicId);
          }
        }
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
        for (const publicId of publicIds) {
          // eslint-disable-next-line no-await-in-loop
          await deleteFromCloudinary(publicId);
        }
        await revalidateStorefront(res, { product, categories: [category] });
        return res.status(200).json({ success: true, message: 'Product permanently deleted', data: product });
      }

      // Update only `active` here. A full document save would revalidate old
      // legacy price strings (for example "₹299") and could make deactivation
      // fail before that product has ever been opened in the new editor.
      const deactivatedProduct = await Product.findByIdAndUpdate(
        id,
        { $set: { active: false } },
        { new: true, runValidators: true }
      );
      await revalidateStorefront(res, { product: deactivatedProduct, categories: [category] });
      return res.status(200).json({ success: true, message: 'Product deactivated', data: deactivatedProduct });
    }

    res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
    return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
  } catch (error) {
    console.error('Products API error:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}
