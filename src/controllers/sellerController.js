const Listing = require('../models/Listing');
const Catalog = require('../models/Catalog');
const User = require('../models/User');
const V = require('../utils/validators');

/** Seller dashboard — my listings */
exports.dashboard = async (req, res, next) => {
  try {
    const me = req.session.user;
    const [listings, stats] = await Promise.all([
      Listing.bySeller(me.id),
      User.sellerStats(me.id)
    ]);
    res.render('seller/dashboard', {
      title: 'إعلاناتي', tab: 'listings', listings, stats
    });
  } catch (err) { next(err); }
};

/** Verification page — upload national ID photos */
exports.showVerify = async (req, res, next) => {
  try {
    const me = await User.findById(req.session.user.id);
    res.render('seller/verify', { title: 'توثيق الحساب', me });
  } catch (err) { next(err); }
};

exports.submitVerify = async (req, res, next) => {
  try {
    const files = req.files || {};
    const front = files.id_front?.[0];
    const back  = files.id_back?.[0];

    if (!front || !back) {
      req.flash('error', 'لازم ترفع صورة وش البطاقة وضهرها');
      return res.redirect('/seller/verify');
    }

    await User.submitIdPhotos(
      req.session.user.id,
      '/uploads/ids/' + front.filename,
      '/uploads/ids/' + back.filename
    );

    req.session.user.verification_status = 'pending';
    req.flash('success', 'تم إرسال بياناتك للمراجعة. هنرد عليك خلال ٣٠ دقيقة لـ ٣ ساعات.');
    res.redirect('/seller');
  } catch (err) { next(err); }
};

/** New listing form */
exports.showNewListing = async (req, res, next) => {
  try {
    const [categories, breedsByCat] = await Promise.all([
      Catalog.categories(),
      Catalog.breedsGrouped()
    ]);
    res.render('seller/listing-form', {
      title: 'أضف إعلان جديد',
      categories,
      breedsByCat,
      governorates: V.GOVERNORATES,
      old: { governorate: req.session.user.governorate },
      errors: {},
      editing: null
    });
  } catch (err) { next(err); }
};

exports.createListing = async (req, res, next) => {
  const me = req.session.user;
  const body = req.body || {};
  const files = req.files || [];
  const errors = {};

  const old = {
    category_id: body.category_id,
    breed_id:    body.breed_id,
    title:       V.sanitize(body.title),
    description: V.sanitize(body.description),
    price:       body.price,
    age_years:   body.age_years,
    age_months:  body.age_months,
    gender:      body.gender,
    vaccinated:  body.vaccinated,
    medical_notes: V.sanitize(body.medical_notes),
    governorate: V.sanitize(body.governorate),
    city:        V.sanitize(body.city)
  };

  try {
    if (!old.title)            errors.title = 'عنوان الإعلان مطلوب';
    else if (old.title.length < 8)  errors.title = 'العنوان قصير جداً — اكتب وصف أوضح';
    else if (old.title.length > 200) errors.title = 'العنوان طويل جداً';

    if (!old.category_id) errors.category_id = 'اختار القسم';

    const priceCheck = V.validatePrice(old.price);
    if (!priceCheck.ok) errors.price = priceCheck.msg;

    const years  = V.toInt(old.age_years, 0);
    const months = V.toInt(old.age_months, 0);
    if (years < 0 || years > 100)  errors.age = 'السن غير صحيح';
    if (months < 0 || months > 11) errors.age = 'الشهور لازم تكون من ٠ لـ ١١';
    if (years === 0 && months === 0) errors.age = 'اكتب سن الحيوان';

    if (!old.governorate || !V.GOVERNORATES.includes(old.governorate)) {
      errors.governorate = 'اختار المحافظة';
    }

    // Photos: 3–5
    if (files.length < 3) errors.photos = 'لازم ترفع ٣ صور على الأقل للحيوان';
    if (files.length > 5) errors.photos = 'أقصى عدد صور هو ٥';

    // Anti-fraud: same animal listed twice
    if (!errors.title && await Listing.duplicateExists(me.id, old.title)) {
      errors.title = 'عندك إعلان شغّال بنفس العنوان بالظبط. ممنوع تنشر نفس الحيوان مرتين — الحساب ممكن يتوقف.';
    }

    if (Object.keys(errors).length) {
      const [categories, breedsByCat] = await Promise.all([Catalog.categories(), Catalog.breedsGrouped()]);
      return res.status(400).render('seller/listing-form', {
        title: 'أضف إعلان جديد', categories, breedsByCat,
        governorates: V.GOVERNORATES, old, errors, editing: null
      });
    }

    const listingId = await Listing.create({
      seller_id:   me.id,
      category_id: old.category_id,
      breed_id:    old.breed_id || null,
      title:       old.title,
      description: old.description,
      price:       priceCheck.value,
      age_years:   years,
      age_months:  months,
      gender:      ['male', 'female'].includes(old.gender) ? old.gender : 'unknown',
      vaccinated:  old.vaccinated === '1',
      medical_notes: old.medical_notes,
      governorate: old.governorate,
      city:        old.city
    });

    await Listing.addPhotos(listingId, files.map(f => '/uploads/animals/' + f.filename));

    req.flash('success', 'تم إرسال إعلانك للمراجعة! هيتم الرد عليك خلال ٣٠ دقيقة لـ ٣ ساعات.');
    res.redirect('/seller');
  } catch (err) { next(err); }
};

