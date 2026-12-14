// ============================================================
// Pet Marketplace — database setup
//   node setup-db.js          create/repair the database, then seed
//   node setup-db.js --fresh  always drop and rebuild from scratch
//
// Safe to re-run. If an OLD schema is found (tables missing the newer
// columns), it rebuilds — `CREATE TABLE IF NOT EXISTS` can't add columns
// to tables that already exist, which silently leaves the DB outdated.
// ============================================================

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const G = '\x1b[32m', R = '\x1b[31m', Y = '\x1b[33m', D = '\x1b[2m', X = '\x1b[0m', B = '\x1b[1m';

const DB = process.env.DB_NAME || 'pet_marketplace';
const FRESH = process.argv.includes('--fresh') || process.argv.includes('-f');

// Columns that only exist in the current schema — used to detect an old DB.
const REQUIRED = [
  ['users',      'national_id'],
  ['users',      'shop_name'],
  ['users',      'verification_status'],
  ['categories', 'sort_order'],
  ['categories', 'slug'],
  ['listings',   'vaccinated'],
  ['listings',   'governorate'],
];
const REQUIRED_TABLES = [
  'users','categories','breeds','listings','listing_photos','favorites',
  'conversations','messages','transactions','reviews','reports',
  'notifications','accessories'
];

(async () => {
  console.log(`\n${B}=== تجهيز داتابيز سوق الحيوانات ===${X}\n`);

  let conn;
  try {
    conn = await mysql.createConnection({
      host:     process.env.DB_HOST || 'localhost',
      port:     process.env.DB_PORT || 3306,
      user:     process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true,
      connectTimeout: 6000
    });
  } catch (e) {
    console.error(`${R}✗ مش قادر أوصل لـ MySQL:${X} ${e.code || e.message}`);
    console.error(`${D}  افتح XAMPP Control Panel ودوس Start جنب MySQL، وبعدين جرّب تاني.${X}\n`);
    process.exit(1);
  }

  // ---------- Inspect what's already there ----------
  const [exists] = await conn.query('SHOW DATABASES LIKE ?', [DB]);
  let rebuild = FRESH;

  if (exists.length && !FRESH) {
    const [cols] = await conn.query(
      `SELECT TABLE_NAME AS t, COLUMN_NAME AS c
         FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?`, [DB]);
    const [tbls] = await conn.query(
      `SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`, [DB]);

    const have = new Set(cols.map(r => `${r.t}.${r.c}`));
    const haveTables = new Set(tbls.map(r => r.t));

    const missingCols   = REQUIRED.filter(([t, c]) => haveTables.has(t) && !have.has(`${t}.${c}`));
    const missingTables = REQUIRED_TABLES.filter(t => !haveTables.has(t));

    if (haveTables.size === 0) {
      console.log(`${D}الداتابيز موجودة بس فاضية — هعمل الجداول.${X}\n`);
    } else if (missingCols.length || missingTables.length) {
      rebuild = true;
      console.log(`${Y}${B}⚠  لقيت داتابيز قديمة من نسخة سابقة من المشروع.${X}`);
      if (missingTables.length) {
        console.log(`${D}   جداول ناقصة: ${missingTables.join(', ')}${X}`);
      }
      if (missingCols.length) {
        console.log(`${D}   أعمدة ناقصة: ${missingCols.map(([t, c]) => `${t}.${c}`).join(', ')}${X}`);
      }
      console.log(`${Y}   همسحها وأعيد بناءها بالنسخة الجديدة.${X}`);
      console.log(`${D}   (أي حسابات أو إعلانات تجريبية قديمة هتتمسح — الـ seed هيعمل غيرها)${X}\n`);
    } else {
      console.log(`${G}✓ الداتابيز موجودة ومطابقة للنسخة الحالية.${X}\n`);
    }
  }

  // ---------- Rebuild if needed ----------
  if (rebuild && exists.length) {
    process.stdout.write('  بمسح الداتابيز القديمة... ');
    await conn.query(`DROP DATABASE \`${DB}\``);
    console.log(`${G}تم${X}`);
  }

  // ---------- Create tables ----------
  console.log(`${B}1. إنشاء الداتابيز والجداول${X}`);
  const schema = fs.readFileSync(path.join(__dirname, 'src/config/schema.sql'), 'utf8');
  await conn.query(schema);

  const [tables] = await conn.query(
    `SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`, [DB]);
  console.log(`   ${G}✓${X} ${tables.length} جدول جاهز`);
  tables.forEach(t => console.log(`${D}     - ${t.t}${X}`));

  // ---------- Verify the schema really is current ----------
  const [cols2] = await conn.query(
    `SELECT TABLE_NAME AS t, COLUMN_NAME AS c
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?`, [DB]);
  const have2 = new Set(cols2.map(r => `${r.t}.${r.c}`));
  const stillMissing = REQUIRED.filter(([t, c]) => !have2.has(`${t}.${c}`));

  if (stillMissing.length) {
    console.error(`\n${R}✗ الجداول لسه ناقصة أعمدة:${X} ${stillMissing.map(([t, c]) => `${t}.${c}`).join(', ')}`);
    console.error(`${D}  جرّب:  node setup-db.js --fresh${X}\n`);
    await conn.end();
    process.exit(1);
  }
  console.log(`   ${G}✓${X} كل الأعمدة المطلوبة موجودة\n`);

  await conn.end();

  // ---------- Seed ----------
  console.log(`${B}2. تعبئة البيانات${X}`);
  require('./src/config/seed');
})().catch(err => {
  console.error(`\n${R}✗ فشل التجهيز:${X} ${err.sqlMessage || err.message}`);
  if (err.code === 'ER_BAD_FIELD_ERROR' || err.code === 'ER_NO_SUCH_TABLE') {
    console.error(`${D}  الداتابيز قديمة. شغّل:  node setup-db.js --fresh${X}`);
  } else {
    console.error(`${D}  اتأكد إن MySQL شغال في XAMPP.${X}`);
  }
  console.error();
  process.exit(1);
});
