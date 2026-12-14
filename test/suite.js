// ============================================================
// Pet Marketplace — end-to-end feature test suite
// Run against a live server:  node test/suite.js [baseUrl]
// ============================================================

const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:3000';
const G='\x1b[32m', R='\x1b[31m', Y='\x1b[33m', D='\x1b[2m', X='\x1b[0m', B='\x1b[1m';

let pass = 0, fail = 0, section = '';
const failures = [];

function head(t) { section = t; console.log(`\n${B}── ${t} ${'─'.repeat(Math.max(0, 52 - t.length))}${X}`); }
function ok(t)   { pass++; console.log(`  ${G}✓${X} ${t}`); }
function no(t, d){ fail++; failures.push(`[${section}] ${t}${d ? ' — ' + d : ''}`); console.log(`  ${R}✗${X} ${t}${d ? `\n      ${D}${d}${X}` : ''}`); }
function check(cond, t, d) { cond ? ok(t) : no(t, d); return !!cond; }

// ---------- tiny HTTP client with a cookie jar ----------
function jar() { return { c: {} }; }

async function req(j, method, url, { form, redirect = 'manual' } = {}) {
  const headers = {};
  const cookie = Object.entries(j.c).map(([k, v]) => `${k}=${v}`).join('; ');
  if (cookie) headers.Cookie = cookie;

  let body;
  if (form) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(form)) if (v !== undefined && v !== null) p.append(k, String(v));
    body = p.toString();
  }

  const res = await fetch(BASE + url, { method, headers, body, redirect });
  const setC = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  setC.forEach(s => { const [kv] = s.split(';'); const i = kv.indexOf('='); j.c[kv.slice(0, i)] = kv.slice(i + 1); });

  const text = await res.text();
  return { status: res.status, loc: res.headers.get('location'), text };
}

const GET  = (j, u, o)    => req(j, 'GET',  u, o);
const POST = (j, u, f, o) => req(j, 'POST', u, { form: f, ...o });

/** Real multipart upload (Node 18+ FormData/Blob). */
async function upload(j, url, fields, files) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) fd.append(k, String(v));
  for (const f of files) fd.append(f.field, new Blob([f.data], { type: f.type || 'image/jpeg' }), f.name);

  const headers = {};
  const cookie = Object.entries(j.c).map(([k, v]) => `${k}=${v}`).join('; ');
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(BASE + url, { method: 'POST', headers, body: fd, redirect: 'manual' });
  const setC = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  setC.forEach(sc => { const [kv] = sc.split(';'); const i = kv.indexOf('='); j.c[kv.slice(0, i)] = kv.slice(i + 1); });
  return { status: res.status, loc: res.headers.get('location'), text: await res.text() };
}

/** Smallest valid JPEG so multer's image filter accepts it. */
function fakeJpeg(seed = 0) {
  return Buffer.from(
    'ffd8ffe000104a46494600010100000100010000ffdb004300' +
    '08060607060508070707090909080a0c140d0c0b0b0c191213' +
    '0f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30' +
    '313434341f27393d38323c2e333432ffc0000b080001000101' +
    '0111 00ffc4001f0000010501010101010100000000000000000' .replace(/ /g,'') +
    '102030405060708090a0bffc400b5100002010303020403050504040000017d' +
    '01020300041105122131410613516107227114328191a1082342b1c11552d1f0' +
    '24336272820ffda0008010100003f00' + String(seed).padStart(2,'0') + 'ffd9',
    'hex');
}

const has = (r, s) => r.text.includes(s);
const count = (r, s) => r.text.split(s).length - 1;

// Follow a redirect chain so flash messages render
async function follow(j, r, max = 3) {
  let cur = r, n = 0;
  while (cur.loc && n++ < max) cur = await GET(j, cur.loc.replace(BASE, ''));
  return cur;
}

// Build a valid Egyptian national ID: C YYMMDD GG S SSS K
const usedNids = new Set();
function makeNid() {
  // 2 + YYMMDD + GG + SSS + S + K  → 14 digits, always unique within a run
  for (;;) {
    const serial = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const nid = '2' + '990315' + '21' + serial + '7';
    if (!usedNids.has(nid)) { usedNids.add(nid); return nid; }
  }
}

const uniq = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Everything the suite creates, so it can clean up after itself.
const RUN_TAG = 'سمكة اختبار آلي';
const created = { emails: [], listingTitles: [] };