exports.toggleActive = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing || listing.seller_id !== req.session.user.id) {
      req.flash('error', 'الإعلان ده مش بتاعك');
      return res.redirect('/seller');
    }
    await Listing.setActive(listing.id, req.session.user.id, !listing.is_active);
    req.flash('success', listing.is_active ? 'تم إخفاء الإعلان' : 'تم تفعيل الإعلان');
    res.redirect('/seller');
  } catch (err) { next(err); }
};

exports.markSold = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing || listing.seller_id !== req.session.user.id) {
      req.flash('error', 'الإعلان ده مش بتاعك');
      return res.redirect('/seller');
    }
    await Listing.setStatus(listing.id, 'sold');
    req.flash('success', 'تم تعليم الإعلان كـ "تم البيع". هيتشال من الموقع بعد ١٢ ساعة.');
    res.redirect('/seller');
  } catch (err) { next(err); }
};

exports.deleteListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing || listing.seller_id !== req.session.user.id) {
      req.flash('error', 'الإعلان ده مش بتاعك');
      return res.redirect('/seller');
    }
    await Listing.remove(listing.id, req.session.user.id);
    req.flash('success', 'تم حذف الإعلان');
    res.redirect('/seller');
  } catch (err) { next(err); }
};

exports.sales = async (req, res, next) => {
  try {
    const sold = await Listing.bySeller(req.session.user.id, 'sold');
    const stats = await User.sellerStats(req.session.user.id);
    res.render('seller/sales', { title: 'مبيعاتي', tab: 'sales', sold, stats });
  } catch (err) { next(err); }
};

/** Buyer → seller upgrade */
exports.showBecomeSeller = (req, res) => {
  if (req.session.user.role === 'seller') return res.redirect('/seller');
  res.render('account/become-seller', { title: 'ابدأ البيع', errors: {}, old: {} });
};

exports.becomeSeller = async (req, res, next) => {
  try {
    if (req.session.user.role !== 'buyer') return res.redirect('/seller');

    const shopCheck = V.validateShopName(req.body.shop_name);
    if (!shopCheck.ok) {
      return res.status(400).render('account/become-seller', {
        title: 'ابدأ البيع',
        errors: { shop_name: shopCheck.msg },
        old: { shop_name: V.sanitize(req.body.shop_name) }
      });
    }

    await User.upgradeToSeller(req.session.user.id, shopCheck.value);
    const fresh = await User.findById(req.session.user.id);
    req.session.user = User.toSession(fresh);

    req.flash('success', 'مبروك! بقيت بائع. وثّق حسابك بالبطاقة علشان تبدأ تنشر إعلانات.');
    res.redirect('/seller/verify');
  } catch (err) { next(err); }
};
