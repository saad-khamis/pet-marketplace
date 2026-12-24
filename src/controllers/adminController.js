const path     = require('path');
const Listing  = require('../models/Listing');
const User     = require('../models/User');
const AdminOps = require('../models/adminOps');
const pool     = require('../config/database');
const V        = require('../utils/validators');
const { ID_DIR } = require('../middleware/upload');

exports.dashboard = async (req, res, next) => {
  try {
    const [stats, pending, verifs] = await Promise.all([
      Listing.adminStats(),
      Listing.byStatus('pending'),
      User.pendingVerifications()
    ]);
    res.render('admin/dashboard', {
      title: 'لوحة التحكم', tab: 'home', stats,
      pendingCount: pending.length, verifCount: verifs.length,
      recent: pending.slice(0, 5)
    });
  } catch (err) { next(err); }
};

exports.listings = async (req, res, next) => {
  try {
    const status = ['pending', 'approved', 'rejected', 'sold'].includes(req.query.status)
      ? req.query.status : 'pending';
    const [items, stats] = await Promise.all([Listing.byStatus(status), Listing.adminStats()]);
    res.render('admin/listings', { title: 'إدارة الإعلانات', tab: 'listings', items, status, stats });
  } catch (err) { next(err); }
};

exports.reviewListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).render('404', { title: 'الإعلان مش موجود' });
    const photos = await Listing.photos(listing.id);
    const seller = await User.findById(listing.seller_id);
    res.render('admin/review', { title: 'مراجعة إعلان', tab: 'listings', listing, photos, seller });
  } catch (err) { next(err); }
};

/** approve · reject · unpublish · hide · show · delete */
exports.decideListing = async (req, res, next) => {
  try {
    const id = req.params.id;
    const action = req.body.action;
    const back = req.body.back || '/admin/listings';

    const owner = await AdminOps.listingOwner(id);
    if (!owner) {
      req.flash('error', 'الإعلان ده مش موجود');
      return res.redirect('/admin/listings');
    }

    switch (action) {
      case 'approve': {
        await Listing.setStatus(id, 'approved');
        await notify(owner.seller_id, 'تمت الموافقة على إعلانك ✅',
          `إعلانك "${owner.title}" اتنشر على الموقع وبقى ظاهر للمشترين.`,
          'listing_approved', '/listing/' + id);
        req.flash('success', 'تمت الموافقة على الإعلان ونشره');
        break;
      }
      case 'reject': {
        const reason = V.sanitize(req.body.reason) || 'الإعلان مخالف لشروط الموقع';
        await Listing.setStatus(id, 'rejected', reason);
        await notify(owner.seller_id, 'تم رفض إعلانك ❌',
          `إعلانك "${owner.title}" اترفض. السبب: ${reason}`, 'listing_rejected', '/seller');
        req.flash('success', 'تم رفض الإعلان وإبلاغ البائع');
        break;
      }
      case 'unpublish': {
        const reason = V.sanitize(req.body.reason) || 'الإعلان اترجع للمراجعة من الإدارة';
        await AdminOps.unpublishListing(id, reason);
        await notify(owner.seller_id, 'إعلانك اترجع للمراجعة ⏳',
          `إعلانك "${owner.title}" اتشال من الموقع مؤقتاً. السبب: ${reason}`,
          'listing_rejected', '/seller');
        req.flash('success', 'تم سحب الإعلان من الموقع ورجّعه للمراجعة');
        break;
      }
      case 'hide': {
        await AdminOps.setVisibility(id, false);
        req.flash('success', 'تم إخفاء الإعلان من الموقع');
        break;
      }
      case 'show': {
        await AdminOps.setVisibility(id, true);
        req.flash('success', 'تم إظهار الإعلان تاني');
        break;
      }
      case 'delete': {
        const title = await AdminOps.deleteListing(id);
        await notify(owner.seller_id, 'تم حذف إعلانك 🗑',
          `إعلانك "${owner.title}" اتحذف نهائياً من الإدارة.`, 'listing_rejected', '/seller');
        req.flash('success', `تم حذف الإعلان "${title || ''}" نهائياً`);
        return res.redirect('/admin/listings');
      }
      default:
        req.flash('error', 'إجراء غير معروف');
    }

    res.redirect(back);
  } catch (err) { next(err); }
};

