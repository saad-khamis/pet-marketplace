// ============================================================
// Validation helpers — Pet Marketplace
// ============================================================

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية', 'الدقهلية',
  'البحيرة', 'الغربية', 'المنوفية', 'كفر الشيخ', 'دمياط', 'بورسعيد',
  'الإسماعيلية', 'السويس', 'شمال سيناء', 'جنوب سيناء', 'بني سويف',
  'الفيوم', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان',
  'البحر الأحمر', 'الوادي الجديد', 'مطروح'
];

function sanitize(str) {
  return typeof str === 'string' ? str.trim().replace(/\s+/g, ' ') : '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(String(email || '').trim());
}

/**
 * Egyptian national ID: exactly 14 digits.
 * Format: C YY MM DD GG S SSS K
 *   C  = century (2 = 1900s, 3 = 2000s)
 *   YYMMDD = birth date
 *   GG = governorate code
 */
function validateNationalId(id) {
  const v = String(id || '').replace(/\D/g, '');
  if (v.length !== 14) return { ok: false, msg: 'الرقم القومي لازم يكون ١٤ رقم بالظبط' };

  const century = v[0];
  if (century !== '2' && century !== '3') {
    return { ok: false, msg: 'الرقم القومي غير صحيح — لازم يبدأ بـ ٢ أو ٣' };
  }

  const year  = parseInt(v.slice(1, 3), 10);
  const month = parseInt(v.slice(3, 5), 10);
  const day   = parseInt(v.slice(5, 7), 10);

  if (month < 1 || month > 12) return { ok: false, msg: 'الرقم القومي غير صحيح — الشهر غلط' };
  if (day   < 1 || day   > 31) return { ok: false, msg: 'الرقم القومي غير صحيح — اليوم غلط' };

  const fullYear = (century === '2' ? 1900 : 2000) + year;
  const birth = new Date(fullYear, month - 1, day);
  if (birth.getMonth() !== month - 1 || birth.getDate() !== day) {
    return { ok: false, msg: 'الرقم القومي غير صحيح — تاريخ الميلاد مش موجود' };
  }

  // Must be 18+
  const age = (Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (age < 18) return { ok: false, msg: 'لازم تكون ١٨ سنة أو أكتر علشان تستخدم الموقع' };

  const govCode = v.slice(7, 9);
  const validGovCodes = ['01','02','03','04','11','12','13','14','15','16','17','18','19',
                         '21','22','23','24','25','26','27','28','29','31','32','33','34','35','88'];
  if (!validGovCodes.includes(govCode)) {
    return { ok: false, msg: 'الرقم القومي غير صحيح — كود المحافظة غلط' };
  }

  return { ok: true, value: v };
}

/**
 * Full name as written on the national ID: at least 4 words, Arabic or Latin letters.
 */
function validateFullName(name) {
  const v = sanitize(name);
  if (!v) return { ok: false, msg: 'الاسم الكامل مطلوب' };

  const words = v.split(' ').filter(w => w.length > 0);
  if (words.length < 4) {
    return { ok: false, msg: 'لازم تكتب اسمك رباعي بالظبط زي ما هو في البطاقة (٤ أسماء على الأقل)' };
  }
  if (words.some(w => w.length < 2)) {
    return { ok: false, msg: 'في اسم قصير جداً — اكتب الاسم كامل زي البطاقة' };
  }
  if (!/^[؀-ۿ\s a-zA-Z'-]+$/.test(v)) {
    return { ok: false, msg: 'الاسم لازم يكون حروف بس — من غير أرقام أو رموز' };
  }
  if (v.length > 200) return { ok: false, msg: 'الاسم طويل جداً' };

  return { ok: true, value: v };
}

function validatePassword(pw) {
  const v = String(pw || '');
  if (v.length < 8) return { ok: false, msg: 'كلمة المرور لازم تكون ٨ حروف على الأقل' };
  if (v.length > 72) return { ok: false, msg: 'كلمة المرور طويلة جداً' };
  return { ok: true, value: v };
}

function validatePhone(phone) {
  const v = String(phone || '').replace(/\D/g, '');
  if (!v) return { ok: true, value: null };          // optional
  if (!/^01[0125]\d{8}$/.test(v)) {
    return { ok: false, msg: 'رقم الموبايل غير صحيح — لازم يبدأ بـ 010 أو 011 أو 012 أو 015' };
  }
  return { ok: true, value: v };
}

function validateShopName(name) {
  const v = sanitize(name);
  if (!v) return { ok: false, msg: 'اسم المحل أو اسم الشهرة مطلوب للبائعين' };
  if (v.length < 3)   return { ok: false, msg: 'اسم المحل قصير جداً' };
  if (v.length > 120) return { ok: false, msg: 'اسم المحل طويل جداً' };
  return { ok: true, value: v };
}

function validatePrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n) || n <= 0) return { ok: false, msg: 'السعر لازم يكون رقم أكبر من صفر' };
  if (n > 9999999) return { ok: false, msg: 'السعر كبير جداً' };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

function toInt(v, def = 0) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

module.exports = {
  GOVERNORATES,
  sanitize,
  isValidEmail,
  validateNationalId,
  validateFullName,
  validatePassword,
  validatePhone,
  validateShopName,
  validatePrice,
  toInt
};
