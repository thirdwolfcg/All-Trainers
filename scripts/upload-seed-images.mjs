// Uploads the seed artwork in supabase/seed-images to Supabase Storage.
//
//   node scripts/upload-seed-images.mjs            upload everything
//   node scripts/upload-seed-images.mjs --dry-run  list what would be uploaded
//
// Run after migrations 0001 to 0022 and supabase/seed.sql. Changes the live project, so
// get Dave's or Lo's go-ahead first (see AGENTS.md).
//
// Folder layout mirrors storage: supabase/seed-images/<bucket>/<account>/<file>, where
// <account> is the test account's email name (maya -> maya@alltrainers.test). The script
// signs in as each test account with the publishable key from .env and uploads into that
// account's own folder (<user id>/<file>), which the storage rules already allow. No secret
// keys needed. Safe to run again: it replaces files that are already there.
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = path.join(ROOT, 'supabase/seed-images');
const PASSWORD = 'AllTrainers-test-2026';
const DRY = process.argv.includes('--dry-run');

const env = Object.fromEntries(
  fs
    .readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]),
);
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY || env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !key) throw new Error('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY are needed (from .env).');

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

// account -> [{ bucket, file, full }]
const byAccount = {};
for (const bucket of fs.readdirSync(DIR)) {
  for (const account of fs.readdirSync(path.join(DIR, bucket))) {
    for (const file of fs.readdirSync(path.join(DIR, bucket, account))) {
      (byAccount[account] ??= []).push({ bucket, file, full: path.join(DIR, bucket, account, file) });
    }
  }
}

let ok = 0,
  failed = 0;
for (const [account, files] of Object.entries(byAccount)) {
  const email = `${account}@alltrainers.test`;
  if (DRY) {
    files.forEach((f) => console.log(`${email}  ${f.bucket}/<id>/${f.file}`));
    continue;
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: PASSWORD });
  if (error || !data.user) {
    console.error(`✗ ${email}: couldn't sign in (${error?.message}). Has supabase/seed.sql been run?`);
    failed += files.length;
    continue;
  }
  for (const f of files) {
    const dest = `${data.user.id}/${f.file}`;
    const type = TYPES[path.extname(f.file).toLowerCase()] ?? 'application/octet-stream';
    // No update rule on storage, so replace by removing first (allowed in your own folder).
    await supabase.storage.from(f.bucket).remove([dest]);
    const up = await supabase.storage.from(f.bucket).upload(dest, fs.readFileSync(f.full), { contentType: type, upsert: false });
    if (up.error) {
      console.error(`✗ ${f.bucket}/${dest}: ${up.error.message}`);
      failed++;
    } else ok++;
  }
  await supabase.auth.signOut();
  console.log(`✓ ${account}: ${files.length} file${files.length === 1 ? '' : 's'}`);
}
if (!DRY) console.log(`\nUploaded ${ok}, failed ${failed}.${failed ? ' The covers bucket needs migration 0022.' : ''}`);
process.exit(failed ? 1 : 0);
