/**
 * scripts/backup-db.mjs
 *
 * Full backup of the MongoDB database: every collection's documents (as
 * Extended JSON, so ObjectIds, Dates and numbers keep their exact types) and
 * every index definition, plus a manifest with document counts and SHA-256
 * checksums. Read-only: it never writes to the database.
 *
 *   node scripts/backup-db.mjs                 # backs up to C:\Users\<you>\nidsscrochet-backups\<timestamp>
 *   node scripts/backup-db.mjs --out D:\safe   # or to a folder you choose
 *   node scripts/backup-db.mjs --out D:\safe --keep 14
 *                                             # and delete all but the 14 newest backups there
 *
 * Nightly run (Dec 2026): scripts/nightly-backup.ps1, registered in Windows
 * Task Scheduler as "Nidsscrochet nightly DB backup".
 *
 * Requires MONGODB_URI in your environment or in .env.local (never committed).
 * The backup contains customer names, phones, emails and addresses: keep it on
 * your own computer, out of the repository and out of shared folders.
 *
 * Restore with scripts/restore-db.mjs.
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('MONGODB_URI is not set (add it to .env.local).');
  process.exit(1);
}

const outArg = process.argv.indexOf('--out');
const keepArg = process.argv.indexOf('--keep');
const KEEP = keepArg > -1 ? Number.parseInt(process.argv[keepArg + 1], 10) : 0;
if (keepArg > -1 && !(KEEP >= 3)) {
  console.error('--keep needs a number of at least 3.');
  process.exit(1);
}
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = path.resolve(
  outArg > -1 ? process.argv[outArg + 1] : path.join(os.homedir(), 'nidsscrochet-backups'),
  stamp
);

const { EJSON } = mongoose.mongo.BSON;
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
const db = mongoose.connection.db;
fs.mkdirSync(outDir, { recursive: true });

const collections = (await db.listCollections({}, { nameOnly: false }).toArray())
  .filter((c) => c.type !== 'view' && !c.name.startsWith('system.'))
  .sort((a, b) => a.name.localeCompare(b.name));

const manifest = {
  createdAt: new Date().toISOString(),
  database: db.databaseName,
  mongooseVersion: mongoose.version,
  collections: [],
};

for (const info of collections) {
  const coll = db.collection(info.name);
  const docs = await coll.find({}).toArray();
  const indexes = await coll.indexes();

  const dataText = EJSON.stringify(docs, { relaxed: false });
  const indexText = JSON.stringify(indexes, null, 2);
  fs.writeFileSync(path.join(outDir, `${info.name}.data.ejson`), dataText);
  fs.writeFileSync(path.join(outDir, `${info.name}.indexes.json`), indexText);

  // Read back and check the file parses to the same number of documents.
  const reread = EJSON.parse(fs.readFileSync(path.join(outDir, `${info.name}.data.ejson`), 'utf8'), { relaxed: false });
  if (reread.length !== docs.length) throw new Error(`Verification failed for ${info.name}`);

  manifest.collections.push({
    name: info.name,
    options: info.options || {},
    count: docs.length,
    indexes: indexes.length,
    dataSha256: sha256(dataText),
  });
  console.log(`${info.name.padEnd(28)} ${String(docs.length).padStart(7)} docs  ${indexes.length} indexes`);
}

fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
await mongoose.disconnect();

const total = manifest.collections.reduce((sum, c) => sum + c.count, 0);
console.log(`\nBackup complete: ${manifest.collections.length} collections, ${total} documents`);
console.log(`Saved to ${outDir}`);

// Retention: only folders this script made (timestamp name + manifest.json),
// and only after the new backup above finished and verified.
if (KEEP) {
  const root = path.dirname(outDir);
  const STAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/;
  const backups = fs.readdirSync(root)
    .filter((name) => STAMP_RE.test(name) && fs.existsSync(path.join(root, name, 'manifest.json')))
    .sort()
    .reverse();
  for (const old of backups.slice(KEEP)) {
    fs.rmSync(path.join(root, old), { recursive: true, force: true });
    console.log(`Removed old backup ${old}`);
  }
}
