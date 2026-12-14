function isLoggedIn(req, res, next) {
  if (req.session && req.session.user) return next();
  req.session.returnTo = req.originalUrl;
  req.flash('error', 'لازم تسجّل دخولك الأول');
  return res.redirect('/login');
}

function isGuest(req, res, next) {
  if (req.session && req.session.user) return res.redirect('/');
  return next();
}

function isSeller(req, res, next) {
  if (!req.session.user) {
    req.flash('error', 'لازم تسجّل دخولك الأول');
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'seller') {
    req.flash('error', 'الصفحة دي للبائعين بس — سجّل كبائع الأول');
    return res.redirect('/become-seller');
  }
  return next();
}

/** Seller whose national ID has been approved by the admin. */
function isVerifiedSeller(req, res, next) {
  if (!req.session.user) {
    req.flash('error', 'لازم تسجّل دخولك الأول');
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'seller') {
    req.flash('error', 'الصفحة دي للبائعين بس');
    return res.redirect('/become-seller');
  }
  if (req.session.user.verification_status !== 'approved') {
    req.flash('error', 'لازم توثّق حسابك بالبطاقة الأول علشان تقدر تنشر إعلانات');
    return res.redirect('/seller/verify');
  }
  return next();
}

function isAdmin(req, res, next) {
  if (!req.session.user) {
    req.flash('error', 'لازم تسجّل دخولك الأول');
    return res.redirect('/login');
  }
  if (req.session.user.role !== 'admin') {
    req.flash('error', 'مش مسموحلك تدخل الصفحة دي');
    return res.redirect('/');
  }
  return next();
}

module.exports = { isLoggedIn, isGuest, isSeller, isVerifiedSeller, isAdmin };
