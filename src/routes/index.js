const express = require('express');
const router = express.Router();

const auth    = require('../controllers/authController');
const browse  = require('../controllers/browseController');
const seller  = require('../controllers/sellerController');
const admin   = require('../controllers/adminController');

const { isLoggedIn, isGuest, isSeller, isVerifiedSeller, isAdmin } = require('../middleware/auth');
const { listingUpload, idUpload } = require('../middleware/upload');
const ah = require('../utils/asyncHandler');

// ---------- Public ----------
router.get('/', ah(browse.home));
router.get('/browse', ah(browse.browse));
router.get('/listing/:id', ah(browse.detail));

router.get('/how-it-works', (req, res) => res.render('static/how-it-works', { title: 'إزاي الموقع شغال' }));
router.get('/safety',       (req, res) => res.render('static/safety',       { title: 'نصائح الأمان' }));
router.get('/contact',      (req, res) => res.render('static/contact',      { title: 'تواصل معانا' }));
router.get('/terms',        (req, res) => res.render('static/terms',        { title: 'شروط الاستخدام' }));
router.get('/privacy',      (req, res) => res.render('static/terms',        { title: 'سياسة الخصوصية' }));
router.get('/accessories',  (req, res) => res.render('static/soon',         { title: 'مستلزمات الحيوانات' }));

// ---------- Auth ----------
router.get('/register',  isGuest, auth.showRegister);
router.post('/register', isGuest, ah(auth.register));
router.get('/login',     isGuest, auth.showLogin);
router.post('/login',    isGuest, ah(auth.login));
router.get('/logout',    auth.logout);

// ---------- Buyer account ----------
router.get('/favorites',            isLoggedIn, ah(browse.favorites));
// No isLoggedIn here on purpose: this is called by fetch() and must answer
// JSON 401 rather than redirecting to an HTML login page.
router.post('/favorite/:id',        ah(browse.toggleFavorite));
router.get('/chat/:id',             isLoggedIn, ah(browse.startChat));
router.get('/messages',             isLoggedIn, ah(browse.messages));
router.get('/messages/:id',         isLoggedIn, ah(browse.conversation));
router.post('/messages/:id',        isLoggedIn, ah(browse.sendMessage));
router.post('/messages/:id/offer',  isLoggedIn, ah(browse.respondOffer));
router.get('/account',              isLoggedIn, (req, res) => res.render('account/profile', { title: 'حسابي' }));

router.get('/become-seller',  isLoggedIn, seller.showBecomeSeller);
router.post('/become-seller', isLoggedIn, ah(seller.becomeSeller));

// ---------- Seller ----------
router.get('/seller',        isSeller, ah(seller.dashboard));
router.get('/seller/verify', isSeller, ah(seller.showVerify));
router.post('/seller/verify', isSeller,
  idUpload.fields([{ name: 'id_front', maxCount: 1 }, { name: 'id_back', maxCount: 1 }]),
  ah(seller.submitVerify));

router.get('/seller/listings/new',  isVerifiedSeller, ah(seller.showNewListing));
router.post('/seller/listings/new', isVerifiedSeller,
  listingUpload.array('photos', 5),
  ah(seller.createListing));

router.post('/seller/listings/:id/toggle', isSeller, ah(seller.toggleActive));
router.post('/seller/listings/:id/sold',   isSeller, ah(seller.markSold));
router.post('/seller/listings/:id/delete', isSeller, ah(seller.deleteListing));
router.get('/seller/sales',                isSeller, ah(seller.sales));

// ---------- Admin ----------
router.get('/admin',                    isAdmin, ah(admin.dashboard));
router.get('/admin/listings',           isAdmin, ah(admin.listings));
router.get('/admin/listings/:id',       isAdmin, ah(admin.reviewListing));
router.post('/admin/listings/:id',      isAdmin, ah(admin.decideListing));
router.get('/admin/verifications',      isAdmin, ah(admin.verifications));
router.get('/admin/verifications/:id/photo/:side', isAdmin, ah(admin.verificationPhoto));
router.post('/admin/verifications/:id', isAdmin, ah(admin.decideVerification));
router.get('/admin/users',              isAdmin, ah(admin.users));
router.post('/admin/users/:id/ban',     isAdmin, ah(admin.toggleBan));
router.post('/admin/users/:id/delete',  isAdmin, ah(admin.deleteUser));

module.exports = router;
