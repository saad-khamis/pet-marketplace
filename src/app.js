// ============================================================
// Pet Marketplace — Express application
// Innovation University | Software & Web Development
// Saad Mohamed Saad Khamis (24030352)
// Mohamed Mahmoud Moharram (24030353)
// ============================================================

const express = require('express');
const session = require('express-session');
const flash   = require('connect-flash');
const path    = require('path');
const multer  = require('multer');
require('dotenv').config();

const pool    = require('./config/database');
const guard   = require('./config/schemaGuard');
const Catalog = require('./models/Catalog');
const Chat    = require('./models/Chat');

const app = express();

// ---------- View engine ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

// ---------- Static & body ----------
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.json({ limit: '1mb' }));

// ---------- Session ----------
app.use(session({
  secret: process.env.SESSION_SECRET || 'pet-marketplace-dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax'
  }
}));

app.use(flash());

// ---------- Schema gate ----------
// If the database is unreachable or built by an older version of the project,
// show one clear page instead of letting every query fail with a stack trace.
// Re-checks at most once every 5s so it clears by itself after `npm run setup`.
let lastCheck = 0;
app.use(async (req, res, next) => {
  const s = guard.current();
  const stale = Date.now() - lastCheck > 5000;

  if (!s.checked || (!s.ok && stale)) {
    lastCheck = Date.now();
    const before = s.ok;
    await guard.refresh();
    if (!before && guard.current().ok) {
      console.log('\n  \x1b[32m✅  الداتابيز بقت متظبطة — الموقع شغال.\x1b[0m\n');
    }
  }

  const g = guard.current();
  if (g.ok) return next();

  // Let static assets and the retry itself through
  if (req.path.startsWith('/css') || req.path.startsWith('/js') || req.path.startsWith('/images')) {
    return next();
  }

  return res.status(503).render('db-error', {
    title: g.reachable ? 'الداتابيز مش متظبطة' : 'الداتابيز مش شغالة',
    reason: g.reachable ? 'schema' : 'connection',
    detail: g.reachable
      ? [...g.missingTables.map(t => 'جدول: ' + t), ...g.missingColumns.map(c => 'عمود: ' + c)]
          .slice(0, 8).join(' · ') || 'الداتابيز فاضية'
      : `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}`
  });
});

// ---------- Globals available to every view ----------
app.use(async (req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error   = req.flash('error');
  res.locals.user    = req.session.user || null;
  res.locals.navCategories = [];
  res.locals.unreadCount = 0;
  res.locals.activeCat = null;
  res.locals.page = null;
  res.locals.searchQuery = '';

  try {
    res.locals.navCategories = await Catalog.categories();
    if (req.session.user) {
      res.locals.unreadCount = await Chat.unreadCount(req.session.user.id);
    }
  } catch (err) {
    res.locals.dbDown = true;
  }
  next();
});

// ---------- Routes ----------
app.use('/', require('./routes/index'));

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).render('404', { title: 'الصفحة مش موجودة' });
});

// ---------- Error handler ----------
app.use((err, req, res, next) => {
  // Upload problems → friendly flash
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? 'حجم الصورة كبير جداً — أقصى حجم ٥ ميجا للصورة'
      : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
        ? 'عدد الصور أكتر من المسموح'
        : 'حصلت مشكلة في رفع الصور';
    req.flash('error', msg);
    return res.redirect(req.get('Referer') || '/');
  }
  if (err && /صورة|JPG/.test(err.message || '')) {
    req.flash('error', err.message);
    return res.redirect(req.get('Referer') || '/');
  }

  // MySQL not running
  if (pool.isConnectionError(err)) {
    console.error('\n⚠  MySQL is not reachable. Start MySQL in the XAMPP Control Panel.\n');
    return res.status(503).render('db-error', {
      title: 'الداتابيز مش شغالة', reason: 'connection',
      detail: `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 3306}`
    });
  }

  // Outdated schema reached a query anyway
  if (pool.isMissingSchema(err) || err.code === 'ER_BAD_FIELD_ERROR') {
    guard.refresh().then(s => guard.report(s)).catch(() => {});
    return res.status(503).render('db-error', {
      title: 'الداتابيز قديمة', reason: 'schema',
      detail: err.sqlMessage || err.code
    });
  }

  console.error('💥', err);
  res.status(500).render('500', { title: 'في مشكلة' });
});

// ---------- Last-resort guards ----------
process.on('unhandledRejection', err => {
  console.error('⚠  Unhandled rejection:', err && (err.code || err.message));
});
process.on('uncaughtException', err => {
  console.error('⚠  Uncaught exception:', err && (err.code || err.message));
});

// ---------- Start ----------
const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
  console.log(`\n  🐾  سوق الحيوانات شغال على:  http://localhost:${PORT}\n`);
  const s = await guard.refresh();
  lastCheck = Date.now();
  guard.report(s);
});

module.exports = app;
