/**
 * scripts/restore-db.mjs
 *
 * Restores a backup made by scripts/backup-db.mjs. Checks every file against
 * the manifest checksums first, then for each collection: drops it in the
 * target database, inserts the backed-up documents and recreates its indexes.
 *
 *   # Into a SEPARATE test database (safe, leaves the live data alone):
 *   node scripts/restore-db.mjs --from <backup folder> --to-db nidss_restore_test --yes
 *
 *   # Roll the LIVE database back to the backup (overwrites current data):
 *   node scripts/restore-db.mjs --from <backup folder> --to-db <live db name> --yes --overwrite-live
 *
 * Without --yes it only checks the backup and prints what it would do.
 * Requires MONGODB_URI in your environment or in .env.local.
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : null;
};
const fromDir = arg('--from');
const toDb = arg('--to-db');
const CONFIRMED = process.argv.includes('--yes');
const OVERWRITE_LIVE = process.argv.includes('--overwrite-live');

if (!process.env.MONGODB_URI || !fromDir || !toDb) {
  console.error('Usage: node scripts/restore-db.mjs --from <backup folder> --to-db <database name> [--yes] [--overwrite-live]');
  process.exit(1);
}

const { EJSON } = mongoose.mongo.BSON;
const manifest = JSON.parse(fs.readFileSync(path.join(fromDir, 'manifest.json'), 'utf8'));

// 1. Verify the backup before touching anything.
for (const c of manifest.collections) {
  const text = fs.readFileSync(path.join(fromDir, `${c.name}.data.ejson`), 'utf8');
  const hash = crypto.createHash('sha256').update(text).digest('hex');
  if (hash !== c.dataSha256) throw new Error(`Checksum mismatch for ${c.name}: backup file changed or corrupt`);
}
console.log(`Backup verified: ${manifest.collections.length} collections from ${manifest.database} (${manifest.createdAt})`);

if (toDb === manifest.database && !OVERWRITE_LIVE) {
  console.error(`Refusing: "${toDb}" is the database this backup came from. Add --overwrite-live to roll it back.`);
  process.exit(1);
}
if (!CONFIRMED) {
  console.log(`Dry run. Would restore into "${toDb}":`);
  for (const c of manifest.collections) console.log(`  ${c.name.padEnd(28)} ${c.count} docs`);
  console.log('Add --yes to restore.');
  process.exit(0);
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
const db = mongoose.connection.client.db(toDb);

for (const c of manifest.collections) {
  const docs = EJSON.parse(fs.readFileSync(path.join(fromDir, `${c.name}.data.ejson`), 'utf8'), { relaxed: false });
  const indexes = JSON.parse(fs.readFileSync(path.join(fromDir, `${c.name}.indexes.json`), 'utf8'));

  const exists = (await db.listCollections({ name: c.name }).toArray()).length > 0;
  if (exists) await db.collection(c.name).drop();
  await db.createCollection(c.name, c.options || {});
  if (docs.length) await db.collection(c.name).insertMany(docs, { ordered: true });

  for (const idx of indexes) {
    if (idx.name === '_id_') continue;
    const { key, v, ns, ...options } = idx;
    await db.collection(c.name).createIndex(key, options);
  }

  const count = await db.collection(c.name).countDocuments();
  if (count !== c.count) throw new Error(`${c.name}: restored ${count}, expected ${c.count}`);
  console.log(`${c.name.padEnd(28)} ${String(count).padStart(7)} docs restored`);
}

await mongoose.disconnect();
console.log(`\nRestore into "${toDb}" complete and counts verified.`);
