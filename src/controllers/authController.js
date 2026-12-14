const User = require('../models/User');
const V = require('../utils/validators');

exports.showRegister = (req, res) => {
  res.render('auth/register', {
    title: 'إنشاء حساب',
    old: { role: req.query.role === 'seller' ? 'seller' : 'buyer' },
    errors: {},
    governorates: V.GOVERNORATES
  });
};

exports.register = async (req, res) => {
  const body = req.body || {};
  const role = body.role === 'seller' ? 'seller' : 'buyer';
  const errors = {};
  const old = {
    role,
    full_name:   V.sanitize(body.full_name),
    national_id: V.sanitize(body.national_id),
    shop_name:   V.sanitize(body.shop_name),
    email:       V.sanitize(body.email),
    governorate: V.sanitize(body.governorate),
    phone:       V.sanitize(body.phone),
    terms:       body.terms === '1'
  };

  // Full name — must match the national ID (4+ words)
  const nameCheck = V.validateFullName(body.full_name);
  if (!nameCheck.ok) errors.full_name = nameCheck.msg;

  // National ID — required for EVERY user
  const nidCheck = V.validateNationalId(body.national_id);
  if (!nidCheck.ok) errors.national_id = nidCheck.msg;

  // Shop name — sellers only
  let shopName = null;
  if (role === 'seller') {
    const shopCheck = V.validateShopName(body.shop_name);
    if (!shopCheck.ok) errors.shop_name = shopCheck.msg;
    else shopName = shopCheck.value;
  }

  if (!old.email) errors.email = 'البريد الإلكتروني مطلوب';
  else if (!V.isValidEmail(old.email)) errors.email = 'البريد الإلكتروني غير صحيح';

  const pwCheck = V.validatePassword(body.password);
  if (!pwCheck.ok) errors.password = pwCheck.msg;
  if (body.password !== body.password2) errors.password2 = 'كلمتا المرور مش متطابقتين';

  if (!old.governorate || !V.GOVERNORATES.includes(old.governorate)) {
    errors.governorate = 'اختار محافظتك';
  }

  const phoneCheck = V.validatePhone(body.phone);
  if (!phoneCheck.ok) errors.phone = phoneCheck.msg;

  // Terms — enforced on the server, never trust the browser checkbox
  if (!old.terms) {
    errors.terms = 'لازم توافق على شروط الاستخدام وسياسة الخصوصية علشان تكمّل';
  }

  // Uniqueness
  if (!errors.email) {
    const exists = await User.findByEmail(old.email);
    if (exists) errors.email = 'البريد الإلكتروني ده مسجّل عندنا بالفعل';
  }
  if (!errors.national_id) {
    const nidExists = await User.findByNationalId(nidCheck.value);
    if (nidExists) errors.national_id = 'الرقم القومي ده مسجّل بحساب تاني';
  }

  if (Object.keys(errors).length) {
    return res.status(400).render('auth/register', {
      title: 'إنشاء حساب', old, errors, governorates: V.GOVERNORATES
    });
  }

  try {
    const id = await User.create({
      full_name:   nameCheck.value,
      national_id: nidCheck.value,
      email:       old.email,
      password:    body.password,
      role,
      shop_name:   shopName,
      governorate: old.governorate,
      phone:       phoneCheck.value
    });

    const user = await User.findById(id);
    req.session.user = User.toSession(user);

    if (role === 'seller') {
      req.flash('success', 'أهلاً بيك! دلوقتي وثّق حسابك بالبطاقة علشان تقدر تنشر إعلانات.');
      return res.redirect('/seller/verify');
    }
    req.flash('success', `أهلاً بيك يا ${nameCheck.value.split(' ')[0]}! حسابك اتعمل بنجاح.`);
    return res.redirect('/');
  } catch (err) {
    console.error('Register error:', err);
    errors.email = 'حصلت مشكلة أثناء إنشاء الحساب، جرّب تاني';
    return res.status(500).render('auth/register', {
      title: 'إنشاء حساب', old, errors, governorates: V.GOVERNORATES
    });
  }
};

exports.showLogin = (req, res) => {
  res.render('auth/login', { title: 'تسجيل الدخول', old: {}, errors: {} });
};

exports.login = async (req, res) => {
  const email = V.sanitize(req.body.email);
  const password = req.body.password || '';
  const errors = {};

  if (!email) errors.email = 'البريد الإلكتروني مطلوب';
  else if (!V.isValidEmail(email)) errors.email = 'البريد الإلكتروني غير صحيح';
  if (!password) errors.password = 'كلمة المرور مطلوبة';

  if (Object.keys(errors).length) {
    return res.status(400).render('auth/login', { title: 'تسجيل الدخول', old: { email }, errors });
  }

  try {
    const user = await User.findByEmail(email);
    if (!user || !(await User.verifyPassword(password, user.password_hash))) {
      return res.status(401).render('auth/login', {
        title: 'تسجيل الدخول', old: { email },
        errors: { password: 'البريد الإلكتروني أو كلمة المرور غلط' }
      });
    }

    if (user.is_banned) {
      return res.status(403).render('auth/login', {
        title: 'تسجيل الدخول', old: { email },
        errors: { email: 'الحساب ده متوقف. ' + (user.ban_reason || 'تواصل مع إدارة الموقع.') }
      });
    }

    req.session.user = User.toSession(user);
    const back = req.session.returnTo;
    delete req.session.returnTo;

    req.flash('success', `أهلاً بيك يا ${(user.shop_name || user.full_name.split(' ')[0])}!`);

    if (back) return res.redirect(back);
    if (user.role === 'admin')  return res.redirect('/admin');
    if (user.role === 'seller') {
      return res.redirect(user.verification_status === 'approved' ? '/seller' : '/seller/verify');
    }
    return res.redirect('/');
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).render('auth/login', {
      title: 'تسجيل الدخول', old: { email },
      errors: { email: 'حصلت مشكلة، جرّب تاني' }
    });
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => res.redirect('/'));
};
