/**
 * scripts/backfill-slugs.mjs
 *
 * One-time migration: gives every existing product a clean URL slug.
 * Existing ObjectId URLs keep working (they 301 to the slug), so this is safe
 * to run on production.
 *
 *   node scripts/backfill-slugs.mjs            # dry run — prints what it would do
 *   node scripts/backfill-slugs.mjs --write    # actually writes
 *
 * Requires MONGODB_URI in your environment (or .env.local).
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// --- tiny .env.local loader so you don't need dotenv installed -------------
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }
}

const WRITE = process.argv.includes('--write');
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('✗ MONGODB_URI is not set. Add it to .env.local or export it.');
  process.exit(1);
}

function slugify(input) {
  return String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/['’`"]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 70)
    .replace(/-+$/g, '');
}

async function main() {
  await mongoose.connect(MONGODB_URI);
  const collection = mongoose.connection.collection('products');

  const products = await collection
    .find({}, { projection: { name: 1, slug: 1 } })
    .toArray();

  console.log(`Found ${products.length} products.\n`);

  const taken = new Set(products.map((p) => p.slug).filter(Boolean));
  const plan = [];

  for (const product of products) {
    if (product.slug) continue;

    const base = slugify(product.name) || 'product';
    let candidate = base;
    let suffix = 2;
    while (taken.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    taken.add(candidate);
    plan.push({ _id: product._id, name: product.name, slug: candidate });
  }

  if (plan.length === 0) {
    console.log('✓ Every product already has a slug. Nothing to do.');
    await mongoose.disconnect();
    return;
  }

  for (const item of plan) {
    console.log(`  ${item.name}\n    /product/${item._id}  ->  /product/${item.slug}`);
  }

  if (!WRITE) {
    console.log(`\nDry run. ${plan.length} product(s) would be updated.`);
    console.log('Re-run with --write to apply.');
    await mongoose.disconnect();
    return;
  }

  const ops = plan.map((item) => ({
    updateOne: { filter: { _id: item._id }, update: { $set: { slug: item.slug } } },
  }));
  const result = await collection.bulkWrite(ops);
  console.log(`\n✓ Updated ${result.modifiedCount} products.`);

  // Ensure the unique index exists
  try {
    await collection.createIndex({ slug: 1 }, { unique: true, sparse: true });
    console.log('✓ Unique index on slug created.');
  } catch (error) {
    console.warn('! Could not create slug index:', error.message);
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error('✗ Migration failed:', error);
  process.exit(1);
});