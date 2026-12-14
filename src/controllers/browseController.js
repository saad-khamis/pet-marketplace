const Listing = require('../models/Listing');
const Catalog = require('../models/Catalog');
const Favorite = require('../models/Favorite');
const Chat = require('../models/Chat');
const User = require('../models/User');
const V = require('../utils/validators');

exports.home = async (req, res, next) => {
  try {
    const [categories, latest] = await Promise.all([
      Catalog.categoriesWithCounts(),
      Listing.latest(8)
    ]);

    const favIds = await Favorite.idsFor(req.session.user?.id);
    latest.forEach(l => { l.is_favorited = favIds.has(l.id); });

    res.render('index', { title: 'سوق الحيوانات الأليفة في مصر', categories, latest, page: 'home' });
  } catch (err) { next(err); }
};

exports.browse = async (req, res, next) => {
  try {
    const q = req.query;
    const filters = {
      q: V.sanitize(q.q),
      category: q.category || null,
      breed: q.breed || null,
      gender: ['male', 'female'].includes(q.gender) ? q.gender : null,
      governorate: q.governorate || null,
      vaccinated: q.vaccinated === '1',
      minPrice: q.min ? Number(q.min) : null,
      maxPrice: q.max ? Number(q.max) : null,
      sort: q.sort || 'newest',
      page: q.page || 1,
      limit: 16
    };

    const [result, categories, breeds] = await Promise.all([
      Listing.browse(filters),
      Catalog.categoriesWithCounts(),
      filters.category ? Catalog.breeds(filters.category) : Promise.resolve([])
    ]);

    const favIds = await Favorite.idsFor(req.session.user?.id);
    result.rows.forEach(l => { l.is_favorited = favIds.has(l.id); });

    const activeCategory = filters.category
      ? categories.find(c => String(c.id) === String(filters.category))
      : null;

    res.render('browse/index', {
      title: activeCategory ? activeCategory.name_ar : 'تصفّح الحيوانات',
      page: 'browse',
      activeCat: filters.category,
      result, categories, breeds, filters,
      activeCategory,
      governorates: V.GOVERNORATES,
      searchQuery: filters.q,
      query: q
    });
  } catch (err) { next(err); }
};

exports.detail = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return res.status(404).render('404', { title: 'الإعلان مش موجود' });
    }

    const me = req.session.user;
    const isOwner = me && me.id === listing.seller_id;
    const isAdmin = me && me.role === 'admin';

    if (listing.status !== 'approved' && !isOwner && !isAdmin) {
      return res.status(404).render('404', { title: 'الإعلان مش متاح' });
    }

    if (!isOwner) await Listing.incrementViews(listing.id);

    const [photos, similar, rating, favIds] = await Promise.all([
      Listing.photos(listing.id),
      Listing.similar(listing.id, listing.category_id, 4),
      User.rating(listing.seller_id),
      Favorite.idsFor(me?.id)
    ]);

    listing.is_favorited = favIds.has(listing.id);
    similar.forEach(l => { l.is_favorited = favIds.has(l.id); });

    res.render('browse/detail', {
      title: listing.title,
      listing, photos, similar, rating, isOwner,
      activeCat: listing.category_id
    });
  } catch (err) { next(err); }
};

exports.toggleFavorite = async (req, res) => {
  if (!req.session.user) return res.status(401).json({ ok: false, msg: 'سجّل دخولك الأول' });
  try {
    const on = await Favorite.toggle(req.session.user.id, req.params.id);
    res.json({ ok: true, favorited: on });
  } catch (err) {
    console.error('Favorite error:', err);
    res.status(500).json({ ok: false });
  }
};

exports.favorites = async (req, res, next) => {
  try {
    const items = await Favorite.listFor(req.session.user.id);
    res.render('account/favorites', { title: 'المفضلة', items });
  } catch (err) { next(err); }
};

exports.startChat = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).render('404', { title: 'الإعلان مش موجود' });

    const me = req.session.user;
    if (me.id === listing.seller_id) {
      req.flash('error', 'ده إعلانك انت!');
      return res.redirect('/listing/' + listing.id);
    }

    const convo = await Chat.openConversation(listing.id, me.id, listing.seller_id);
    res.redirect('/messages/' + convo.id);
  } catch (err) { next(err); }
};

exports.messages = async (req, res, next) => {
  try {
    const list = await Chat.listFor(req.session.user.id);
    res.render('account/messages', { title: 'الرسائل', list, convo: null, msgs: [] });
  } catch (err) { next(err); }
};

exports.conversation = async (req, res, next) => {
  try {
    const me = req.session.user;
    const convo = await Chat.conversation(req.params.id);
    if (!convo || (convo.buyer_id !== me.id && convo.seller_id !== me.id)) {
      return res.status(404).render('404', { title: 'المحادثة مش موجودة' });
    }

    await Chat.markRead(convo.id, me.id);
    const [list, msgs] = await Promise.all([Chat.listFor(me.id), Chat.messages(convo.id)]);

    res.render('account/messages', { title: 'الرسائل', list, convo, msgs });
  } catch (err) { next(err); }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const me = req.session.user;
    const convo = await Chat.conversation(req.params.id);
    if (!convo || (convo.buyer_id !== me.id && convo.seller_id !== me.id)) {
      return res.status(403).redirect('/messages');
    }

    const offer = req.body.offer_amount;
    if (offer) {
      const p = V.validatePrice(offer);
      if (!p.ok) { req.flash('error', p.msg); return res.redirect('/messages/' + convo.id); }
      await Chat.sendOffer(convo.id, me.id, p.value);
    } else {
      const body = V.sanitize(req.body.body);
      if (!body) return res.redirect('/messages/' + convo.id);
      if (body.length > 2000) { req.flash('error', 'الرسالة طويلة جداً'); return res.redirect('/messages/' + convo.id); }
      // Privacy rule: no phone numbers in chat
      if (/(01[0125]\d{8})|(\+?20\s?1\d{9})/.test(body.replace(/\s/g, ''))) {
        req.flash('error', 'ممنوع تبادل أرقام التليفونات — التواصل من جوه الموقع بس لأمانك');
        return res.redirect('/messages/' + convo.id);
      }
      await Chat.send(convo.id, me.id, body);
    }
    res.redirect('/messages/' + convo.id);
  } catch (err) { next(err); }
};

exports.respondOffer = async (req, res, next) => {
  try {
    const me = req.session.user;
    const convo = await Chat.conversation(req.params.id);
    if (!convo || (convo.buyer_id !== me.id && convo.seller_id !== me.id)) {
      return res.status(403).redirect('/messages');
    }
    const action = req.body.action;
    if (!['accepted', 'rejected'].includes(action)) return res.redirect('/messages/' + convo.id);

    await Chat.respondToOffer(req.body.message_id, action);
    await Chat.send(convo.id, me.id, action === 'accepted' ? '✅ قبلت العرض' : '❌ رفضت العرض');
    req.flash('success', action === 'accepted' ? 'قبلت العرض' : 'رفضت العرض');
    res.redirect('/messages/' + convo.id);
  } catch (err) { next(err); }
};
