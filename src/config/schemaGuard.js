// ============================================================
// Schema guard
// The app must never run against a database built by an older version of
// this project: `CREATE TABLE IF NOT EXISTS` cannot add columns to tables
// that already exist, so an old DB silently keeps its old shape and every
// query explodes. This checks the real schema and reports exactly what's
// missing instead of letting stack traces leak onto the pages.
// ============================================================

const pool = require('./database');

// Tables and columns that only exist in the current schema.
const REQUIRED_TABLES = [
  'users', 'categories', 'breeds', 'listings', 'listing_photos', 'favorites',
  'conversations', 'messages', 'transactions', 'reviews', 'reports',
  'notifications', 'accessories'
];

const REQUIRED_COLUMNS = [
  ['users',      'national_id'],
  ['users',      'shop_name'],
  ['users',      'verification_status'],
  ['users',      'id_photo_front'],
  ['users',      'is_banned'],
  ['categories', 'slug'],
  ['categories', 'sort_order'],
  ['categories', 'image'],
  ['listings',   'vaccinated'],
  ['listings',   'governorate'],
  ['listings',   'medical_notes'],
  ['listing_photos', 'sort_order'],
];

/** { ok, reachable, missingTables, missingColumns } */
async function inspect() {
  const db = process.env.DB_NAME || 'pet_marketplace';
  try {
    const [tbls] = await pool.query(
      'SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [db]);
    const [cols] = await pool.query(
      'SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?', [db]);

    const haveT = new Set(tbls.map(r => r.t));
    const haveC = new Set(cols.map(r => `${r.t}.${r.c}`));

    const missingTables  = REQUIRED_TABLES.filter(t => !haveT.has(t));
    const missingColumns = REQUIRED_COLUMNS
      .filter(([t, c]) => haveT.has(t) && !haveC.has(`${t}.${c}`))
      .map(([t, c]) => `${t}.${c}`);

    return {
      reachable: true,
      ok: missingTables.length === 0 && missingColumns.length === 0,
      empty: haveT.size === 0,
      missingTables,
      missingColumns
    };
  } catch (err) {
    return { reachable: false, ok: false, error: err.code || err.message,
             missingTables: [], missingColumns: [] };
  }
}

/** Cached state so every request doesn't hit information_schema. */
const state = { checked: false, ok: false, reachable: false, missingTables: [], missingColumns: [] };

async function refresh() {
  const r = await inspect();
  Object.assign(state, r, { checked: true });
  return state;
}

function current() { return state; }

function report(s) {
  const R = '\x1b[31m', Y = '\x1b[33m', D = '\x1b[2m', X = '\x1b[0m', B = '\x1b[1m';
  if (!s.reachable) {
    console.log(`  ${Y}⚠️   MySQL is NOT running.${X}`);
    console.log(`${D}      1. Open the XAMPP Control Panel and press Start next to MySQL`);
    console.log(`      2. Then run:  npm run setup${X}\n`);
    return;
  }
  if (s.ok) { console.log(`  \x1b[32m✅  MySQL connected — schema is current.${X}\n`); return; }

  console.log(`\n${R}${B}  ✗  الداتابيز قديمة — مش مطابقة للنسخة الحالية من المشروع.${X}`);
  if (s.empty) {
    console.log(`${D}     الداتابيز فاضية — مفيش جداول.${X}`);
  } else {
    if (s.missingTables.length)
      console.log(`${D}     جداول ناقصة (${s.missingTables.length}): ${s.missingTables.join(', ')}${X}`);
    if (s.missingColumns.length)
      console.log(`${D}     أعمدة ناقصة (${s.missingColumns.length}): ${s.missingColumns.join(', ')}${X}`);
  }
  console.log(`\n${Y}${B}     الحل — شغّل الأمر ده في نافذة تانية:${X}`);
  console.log(`${B}        node setup-db.js --fresh${X}`);
  console.log(`${D}     (هيمسح الداتابيز القديمة ويبنيها من جديد بالبيانات)${X}\n`);
}

module.exports = { inspect, refresh, current, report, REQUIRED_TABLES, REQUIRED_COLUMNS };