exports.verifications = async (req, res, next) => {
  try {
    const [items, stats] = await Promise.all([User.pendingVerifications(), Listing.adminStats()]);
    res.render('admin/verifications', { title: 'توثيق البائعين', tab: 'verifs', items, stats });
  } catch (err) { next(err); }
};

/** Send one ID photo. The route is admin-only, and the file sits outside public/. */
exports.verificationPhoto = async (req, res, next) => {
  try {
    const column = { front: 'id_photo_front', back: 'id_photo_back' }[req.params.side];
    const user = column && await User.findById(req.params.id);
    const stored = user && user[column];
    if (!stored) return res.status(404).render('404', { title: 'الصورة مش موجودة' });

    res.set('Cache-Control', 'no-store');
    // basename() also covers rows saved before the move, which hold a full /uploads/ids/ path.
    res.sendFile(path.basename(stored), { root: ID_DIR }, err => {
      if (err && !res.headersSent) res.status(404).render('404', { title: 'الصورة مش موجودة' });
    });
  } catch (err) { next(err); }
};

exports.decideVerification = async (req, res, next) => {
  try {
    const id = req.params.id;
    const action = req.body.action;

    if (action === 'approve') {
      await User.setVerification(id, 'approved');
      await notify(id, 'تم توثيق حسابك ✅',
        'حسابك اتوثّق بنجاح. دلوقتي تقدر تنشر إعلاناتك على الموقع.',
        'verification', '/seller/listings/new');
      req.flash('success', 'تم توثيق البائع');
    } else {
      const reason = V.sanitize(req.body.reason) || 'صور البطاقة غير واضحة';
      await User.setVerification(id, 'rejected', reason);
      await notify(id, 'تم رفض التوثيق ❌',
        `السبب: ${reason}. ارفع صور أوضح وجرّب تاني.`, 'verification', '/seller/verify');
      req.flash('success', 'تم رفض التوثيق وإبلاغ البائع');
    }
    res.redirect('/admin/verifications');
  } catch (err) { next(err); }
};

exports.users = async (req, res, next) => {
  try {
    const role = ['buyer', 'seller'].includes(req.query.role) ? req.query.role : null;
    const [items, stats] = await Promise.all([User.all({ role }), Listing.adminStats()]);
    res.render('admin/users', { title: 'المستخدمين', tab: 'users', items, role, stats });
  } catch (err) { next(err); }
};

exports.toggleBan = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target || target.role === 'admin') {
      req.flash('error', 'مش ممكن تنفّذ ده');
      return res.redirect('/admin/users');
    }
    const banning = !target.is_banned;
    await User.setBan(target.id, banning,
      banning ? (V.sanitize(req.body.reason) || 'مخالفة شروط الموقع') : null);
    req.flash('success', banning ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب');
    res.redirect('/admin/users');
  } catch (err) { next(err); }
};

exports.deleteUser = async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.session.user.id)) {
      req.flash('error', 'مش ممكن تحذف حسابك انت');
      return res.redirect('/admin/users');
    }
    const name = await AdminOps.deleteUser(req.params.id);
    if (!name) {
      req.flash('error', 'مش ممكن تحذف الحساب ده');
    } else {
      req.flash('success', `تم حذف "${name}" وكل إعلاناته نهائياً`);
    }
    res.redirect('/admin/users');
  } catch (err) { next(err); }
};

async function notify(userId, title, body, type, link) {
  try {
    await pool.execute(
      'INSERT INTO notifications (user_id, title, body, type, link) VALUES (?,?,?,?,?)',
      [userId, title, body, type, link]
    );
  } catch (e) { console.error('notify failed:', e.message); }
}
