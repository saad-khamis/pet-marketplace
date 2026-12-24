// ============================================================
// Pet Marketplace — doctor
// Run:  node check.js
// Checks everything the site needs and says exactly what's wrong.
// ============================================================

const fs = require('fs');
const path = require('path');
const net = require('net');
require('dotenv').config();

const G = '\x1b[32m', R = '\x1b[31m', Y = '\x1b[33m', D = '\x1b[2m', X = '\x1b[0m', B = '\x1b[1m';
const ok   = m => console.log(`  ${G}✓${X} ${m}`);
const bad  = m => console.log(`  ${R}✗${X} ${m}`);
const warn = m => console.log(`  ${Y}!${X} ${m}`);
const hint = m => console.log(`    ${D}${m}${X}`);

let problems = 0;
const fail = (m, h) => { bad(m); if (h) hint(h); problems++; };

(async () => {
  console.log(`\n${B}=== فحص مشروع سوق الحيوانات ===${X}\n`);

  // ---------- 1. Node ----------
  console.log(`${B}1. Node.js${X}`);
  const major = parseInt(process.versions.node.split('.')[0], 10);
  if (major >= 18) ok(`Node ${process.versions.node}`);
  else fail(`Node ${process.versions.node} قديمة`, 'نزّل Node 18 أو أحدث من nodejs.org');

  // ---------- 2. Files ----------
  console.log(`\n${B}2. ملفات المشروع${X}`);
  const needed = [
    'package.json', '.env', 'src/app.js', 'src/routes/index.js',
    'src/config/database.js', 'src/config/schema.sql', 'src/config/seed.js',
    'src/utils/asyncHandler.js', 'views/index.ejs', 'views/db-error.ejs',
    'public/css/style.css'
  ];
  let missing = 0;
  needed.forEach(f => { if (!fs.existsSync(path.join(__dirname, f))) { fail(`ناقص: ${f}`); missing++; } });
  if (!missing) ok(`كل الملفات الأساسية موجودة (${needed.length})`);

  if (!fs.existsSync(path.join(__dirname, 'node_modules'))) {
    fail('node_modules مش موجود', 'شغّل:  npm install');
  } else {
    const deps = ['express', 'ejs', 'mysql2', 'bcryptjs', 'multer', 'express-session', 'connect-flash', 'dotenv'];
    const miss = deps.filter(d => { try { require.resolve(d); return false; } catch { return true; } });
    if (miss.length) fail(`مكتبات ناقصة: ${miss.join(', ')}`, 'شغّل:  npm install');
    else ok(`كل المكتبات متثبتة (${deps.length})`);
  }

  // ---------- 3. Upload folders ----------
  console.log(`\n${B}3. فولدرات الرفع${X}`);
  ['public/uploads/animals', 'private/uploads/ids', 'public/uploads/accessories'].forEach(d => {
    const full = path.join(__dirname, d);
    if (!fs.existsSync(full)) { fs.mkdirSync(full, { recursive: true }); warn(`اتعمل: ${d}`); }
  });
  ok('فولدرات الرفع جاهزة');

  // ---------- 4. Port 3306 ----------
  console.log(`\n${B}4. MySQL${X}`);
  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || 3306);

  const portOpen = await new Promise(resolve => {
    const s = new net.Socket();
    s.setTimeout(3000);
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('timeout', () => { s.destroy(); resolve(false); });
    s.once('error',   () => { s.destroy(); resolve(false); });
    s.connect(port, host === 'localhost' ? '127.0.0.1' : host);
  });

  if (!portOpen) {
    fail(`مفيش حاجة بتسمع على ${host}:${port}`,
         'افتح XAMPP Control Panel ودوس Start جنب MySQL');
    console.log(`\n${R}${B}  ← دي المشكلة الرئيسية. شغّل MySQL وجرّب تاني.${X}\n`);
    process.exit(1);
  }
  ok(`البورت ${port} مفتوح`);

  // ---------- 5. Connection + schema ----------
  const mysql = require('mysql2/promise');
  let conn;
  try {
    conn = await mysql.createConnection({
      host, port,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      connectTimeout: 5000
    });
    ok(`الاتصال تم كـ "${process.env.DB_USER || 'root'}"`);
  } catch (e) {
    if (e.code === 'ER_ACCESS_DENIED_ERROR') {
      fail('اسم المستخدم أو الباسورد غلط',
           'افتح .env وظبط DB_USER و DB_PASSWORD (في XAMPP الافتراضي: root وباسورد فاضي)');
    } else {
      fail(`فشل الاتصال: ${e.code || e.message}`);
    }
    console.log(`\n${R}  وقفت هنا — مش قادر أكمل الفحص.${X}\n`);
    process.exit(1);
  }

  console.log(`\n${B}5. الداتابيز${X}`);
  const dbName = process.env.DB_NAME || 'pet_marketplace';
  const [dbs] = await conn.query('SHOW DATABASES LIKE ?', [dbName]);
  if (!dbs.length) {
    fail(`الداتابيز "${dbName}" مش موجودة`, 'شغّل:  npm run setup');
    await conn.end();
    console.log();
    process.exit(1);
  }
  ok(`الداتابيز "${dbName}" موجودة`);

  await conn.query(`USE \`${dbName}\``);
  const wantTables = ['users','categories','breeds','listings','listing_photos','favorites',
                      'conversations','messages','transactions','reviews','reports',
                      'notifications','accessories'];
  const [tbls] = await conn.query('SHOW TABLES');
  const have = tbls.map(t => Object.values(t)[0]);
  const lack = wantTables.filter(t => !have.includes(t));
  if (lack.length) fail(`جداول ناقصة: ${lack.join(', ')}`, 'شغّل:  npm run setup');
  else ok(`كل الجداول موجودة (${wantTables.length})`);

  // ---------- 6. Data ----------
  console.log(`\n${B}6. البيانات${X}`);
  try {
    const [[c]] = await conn.query(`
      SELECT (SELECT COUNT(*) FROM categories) cats,
             (SELECT COUNT(*) FROM breeds) breeds,
             (SELECT COUNT(*) FROM users WHERE role='admin') admins,
             (SELECT COUNT(*) FROM users) users,
             (SELECT COUNT(*) FROM listings WHERE status='approved') live`);

    c.cats   ? ok(`أقسام: ${c.cats}`)        : fail('مفيش أقسام', 'شغّل:  npm run seed');
    c.breeds ? ok(`سلالات: ${c.breeds}`)     : fail('مفيش سلالات', 'شغّل:  npm run seed');
    c.admins ? ok(`حساب أدمن موجود`)          : fail('مفيش أدمن', 'شغّل:  npm run seed');
    ok(`مستخدمين: ${c.users}`);
    c.live   ? ok(`إعلانات منشورة: ${c.live}`) : warn('مفيش إعلانات منشورة');
  } catch (e) {
    fail(`فشل قراءة البيانات: ${e.code || e.message}`, 'شغّل:  npm run setup');
  }

  // ---------- 7. Port 3000 ----------
  console.log(`\n${B}7. بورت الموقع${X}`);
  const webPort = Number(process.env.PORT || 3000);
  const taken = await new Promise(resolve => {
    const srv = net.createServer();
    srv.once('error', e => resolve(e.code === 'EADDRINUSE'));
    srv.once('listening', () => srv.close(() => resolve(false)));
    srv.listen(webPort, '127.0.0.1');
  });
  if (taken) warn(`البورت ${webPort} مشغول — غالباً الموقع شغال فعلاً، أو في برنامج تاني ماسكه`);
  else ok(`البورت ${webPort} فاضي وجاهز`);

  await conn.end();

  // ---------- Verdict ----------
  console.log('\n' + '─'.repeat(50));
  if (problems === 0) {
    console.log(`${G}${B}  كل حاجة تمام ✓  شغّل:  npm start${X}`);
  } else {
    console.log(`${R}${B}  في ${problems} مشكلة فوق — اتبع الخطوات اللي جنبها.${X}`);
  }
  console.log('─'.repeat(50) + '\n');
  process.exit(problems ? 1 : 0);
})().catch(e => {
  console.error(`\n${R}فشل الفحص:${X}`, e.message, '\n');
  process.exit(1);
});