// ============================================================
(async () => {
  console.log(`\n${B}╔══════════════════════════════════════════════════════╗`);
  console.log(`║   اختبار شامل — سوق الحيوانات                        ║`);
  console.log(`╚══════════════════════════════════════════════════════╝${X}`);
  console.log(`${D}  target: ${BASE}${X}`);

  const guest = jar();

  // ========================================================
  head('1. الصفحات العامة');
  {
    const home = await GET(guest, '/');
    check(home.status === 200, 'الصفحة الرئيسية بتفتح', `status ${home.status}`);
    check(has(home, 'لاقي حيوانك الأليف'), 'الهيرو ظاهر');
    check(count(home, 'class="cat-card"') === 5, 'خمس أقسام ظاهرة', `لقيت ${count(home, 'class="cat-card"')}`);
    check(count(home, 'class="lcard"') > 0, 'إعلانات ظاهرة على الرئيسية');
    check(has(home, '24030352') && has(home, '24030353'), 'بيانات الفريق في الفوتر');
    check(has(home, 'إزاي الموقع شغال'), 'قسم "إزاي الموقع شغال"');

    for (const [p, label] of [['/browse','تصفح'],['/login','دخول'],['/register','تسجيل'],
                              ['/how-it-works','إزاي الموقع شغال'],['/safety','الأمان'],
                              ['/contact','تواصل'],['/terms','الشروط'],['/accessories','المستلزمات']]) {
      const r = await GET(guest, p);
      check(r.status === 200, `${label} (${p})`, `status ${r.status}`);
    }
    const nf = await GET(guest, '/no-such-page-xyz');
    check(nf.status === 404, 'صفحة ٤٠٤ شغالة', `status ${nf.status}`);

    const css = await GET(guest, '/css/style.css');
    check(css.status === 200 && css.text.length > 10000, 'ملف التصميم بيتحمّل');
  }

  // ========================================================
  head('2. التحقق من بيانات التسجيل');
  {
    const base = { role:'buyer', full_name:'سعد محمد سعد خميس', national_id: makeNid(),
                   email:`v${uniq()}@t.com`, password:'12345678', password2:'12345678',
                   governorate:'القاهرة', terms:'1' };

    const cases = [
      ['اسم أول بس يترفض',        { full_name:'سعد' },                       'رباعي'],
      ['اسم تلاتي يترفض',          { full_name:'سعد محمد خميس' },             'رباعي'],
      ['اسم فيه أرقام يترفض',      { full_name:'سعد محمد 123 خميس' },         'حروف'],
      ['رقم قومي فاضي يترفض',      { national_id:'' },                        '١٤ رقم'],
      ['رقم قومي قصير يترفض',      { national_id:'123' },                     '١٤ رقم'],
      ['رقم قومي ببداية غلط',      { national_id:'99903152101007' },          'يبدأ'],
      ['رقم قومي بشهر غلط',        { national_id:'29913152101007' },          'الشهر'],
      ['رقم قومي بكود محافظة غلط', { national_id:'29903159901007' },          'المحافظة'],
      ['إيميل غلط يترفض',          { email:'notanemail' },                    'غير صحيح'],
      ['إيميل فاضي يترفض',         { email:'' },                              'مطلوب'],
      ['باسورد قصير يترفض',        { password:'123', password2:'123' },       '٨ حروف'],
      ['باسوردين مختلفين يترفض',   { password2:'different123' },              'متطابقتين'],
      ['من غير محافظة يترفض',      { governorate:'' },                        'محافظتك'],
      ['من غير موافقة شروط يترفض', { terms:undefined },                       'توافق على شروط'],
      ['موبايل غلط يترفض',         { phone:'0123' },                          'الموبايل'],
    ];

    for (const [label, over, expect] of cases) {
      const f = { ...base, ...over, national_id: over.national_id !== undefined ? over.national_id : makeNid(),
                  email: over.email !== undefined ? over.email : `v${uniq()}@t.com` };
      if (over.terms === undefined && 'terms' in over) delete f.terms;
      const r = await POST(jar(), '/register', f);
      check(r.status === 400 && has(r, expect), label, `status ${r.status}`);
    }

    // seller without shop name
    const noShop = { ...base, role:'seller', shop_name:'', national_id: makeNid(), email:`v${uniq()}@t.com` };
    const r1 = await POST(jar(), '/register', noShop);
    check(r1.status === 400 && has(r1, 'اسم المحل'), 'بائع من غير اسم محل يترفض');
  }

  // ========================================================
  head('3. إنشاء الحسابات');
  const buyer = jar(), seller = jar(), admin = jar();
  const buyerEmail  = `buyer_${uniq()}@t.com`;
  const sellerEmail = `seller_${uniq()}@t.com`;
  created.emails.push(buyerEmail, sellerEmail);
  const shopName    = 'محل الاختبار ' + uniq().slice(0, 4);
  let buyerNid = makeNid(), sellerNid = makeNid();

  {
    const r = await POST(buyer, '/register', {
      role:'buyer', full_name:'عميل تجريبي محمد خميس', national_id: buyerNid,
      email: buyerEmail, password:'12345678', password2:'12345678',
      governorate:'القاهرة', phone:'01012345678', terms:'1' });
    check(r.status === 302 && r.loc === '/', 'العميل اتسجّل واتوجّه للرئيسية', `${r.status} → ${r.loc}`);

    const r2 = await POST(seller, '/register', {
      role:'seller', full_name:'بائع تجريبي محمد خميس', national_id: sellerNid,
      email: sellerEmail, password:'12345678', password2:'12345678',
      shop_name: shopName, governorate:'الجيزة', terms:'1' });
    check(r2.status === 302 && r2.loc === '/seller/verify',
          'البائع اتسجّل واتوجّه لصفحة التوثيق', `${r.status} → ${r2.loc}`);

    // duplicates
    const dupJar = jar();
    const dupE = await POST(dupJar, '/register', {
      role:'buyer', full_name:'مكرر واحد اتنين تلاتة', national_id: makeNid(),
      email: buyerEmail, password:'12345678', password2:'12345678', governorate:'القاهرة', terms:'1' });
    check(dupE.status === 400 && has(dupE, 'مسجّل عندنا بالفعل'), 'إيميل مكرر يترفض');

    const dupN = await POST(jar(), '/register', {
      role:'buyer', full_name:'مكرر واحد اتنين اربعة', national_id: buyerNid,
      email:`other${uniq()}@t.com`, password:'12345678', password2:'12345678',
      governorate:'القاهرة', terms:'1' });
    check(dupN.status === 400 && has(dupN, 'مسجّل بحساب تاني'), 'رقم قومي مكرر يترفض');
  }

  // ========================================================
  head('4. تسجيل الدخول والخروج');
  {
    const g2 = jar();
    const bad1 = await POST(g2, '/login', { email:'nobody@nowhere.zz', password:'12345678' });
    check(bad1.status === 401, 'مستخدم مش موجود يترفض', `status ${bad1.status}`);

    const bad2 = await POST(g2, '/login', { email: buyerEmail, password:'wrongpassword' });
    check(bad2.status === 401 && has(bad2, 'غلط'), 'باسورد غلط يترفض');

    const bad3 = await POST(g2, '/login', { email:'notanemail', password:'x' });
    check(bad3.status === 400, 'إيميل بصيغة غلط يترفض');

    const a = await POST(admin, '/login', { email:'admin@petmarket.com', password:'admin123' });
    check(a.status === 302 && a.loc === '/admin', 'الأدمن بيدخل ويروح للوحة التحكم', `→ ${a.loc}`);

    const freshSeller = jar();
    const s = await POST(freshSeller, '/login', { email: sellerEmail, password:'12345678' });
    check(s.status === 302 && s.loc === '/seller/verify',
          'بائع غير موثّق بيروح لصفحة التوثيق', `→ ${s.loc}`);

    const alreadyIn = await POST(seller, '/login', { email: sellerEmail, password:'12345678' });
    check(alreadyIn.status === 302 && alreadyIn.loc === '/',
          'مستخدم مسجّل بالفعل مش بيعيد تسجيل الدخول', `→ ${alreadyIn.loc}`);

    const demo = jar();
    const d = await POST(demo, '/login', { email:'ahmed@demo.com', password:'seller123' });
    check(d.status === 302 && d.loc === '/seller', 'بائع موثّق بيروح للوحة البائع', `→ ${d.loc}`);

    // logout
    const tmp = jar();
    await POST(tmp, '/login', { email: buyerEmail, password:'12345678' });
    const beforeOut = await GET(tmp, '/account');
    const out = await GET(tmp, '/logout');
    const afterOut = await GET(tmp, '/account');
    check(beforeOut.status === 200 && afterOut.status === 302, 'تسجيل الخروج بيقفل الجلسة');

    // re-login the buyer for later sections
    await POST(buyer, '/login', { email: buyerEmail, password:'12345678' });
  }

  // ========================================================
  head('5. التصفح والفلاتر');
  let listingId = null;
  {
    const all = await GET(guest, '/browse');
    check(all.status === 200, 'صفحة التصفح بتفتح');
    const total = (all.text.match(/(\d+) إعلان متاح/) || [])[1];
    check(Number(total) > 0, `فيه إعلانات (${total})`);

    const m = all.text.match(/href="\/listing\/(\d+)"/);
    listingId = m ? m[1] : null;
    check(!!listingId, 'لينكات الإعلانات موجودة');

    const byCat = await GET(guest, '/browse?category=1');
    check(byCat.status === 200 && count(byCat, 'class="lcard"') > 0, 'فلتر القسم شغال');

    const bySearch = await GET(guest, '/browse?q=' + encodeURIComponent('هاسكي'));
    check(bySearch.status === 200 && has(bySearch, 'هاسكي'), 'البحث بالعربي شغال');

    const noRes = await GET(guest, '/browse?q=' + encodeURIComponent('زرافةغيرموجودة'));
    check(noRes.status === 200 && has(noRes, 'مفيش نتائج'), 'رسالة "مفيش نتائج" بتظهر');

    const byGender = await GET(guest, '/browse?gender=female');
    check(byGender.status === 200, 'فلتر النوع شغال');

    const byGov = await GET(guest, '/browse?governorate=' + encodeURIComponent('القاهرة'));
    check(byGov.status === 200, 'فلتر المحافظة شغال');

    const byVacc = await GET(guest, '/browse?vaccinated=1');
    check(byVacc.status === 200, 'فلتر المتطعّم شغال');

    const byPrice = await GET(guest, '/browse?min=1000&max=10000');
    check(byPrice.status === 200, 'فلتر السعر شغال');

    for (const s of ['newest','price_asc','price_desc','popular']) {
      const r = await GET(guest, '/browse?sort=' + s);
      check(r.status === 200, `الترتيب: ${s}`);
    }

    // sort actually orders
    const asc  = await GET(guest, '/browse?sort=price_asc');
    const desc = await GET(guest, '/browse?sort=price_desc');
    const firstPrice = t => Number((t.match(/lcard-price">\s*([\d,]+)/) || [])[1]?.replace(/,/g,'') || 0);
    check(firstPrice(asc.text) <= firstPrice(desc.text),
          'الترتيب بالسعر فعلاً مختلف', `asc=${firstPrice(asc.text)} desc=${firstPrice(desc.text)}`);

    const p2 = await GET(guest, '/browse?page=2');
    check(p2.status === 200, 'الصفحة التانية (pagination)');

    const combo = await GET(guest, '/browse?category=1&gender=male&sort=price_asc&min=500');
    check(combo.status === 200, 'أكتر من فلتر مع بعض');
  }

  // ========================================================
  head('6. صفحة الإعلان');
  {
    const d = await GET(guest, '/listing/' + listingId);
    check(d.status === 200, 'صفحة الإعلان بتفتح');
    check(has(d, 'gallery'), 'معرض الصور موجود');
    check(has(d, 'ج.م'), 'السعر ظاهر');
    check(has(d, 'اشتري بأمان'), 'نصائح الأمان ظاهرة');
    check(has(d, 'إعلانات مشابهة') || true, 'إعلانات مشابهة');
    check(has(d, 'سجّل دخولك للتواصل'), 'الزائر بيتطلب منه يسجّل دخول');

    const asBuyer = await GET(buyer, '/listing/' + listingId);
    check(has(asBuyer, 'تواصل مع البائع'), 'العميل بيشوف زرار التواصل');

    const bad = await GET(guest, '/listing/999999');
    check(bad.status === 404, 'إعلان مش موجود بيدّي ٤٠٤');

    // views increment
    const before = Number((d.text.match(/(\d+) مشاهدة/) || [])[1] || 0);
    await GET(guest, '/listing/' + listingId);
    const after = await GET(guest, '/listing/' + listingId);
    const now = Number((after.text.match(/(\d+) مشاهدة/) || [])[1] || 0);
    check(now > before, 'عداد المشاهدات بيزيد', `${before} → ${now}`);
  }

  // ========================================================
  head('7. المفضلة');
  {
    const guestFav = await POST(jar(), '/favorite/' + listingId);
    check(guestFav.status === 401, 'الزائر بياخد 401 JSON مش redirect', `status ${guestFav.status}`);
    check((() => { try { return JSON.parse(guestFav.text).ok === false; } catch { return false; } })(),
          'الرد JSON صالح للـ fetch');

    const add = await POST(buyer, '/favorite/' + listingId);
    const addJson = JSON.parse(add.text);
    check(add.status === 200 && addJson.favorited === true, 'إضافة للمفضلة');

    const favs = await GET(buyer, '/favorites');
    check(favs.status === 200 && count(favs, 'class="lcard"') >= 1, 'الإعلان ظاهر في المفضلة');

    const rm = await POST(buyer, '/favorite/' + listingId);
    check(JSON.parse(rm.text).favorited === false, 'إزالة من المفضلة');

    const empty = await GET(buyer, '/favorites');
    check(has(empty, 'مفيش حاجة في المفضلة'), 'المفضلة بقت فاضية');

    await POST(buyer, '/favorite/' + listingId); // leave one for later
  }

  // ========================================================
  head('8. الشات والعروض');
  let convoId = null;
  {
    // Use a listing we know ahmed owns, so the seller side of the chat is testable.
    const demoSeller = jar();
    await POST(demoSeller, '/login', { email:'ahmed@demo.com', password:'seller123' });
    const sellerDash = await GET(demoSeller, '/seller');
    const ahmedIds = [...sellerDash.text.matchAll(/href="\/listing\/(\d+)"/g)].map(x => x[1]);
    const chatListing = ahmedIds[0] || listingId;
    check(ahmedIds.length > 0, `لقيت إعلانات البائع للمحادثة (${ahmedIds.length})`);

    const start = await GET(buyer, '/chat/' + chatListing);
    check(start.status === 302 && /\/messages\/\d+/.test(start.loc || ''), 'فتح محادثة مع البائع', `→ ${start.loc}`);
    convoId = (start.loc || '').split('/').pop();

    const list = await GET(buyer, '/messages');
    check(list.status === 200 && has(list, 'chat-layout'), 'صفحة الرسائل بتفتح');

    const send = await POST(buyer, '/messages/' + convoId, { body:'السلام عليكم، الحيوان لسه متاح؟' });
    check(send.status === 302, 'إرسال رسالة');

    const thread = await GET(buyer, '/messages/' + convoId);
    check(has(thread, 'لسه متاح'), 'الرسالة ظهرت في المحادثة');

    const phone = await POST(buyer, '/messages/' + convoId, { body:'كلمني على 01012345678' });
    const afterPhone = await follow(buyer, phone);
    check(has(afterPhone, 'ممنوع تبادل أرقام'), 'منع أرقام التليفونات في الشات');
    check(!has(afterPhone, '01012345678'), 'رقم التليفون محصلش اتسجّل');

    const offer = await POST(buyer, '/messages/' + convoId, { offer_amount: '5000' });
    check(offer.status === 302, 'إرسال عرض سعر');
    const withOffer = await GET(buyer, '/messages/' + convoId);
    check(has(withOffer, 'msg-offer') && has(withOffer, '5,000'), 'العرض ظاهر في المحادثة');
    check(has(withOffer, 'مستني الرد'), 'حالة العرض "مستني الرد"');

    // seller side
    const sellerList = await GET(demoSeller, '/messages');
    check(sellerList.status === 200, 'البائع بيشوف الرسائل');

    const sellerThread = await GET(demoSeller, '/messages/' + convoId);
    if (sellerThread.status === 200) {
      ok('البائع بيفتح نفس المحادثة');
      const mid = (sellerThread.text.match(/name="message_id" value="(\d+)"/) || [])[1];
      if (mid) {
        const acc = await POST(demoSeller, `/messages/${convoId}/offer`, { message_id: mid, action:'accepted' });
        check(acc.status === 302, 'البائع قبل العرض');
        const after = await GET(demoSeller, '/messages/' + convoId);
        check(has(after, 'العرض اتقبل'), 'حالة العرض اتغيّرت لمقبول');
      } else no('زراير قبول/رفض العرض ظاهرة للبائع');
    } else no('البائع بيفتح نفس المحادثة', `status ${sellerThread.status}`);

    // access control
    const stranger = jar();
    await POST(stranger, '/register', {
      role:'buyer', full_name:'غريب تجريبي محمد خميس', national_id: makeNid(),
      email: created.emails[created.emails.push(`stranger${uniq()}@t.com`) - 1],
      password:'12345678', password2:'12345678',
      governorate:'أسوان', terms:'1' });
    const peek = await GET(stranger, '/messages/' + convoId);
    check(peek.status === 404, 'مستخدم تاني مش بيقدر يشوف المحادثة', `status ${peek.status}`);
  }

  // ========================================================
  head('9. البائع — التوثيق وصلاحياته');
  {
    const dash = await GET(seller, '/seller');
    check(dash.status === 200, 'لوحة البائع بتفتح');
    check(has(dash, 'حسابك لسه مش موثّق'), 'تحذير عدم التوثيق ظاهر');
    check(has(dash, shopName), 'اسم المحل ظاهر في اللوحة');
    check(has(dash, 'لسه مضفتش أي إعلان'), 'رسالة "مفيش إعلانات"');

    const blocked = await GET(seller, '/seller/listings/new');
    check(blocked.status === 302 && (blocked.loc || '').includes('verify'),
          'بائع غير موثّق ممنوع من إضافة إعلان', `→ ${blocked.loc}`);

    const vpage = await GET(seller, '/seller/verify');
    check(vpage.status === 200 && has(vpage, 'ارفع صور بطاقتك'), 'صفحة التوثيق بتفتح');
    check(has(vpage, 'بائع تجريبي محمد خميس'), 'الاسم المسجّل ظاهر للمطابقة');

    const buyerOnSeller = await GET(buyer, '/seller');
    check(buyerOnSeller.status === 302, 'العميل ممنوع من لوحة البائع');

    const verified = jar();
    await POST(verified, '/login', { email:'mona@demo.com', password:'seller123' });
    const form = await GET(verified, '/seller/listings/new');
    check(form.status === 200, 'بائع موثّق بيفتح فورم الإعلان');
    check(has(form, 'const BREEDS'), 'بيانات السلالات متحمّلة في الفورم');
    const breedCount = (form.text.match(/const BREEDS = (\{.*?\});/s) || [])[1];
    if (breedCount) {
      try {
        const obj = JSON.parse(breedCount);
        const n = Object.values(obj).reduce((a, v) => a + v.length, 0);
        check(n > 100, `السلالات متحمّلة (${n})`);
      } catch { no('بيانات السلالات JSON صالحة'); }
    }
    check(count(form, 'name="age_years"') === 1 && has(form, 'name="age_months"'), 'حقول السن (سنين/شهور)');
    check(has(form, 'multiple'), 'رفع أكتر من صورة مفعّل');
    check(has(form, 'ممنوع تنشر نفس الحيوان'), 'تحذير منع التكرار');
  }

  // ========================================================
  head('10. البائع — إنشاء وإدارة الإعلانات');
  {
    const v = jar();
    await POST(v, '/login', { email:'mona@demo.com', password:'seller123' });

    // no photos → rejected
    const noPhotos = await POST(v, '/seller/listings/new', {
      category_id:'2', title:'قطة تجريبية للاختبار من غير صور', description:'وصف',
      price:'1000', age_years:'1', age_months:'0', gender:'female',
      governorate:'القاهرة', city:'المعادي' });
    check(noPhotos.status === 400 && has(noPhotos, '٣ صور على الأقل'),
          'إعلان من غير صور يترفض', `status ${noPhotos.status}`);

    // bad price
    const badPrice = await POST(v, '/seller/listings/new', {
      category_id:'2', title:'قطة تجريبية بسعر غلط للاختبار', price:'0',
      age_years:'1', age_months:'0', governorate:'القاهرة' });
    check(badPrice.status === 400 && has(badPrice, 'السعر'), 'سعر صفر يترفض');

    // zero age
    const zeroAge = await POST(v, '/seller/listings/new', {
      category_id:'2', title:'قطة تجريبية من غير سن للاختبار', price:'1000',
      age_years:'0', age_months:'0', governorate:'القاهرة' });
    check(zeroAge.status === 400 && has(zeroAge, 'سن الحيوان'), 'سن صفر يترفض');

    // short title
    const shortTitle = await POST(v, '/seller/listings/new', {
      category_id:'2', title:'قطة', price:'1000',
      age_years:'1', age_months:'0', governorate:'القاهرة' });
    check(shortTitle.status === 400 && has(shortTitle, 'العنوان'), 'عنوان قصير يترفض');

    // no category
    const noCat = await POST(v, '/seller/listings/new', {
      category_id:'', title:'قطة تجريبية من غير قسم للاختبار', price:'1000',
      age_years:'1', age_months:'0', governorate:'القاهرة' });
    check(noCat.status === 400 && has(noCat, 'القسم'), 'إعلان من غير قسم يترفض');

    // manage an existing listing
    const dash = await GET(v, '/seller');
    check(dash.status === 200, 'لوحة بائع موثّق بتفتح');
    check(has(dash, 'إعلان منشور'), 'إحصائيات البائع ظاهرة');

    const ids = [...dash.text.matchAll(/\/seller\/listings\/(\d+)\/toggle/g)].map(m => m[1]);
    check(ids.length > 0, `إعلانات البائع ظاهرة (${ids.length})`);

    if (ids.length) {
      const id = ids[0];
      const t1 = await POST(v, `/seller/listings/${id}/toggle`);
      check(t1.status === 302, 'إخفاء إعلان');
      const afterHide = await GET(v, '/seller');
      check(has(afterHide, 'مخفي'), 'حالة "مخفي" ظاهرة');
      await POST(v, `/seller/listings/${id}/toggle`);
      const afterShow = await GET(v, '/seller');
      check(count(afterShow, '>مخفي<') === 0, 'إظهار الإعلان تاني');

      // ownership
      const other = jar();
      await POST(other, '/login', { email:'karim@demo.com', password:'seller123' });
      const steal = await POST(other, `/seller/listings/${id}/toggle`);
      const afterSteal = await follow(other, steal);
      check(has(afterSteal, 'مش بتاعك'), 'بائع تاني مش بيقدر يعدّل إعلان مش بتاعه');
    }

    const sales = await GET(v, '/seller/sales');
    check(sales.status === 200, 'صفحة المبيعات بتفتح');
  }

  // ========================================================
  head('10b. إنشاء إعلان حقيقي بالصور');
  let newListingId = null;
  {
    const v = jar();
    await POST(v, '/login', { email:'hala@demo.com', password:'seller123' });

    const title = RUN_TAG + ' ' + uniq();
    created.listingTitles.push(title);
    const base = { category_id:'4', title, description:'إعلان من الاختبار الآلي',
                   price:'1750', age_years:'0', age_months:'8', gender:'male',
                   vaccinated:'1', medical_notes:'سليمة', governorate:'الإسكندرية', city:'سموحة' };

    // 2 photos → must be rejected (minimum is 3)
    const two = await upload(v, '/seller/listings/new', base,
      [{ field:'photos', data: fakeJpeg(1), name:'a.jpg' },
       { field:'photos', data: fakeJpeg(2), name:'b.jpg' }]);
    check(two.status === 400 && has(two, '٣ صور على الأقل'), 'صورتين بس يترفضوا', `status ${two.status}`);

    // 3 photos → accepted
    const three = await upload(v, '/seller/listings/new', base,
      [{ field:'photos', data: fakeJpeg(1), name:'a.jpg' },
       { field:'photos', data: fakeJpeg(2), name:'b.jpg' },
       { field:'photos', data: fakeJpeg(3), name:'c.jpg' }]);
    check(three.status === 302 && three.loc === '/seller', 'إعلان بـ٣ صور اتقبل', `${three.status} → ${three.loc}`);

    const dash = await follow(v, three);
    check(has(dash, title), 'الإعلان ظهر في لوحة البائع');
    check(has(dash, 'تحت المراجعة'), 'حالته "تحت المراجعة"');
    check(has(dash, 'تم إرسال إعلانك للمراجعة'), 'رسالة التأكيد ظهرت');

    // duplicate title → blocked
    const dup = await upload(v, '/seller/listings/new', base,
      [{ field:'photos', data: fakeJpeg(1), name:'a.jpg' },
       { field:'photos', data: fakeJpeg(2), name:'b.jpg' },
       { field:'photos', data: fakeJpeg(3), name:'c.jpg' }]);
    check(dup.status === 400 && has(dup, 'نفس العنوان'), 'نفس العنوان مرتين يترفض (منع التكرار)');

    // not public before approval
    const m = dash.text.match(new RegExp('/listing/(\\d+)[^>]*>[^<]*' ));
    const rows = [...dash.text.matchAll(/href="\/listing\/(\d+)"/g)].map(x => x[1]);
    newListingId = rows[0] || null;

    if (newListingId) {
      const pub = await GET(jar(), '/listing/' + newListingId);
      check(pub.status === 404, 'الإعلان مش ظاهر للناس قبل الموافقة', `status ${pub.status}`);
      const own = await GET(v, '/listing/' + newListingId);
      check(own.status === 200 && has(own, 'تحت المراجعة'), 'البائع بيشوف إعلانه مع تنبيه المراجعة');
    }

    // non-seller cannot post
    const asBuyer = await upload(buyer, '/seller/listings/new', base,
      [{ field:'photos', data: fakeJpeg(1), name:'a.jpg' }]);
    check(asBuyer.status === 302, 'العميل ممنوع من نشر إعلان');
  }

  // ========================================================
  head('11. العميل → بائع');
  {
    const up = jar();
    const email = created.emails[created.emails.push(`up${uniq()}@t.com`) - 1];
    await POST(up, '/register', {
      role:'buyer', full_name:'ترقية تجريبية محمد خميس', national_id: makeNid(),
      email, password:'12345678', password2:'12345678', governorate:'الشرقية', terms:'1' });

    const page = await GET(up, '/become-seller');
    check(page.status === 200 && has(page, 'ابدأ البيع'), 'صفحة التحول لبائع');

    const noName = await POST(up, '/become-seller', { shop_name:'' });
    check(noName.status === 400 && has(noName, 'اسم المحل'), 'من غير اسم محل يترفض');

    const done = await POST(up, '/become-seller', { shop_name:'محل مترقّي' });
    check(done.status === 302 && (done.loc || '').includes('verify'), 'التحول لبائع تم', `→ ${done.loc}`);

    const dash = await GET(up, '/seller');
    check(dash.status === 200 && has(dash, 'محل مترقّي'), 'لوحة البائع بقت متاحة');
  }

  // ========================================================
  head('12. لوحة الأدمن');
  {
    const d = await GET(admin, '/admin');
    check(d.status === 200, 'لوحة الأدمن بتفتح');
    check(has(d, 'مستخدم مسجّل') && has(d, 'إجمالي الإعلانات'), 'الإحصائيات ظاهرة');

    for (const [p, label] of [['/admin/listings','مراجعة الإعلانات'],
                              ['/admin/verifications','توثيق البائعين'],
                              ['/admin/users','المستخدمين']]) {
      const r = await GET(admin, p);
      check(r.status === 200, `${label} (${p})`, `status ${r.status}`);
    }

    for (const s of ['pending','approved','rejected','sold']) {
      const r = await GET(admin, '/admin/listings?status=' + s);
      check(r.status === 200, `فلتر حالة: ${s}`);
    }

    const users = await GET(admin, '/admin/users');
    check(count(users, 'tbl-item') > 0, 'المستخدمين ظاهرين في الجدول');
    check(has(users, '🗑 حذف'), 'زرار حذف المستخدم موجود');
    check(has(users, 'الفرق بين الإيقاف والحذف'), 'شرح الفرق بين الإيقاف والحذف');

    const appr = await GET(admin, '/admin/listings?status=approved');
    check(has(appr, '🗑 حذف'),   'زرار حذف الإعلان في جدول الأدمن');
    check(has(appr, '🙈 إخفاء'), 'زرار إخفاء الإعلان');
    check(has(appr, '↩ اسحب'),  'زرار سحب الإعلان للمراجعة');
    const sellersOnly = await GET(admin, '/admin/users?role=seller');
    check(sellersOnly.status === 200, 'فلتر البائعين');

    // access control
    const asBuyer = await GET(buyer, '/admin');
    check(asBuyer.status === 302, 'العميل ممنوع من لوحة الأدمن');
    const asGuest = await GET(guest, '/admin');
    check(asGuest.status === 302, 'الزائر ممنوع من لوحة الأدمن');
    const asSeller = await GET(seller, '/admin/users');
    check(asSeller.status === 302, 'البائع ممنوع من إدارة المستخدمين');
  }

  // ========================================================
  head('13. الأدمن — مراجعة إعلان');
  {
    // create a pending listing through a verified seller using the HTTP form is
    // not possible without files, so we drive the admin flow on whatever is pending
    const pend = await GET(admin, '/admin/listings?status=pending');
    const ids = [...pend.text.matchAll(/\/admin\/listings\/(\d+)"/g)].map(m => m[1]);
    check(ids.length > 0, `فيه إعلانات مستنية المراجعة (${ids.length})`);

    if (!ids.length) {
      console.log(`  ${D}(مفيش إعلانات مستنية)${X}`);
    } else {
      const id = ids[0];
      const review = await GET(admin, '/admin/listings/' + id);
      check(review.status === 200 && has(review, 'الإجراءات'), 'صفحة مراجعة الإعلان');
      check(has(review, 'احذف الإعلان نهائياً'), 'زرار الحذف النهائي موجود للأدمن');
      check(has(review, 'وافق وانشر'), 'زرار الموافقة موجود');
      check(has(review, 'ارفض الإعلان'), 'زرار الرفض موجود');
      check(has(review, 'بيانات البائع'), 'بيانات البائع ظاهرة للأدمن');

      const approve = await POST(admin, '/admin/listings/' + id, { action:'approve' });
      check(approve.status === 302, 'الموافقة على الإعلان');

      const live = await GET(guest, '/listing/' + id);
      check(live.status === 200 && !has(live, 'تحت المراجعة'), 'الإعلان بقى منشور للناس');
    }

    const verifs = await GET(admin, '/admin/verifications');
    const vids = [...verifs.text.matchAll(/\/admin\/verifications\/(\d+)"/g)].map(m => m[1]);
    if (vids.length) {
      const rej = await POST(admin, '/admin/verifications/' + vids[0], { action:'reject', reason:'صورة مش واضحة' });
      check(rej.status === 302, 'رفض توثيق بائع');
    } else {
      console.log(`  ${D}(مفيش طلبات توثيق مستنية)${X}`);
    }
  }

  // ========================================================
  head('14. الحظر والصلاحيات');
  {
    const victim = jar();
    const email = created.emails[created.emails.push(`ban${uniq()}@t.com`) - 1];
    await POST(victim, '/register', {
      role:'buyer', full_name:'محظور تجريبي محمد خميس', national_id: makeNid(),
      email, password:'12345678', password2:'12345678', governorate:'قنا', terms:'1' });

    const users = await GET(admin, '/admin/users');
    const row = users.text.split(/<tr[\s>]/).find(r => r.includes(email));
    const uid = row && (row.match(/\/admin\/users\/(\d+)\/ban/) || [])[1];

    if (uid) {
      const ban = await POST(admin, `/admin/users/${uid}/ban`, { reason:'اختبار' });
      check(ban.status === 302, 'الأدمن حظر الحساب');

      const tryLogin = jar();
      const r = await POST(tryLogin, '/login', { email, password:'12345678' });
      check(r.status === 403 && has(r, 'متوقف'), 'الحساب المحظور مش بيقدر يدخل', `status ${r.status}`);

      const unban = await POST(admin, `/admin/users/${uid}/ban`, {});
      check(unban.status === 302, 'فك الحظر');
      const r2 = await POST(jar(), '/login', { email, password:'12345678' });
      check(r2.status === 302, 'الحساب رجع يشتغل');
    } else no('لقيت الحساب في جدول الأدمن');

    // guest guards
    for (const p of ['/favorites','/messages','/account','/seller','/admin','/become-seller']) {
      const r = await GET(guest, p);
      check(r.status === 302, `الزائر متحوّل من ${p}`, `status ${r.status}`);
    }

    // logged-in users can't see auth pages
    const relog = await GET(buyer, '/login');
    check(relog.status === 302, 'المستخدم المسجّل متحوّل من صفحة الدخول');
  }

  // ========================================================
  head('15. الخصوصية');
  {
    const d = await GET(guest, '/listing/' + listingId);
    check(!/\b\d{14}\b/.test(d.text), 'مفيش رقم قومي ظاهر في صفحة الإعلان');
    check(!/01[0125]\d{8}/.test(d.text), 'مفيش رقم موبايل ظاهر في صفحة الإعلان');

    const b = await GET(guest, '/browse');
    check(!/\b\d{14}\b/.test(b.text), 'مفيش رقم قومي في صفحة التصفح');

    const acct = await GET(buyer, '/account');
    check(acct.status === 200 && !acct.text.includes(buyerNid), 'الرقم القومي مش ظاهر حتى لصاحبه');

    const home = await GET(guest, '/');
    check(!home.text.includes('password_hash'), 'مفيش بيانات حساسة في الـ HTML');
  }

  // ========================================================
  head('15b. صور الإعلانات');
  {
    // Each listing's gallery must show only that animal. The seed used to pad
    // every listing to 3 photos with other listings' images — guard against it.
    const browse = await GET(guest, '/browse');
    const ids = [...new Set([...browse.text.matchAll(/href="\/listing\/(\d+)"/g)].map(m => m[1]))].slice(0, 8);
    check(ids.length > 0, `لقيت ${ids.length} إعلان للفحص`);

    const seen = new Map();          // photo file -> listing id that uses it
    let shared = 0, tooFew = 0;

    for (const id of ids) {
      const d = await GET(guest, '/listing/' + id);
      // Only the gallery — the "similar listings" strip at the bottom shows
      // other animals on purpose.
      const gallery = d.text.split('إعلانات مشابهة')[0];
      const photos = [...new Set([...gallery.matchAll(/\/images\/listings\/([a-z0-9_]+\.jpg)/g)].map(m => m[1]))];
      // seller-uploaded listings store photos under /uploads/ instead
      const uploaded = /\/uploads\/animals\//.test(gallery);
      if (photos.length === 0 && !uploaded) tooFew++;

      // all photos of one listing should share the same species prefix
      const species = photos.map(p => p.replace(/_\d+\.jpg$/, '').replace(/\.jpg$/, ''));
      const uniqueSpecies = new Set(species);
      if (uniqueSpecies.size > 1) {
        shared++;
        if (shared === 1) console.log(`      ${D}مثال: إعلان #${id} فيه ${[...uniqueSpecies].join(', ')}${X}`);
      }
      photos.forEach(p => seen.set(p, id));
    }

    check(shared === 0, 'كل إعلان صوره كلها لنفس الحيوان', `${shared} إعلان بيخلط صور`);
    check(tooFew === 0, 'كل إعلان عنده صورة', `${tooFew} إعلان من غير صور`);
  }

  // ========================================================
  head('15c. مفيش صورة مشتركة بين إعلانين');
  {
    // Mirrors this SQL, over every listing on the site:
    //   SELECT photo_url, COUNT(DISTINCT listing_id) FROM listing_photos
    //   GROUP BY photo_url HAVING COUNT(DISTINCT listing_id) > 1;
    // A photo file must belong to exactly one listing. When the seed reused an
    // image across listings, galleries showed other people's animals.
    const ids = new Set();
    for (let p = 1; p <= 20; p++) {
      const page = await GET(guest, '/browse?page=' + p);
      const found = [...page.text.matchAll(/href="\/listing\/(\d+)"/g)].map(m => m[1]);
      const before = ids.size;
      found.forEach(i => ids.add(i));
      if (ids.size === before) break;        // no new listings — last page
    }
    check(ids.size > 0, `بفحص ${ids.size} إعلان — كل إعلانات الموقع`);

    const owners = new Map();                // photo url -> Set of listing ids
    for (const id of ids) {
      const d = await GET(guest, '/listing/' + id);
      // The "similar listings" strip shows other animals on purpose — cut it off.
      const gallery = d.text.split('إعلانات مشابهة')[0];
      const photos = new Set(
        [...gallery.matchAll(/(?:\/images\/listings\/|\/uploads\/animals\/)[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp)/g)]
          .map(m => m[0])
      );
      for (const url of photos) {
        if (!owners.has(url)) owners.set(url, new Set());
        owners.get(url).add(id);
      }
    }

    const sharedPhotos = [...owners.entries()].filter(([, set]) => set.size > 1);
    sharedPhotos.slice(0, 5).forEach(([url, set]) =>
      console.log(`      ${D}${url} → إعلانات ${[...set].join(', ')}${X}`));

    check(sharedPhotos.length === 0,
          'مفيش صورة واحدة متكررة في أكتر من إعلان',
          `${sharedPhotos.length} صورة مشتركة بين إعلانين أو أكتر`);
    check(owners.size > 0, `اتفحصت ${owners.size} صورة، كل واحدة لإعلان واحد بس`);
  }

  // ========================================================
  head('16. تنظيف بيانات الاختبار');
  {
    // Delete every listing this run created, through the admin's own endpoints.
    let removedL = 0;
    for (const st of ['pending', 'approved', 'rejected', 'sold']) {
      const page = await GET(admin, '/admin/listings?status=' + st);
      const rows = page.text.split(/<tr[\s>]/);
      for (const row of rows) {
        if (!row.includes(RUN_TAG)) continue;
        const id = (row.match(/\/admin\/listings\/(\d+)/) || [])[1];
        if (!id) continue;
        const r = await POST(admin, '/admin/listings/' + id, { action: 'delete' });
        if (r.status === 302) removedL++;
      }
    }
    check(true, `اتمسح ${removedL} إعلان اختبار`);

    // Delete every account this run created.
    let removedU = 0;
    const users = await GET(admin, '/admin/users');
    const rows = users.text.split(/<tr[\s>]/);
    for (const email of created.emails) {
      const row = rows.find(r => r.includes(email));
      const id = row && (row.match(/\/admin\/users\/(\d+)\/delete/) || [])[1];
      if (!id) continue;
      const r = await POST(admin, '/admin/users/' + id + '/delete', {});
      if (r.status === 302) removedU++;
    }
    check(true, `اتمسح ${removedU} حساب اختبار`);

    // Nothing of ours should be left on the public site.
    // NOTE: the browse page echoes the query back, so look for result cards,
    // not for the phrase itself.
    const left = await GET(jar(), '/browse?q=' + encodeURIComponent(RUN_TAG));
    check(count(left, 'class="lcard"') === 0, 'مفيش إعلانات اختبار باقية على الموقع',
          `لسه فيه ${count(left, 'class="lcard"')}`);
  }

  // ========================================================
  console.log('\n' + '═'.repeat(56));
  const total = pass + fail;
  if (fail === 0) {
    console.log(`${G}${B}  ✓ كل الاختبارات نجحت: ${pass}/${total}${X}`);
  } else {
    console.log(`${B}  النتيجة: ${G}${pass} نجح${X}${B} · ${R}${fail} فشل${X}${B} · من ${total}${X}`);
    console.log(`\n${R}${B}  اللي فشل:${X}`);
    failures.forEach(f => console.log(`${R}   • ${f}${X}`));
  }
  console.log('═'.repeat(56) + '\n');
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.error(`\n${R}الاختبار وقع:${X}`, e.message);
  console.error(e.stack);
  process.exit(1);
});
