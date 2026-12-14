// ============================================================
// Pet Marketplace — database seed
// Categories · 150+ breeds · admin · demo sellers & listings
// ============================================================

const pool = require('./database');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// ------------------------------------------------------------
// CATEGORIES
// ------------------------------------------------------------
const CATEGORIES = [
  ['dogs',     'Dogs',     'كلاب',  '🐕', '/images/categories/dogs.jpg',     1],
  ['cats',     'Cats',     'قطط',   '🐈', '/images/categories/cats.jpg',     2],
  ['birds',    'Birds',    'طيور',  '🐦', '/images/categories/birds.jpg',    3],
  ['fish',     'Fish',     'أسماك', '🐟', '/images/categories/fish.jpg',     4],
  ['reptiles', 'Reptiles', 'زواحف', '🦎', '/images/categories/reptiles.jpg', 5],
];

// ------------------------------------------------------------
// BREEDS — researched names with Arabic equivalents
// ------------------------------------------------------------
const BREEDS = {
  dogs: [
    ['German Shepherd','جيرمن شيبرد'], ['Golden Retriever','جولدن ريتريفر'],
    ['Labrador Retriever','لابرادور ريتريفر'], ['Rottweiler','روت وايلر'],
    ['Siberian Husky','هاسكي سيبيري'], ['Alaskan Malamute','مالاموت ألاسكي'],
    ['Pit Bull Terrier','بيتبول تيرير'], ['American Bully','أمريكان بولي'],
    ['English Bulldog','بولدوج إنجليزي'], ['French Bulldog','بولدوج فرنسي'],
    ['Pomeranian','بوميرانيان'], ['Chihuahua','تشيواوا'],
    ['Yorkshire Terrier','يوركشاير تيرير'], ['Maltese','مالتيز'],
    ['Shih Tzu','شيه تزو'], ['Poodle','بودل'], ['Toy Poodle','تويبودل'],
    ['Doberman Pinscher','دوبرمان'], ['Boxer','بوكسر'], ['Dalmatian','دالميشن'],
    ['Great Dane','جريت دان'], ['Saint Bernard','سانت برنارد'],
    ['Cane Corso','كين كورسو'], ['Belgian Malinois','مالينوا بلجيكي'],
    ['Border Collie','بوردر كولي'], ['Beagle','بيجل'], ['Cocker Spaniel','كوكر سبانيل'],
    ['Dachshund','داكتسهوند'], ['Jack Russell Terrier','جاك راسل تيرير'],
    ['Shiba Inu','شيبا إينو'], ['Akita','أكيتا'], ['Chow Chow','تشاو تشاو'],
    ['Samoyed','ساموييد'], ['Pug','بج'], ['Bichon Frise','بيشون فريزيه'],
    ['Basenji','باسنجي'], ['Saluki','سلوقي'], ['Pharaoh Hound','كلب الفرعون'],
    ['Egyptian Baladi Dog','كلب بلدي مصري'], ['Griffon','جريفون'],
    ['Caucasian Shepherd','قوقازي'], ['Anatolian Shepherd','راعي أناضولي'],
    ['Mixed Breed','خليط / مكس'],
  ],
  cats: [
    ['Egyptian Mau','ماو مصري'], ['Baladi Cat','قط بلدي'],
    ['Persian','شيرازي (فارسي)'], ['Himalayan','هيمالايا'],
    ['Siamese','سيامي'], ['Maine Coon','ماين كون'],
    ['British Shorthair','بريتيش شورت هير'], ['British Longhair','بريتيش لونج هير'],
    ['Scottish Fold','سكوتش فولد'], ['Scottish Straight','سكوتش ستريت'],
    ['Bengal','بنغالي'], ['Ragdoll','راج دول'],
    ['Abyssinian','حبشي (أبيسيني)'], ['Sphynx','سفينكس (أبو جلد)'],
    ['Russian Blue','روسي أزرق'], ['Turkish Angora','أنجورا تركي'],
    ['Turkish Van','فان تركي'], ['Norwegian Forest','غابات نرويجي'],
    ['Exotic Shorthair','إكزوتيك شورت هير'], ['Chinchilla Persian','شنشيلا'],
    ['American Shorthair','أمريكان شورت هير'], ['Burmese','بورمي'],
    ['Bombay','بومباي'], ['Devon Rex','ديفون ركس'], ['Cornish Rex','كورنيش ركس'],
    ['Savannah','سافانا'], ['Munchkin','مونشكن'], ['Birman','بيرمان'],
    ['Oriental Shorthair','أورينتال شورت هير'], ['Somali','صومالي'],
    ['Mixed Breed','خليط / مكس'],
  ],
  birds: [
    ['African Grey Parrot','ببغاء أفريقي رمادي'], ['Amazon Parrot','ببغاء أمازون'],
    ['Macaw','ببغاء مكاو'], ['Cockatoo','كوكاتو'], ['Cockatiel','كوكاتيل'],
    ['Budgerigar','بادجي (بدرة)'], ['Lovebird','طيور الحب'],
    ['Ringneck Parakeet','درة هندي'], ['Alexandrine Parakeet','درة إسكندراني'],
    ['Senegal Parrot','ببغاء سنغالي'], ['Caique','كايك'], ['Conure','كونيور'],
    ['Lorikeet','لوريكيت'], ['Quaker Parrot','كويكر'],
    ['Canary','كناري'], ['Goldfinch','حسون'], ['Zebra Finch','زيبرا فينش'],
    ['Java Sparrow','جاوا'], ['Bengalese Finch','بنغالي'],
    ['Gouldian Finch','جولديان فينش'],
    ['Homing Pigeon','حمام زاجل'], ['Fantail Pigeon','حمام مروحي'],
    ['King Pigeon','حمام كينج'], ['Egyptian Swift','حمام مصري سويفت'],
    ['Bulbul','بلبل'], ['Mynah','مينا'], ['Peacock','طاووس'],
    ['Quail','سمان'], ['Ostrich','نعام'], ['Turkey','رومي'],
  ],
  fish: [
    ['Betta (Siamese Fighting Fish)','بيتا (سيامي مقاتل)'],
    ['Goldfish','جولد فيش (سمكة ذهبية)'], ['Oranda Goldfish','أوراندا'],
    ['Koi Carp','كوي'], ['Guppy','جوبي'], ['Molly','مولي'],
    ['Platy','بلاتي'], ['Swordtail','سيف الذيل'],
    ['Neon Tetra','نيون تيترا'], ['Cardinal Tetra','كاردينال تيترا'],
    ['Angelfish','إنجل فيش (ملائكي)'], ['Discus','ديسكس'],
    ['Oscar','أوسكار'], ['Flowerhorn','فلاور هورن'],
    ['Parrot Cichlid','بلطي ببغاء'], ['African Cichlid','سيكليد أفريقي'],
    ['Clownfish','سمكة المهرج'], ['Blue Tang','بلو تانج'],
    ['Lionfish','سمكة الأسد'], ['Mandarin Fish','ماندارين'],
    ['Corydoras Catfish','كوريدوراس'], ['Plecostomus','بليكو (مكنسة)'],
    ['Zebra Danio','زيبرا دانيو'], ['Gourami','جورامي'],
    ['Rainbow Shark','قرش قوس قزح'], ['Arowana','أروانا'],
    ['Cherry Shrimp','جمبري شيري'], ['Amano Shrimp','جمبري أمانو'],
    ['Apple Snail','قوقع تفاحي'], ['Red Eared Slider','سلحفاة مائية برازيلي'],
  ],
  reptiles: [
    ['Leopard Gecko','أبو بريص ليوبارد'], ['Crested Gecko','جيكو مكلل'],
    ['Tokay Gecko','جيكو توكاي'], ['Fat-Tailed Gecko','جيكو سمين الذيل'],
    ['Bearded Dragon','تنين ملتحي'], ['Green Iguana','إغوانا خضراء'],
    ['Veiled Chameleon','حرباء يمنية'], ['Panther Chameleon','حرباء النمر'],
    ['Blue Tongue Skink','سقنقور أزرق اللسان'], ['Uromastyx','ضب'],
    ['Monitor Lizard','ورل'], ['Anole','أنول'],
    ['Corn Snake','ثعبان الذرة'], ['Ball Python','بايثون كروي'],
    ['Boa Constrictor','بوا'], ['King Snake','ثعبان الملك'],
    ['Milk Snake','ثعبان الحليب'], ['Garter Snake','ثعبان الرباط'],
    ['Egyptian Tortoise','سلحفاة مصرية'], ['Sulcata Tortoise','سلحفاة سولكاتا'],
    ['Greek Tortoise','سلحفاة يونانية'], ['Russian Tortoise','سلحفاة روسية'],
    ['Hermann Tortoise','سلحفاة هيرمان'], ['Red Eared Slider','سلحفاة برازيلي'],
  ],
};

// ------------------------------------------------------------
// DEMO SELLERS
// ------------------------------------------------------------
const SELLERS = [
  { full_name:'أحمد محمود عبد الله حسن', national_id:'29005121201567',
    email:'ahmed@demo.com', shop_name:'بيت الكلاب — القاهرة', governorate:'القاهرة' },
  { full_name:'منى سعيد إبراهيم فتحي',   national_id:'29207030102345',
    email:'mona@demo.com', shop_name:'عالم القطط',           governorate:'الجيزة' },
  { full_name:'كريم وليد مصطفى سليم',    national_id:'29401152103456',
    email:'karim@demo.com', shop_name:'مزرعة الطيور',        governorate:'الشرقية' },
  { full_name:'هالة ناصر أحمد زكي',      national_id:'29508220304567',
    email:'hala@demo.com', shop_name:'أكواريوم النيل',       governorate:'الإسكندرية' },
  { full_name:'يوسف طارق سامي عادل',     national_id:'29611100405678',
    email:'youssef@demo.com', shop_name:'عالم الزواحف',      governorate:'القليوبية' },
];

// ------------------------------------------------------------
// DEMO LISTINGS  [catSlug, breedNameEn, title, price, yrs, mos, gender, vacc, gov, city, photos[], desc]
// ------------------------------------------------------------
const LISTINGS = [
  ['dogs','German Shepherd','جرو جيرمن شيبرد لونج هير عمره ٤ شهور متطعّم بالكامل',8500,0,4,'male',1,'القاهرة','مدينة نصر',
    ['dog_gsd'],
    'جرو جيرمن شيبرد أصلي لونج هير، الأب والأم موجودين ويمكن معاينتهم.\nمتطعّم بالكامل وعنده كارنيه تطعيمات.\nاجتماعي جداً ومتعود على الأطفال.'],
  ['dogs','Golden Retriever','جولدن ريتريفر أنثى سنة ونص هادية جداً',12000,1,6,'female',1,'الجيزة','الدقي',
    ['dog_golden'],
    'أنثى جولدن ريتريفر بلون ذهبي فاتح، هادية جداً ومدربة على الأوامر الأساسية.\nمتطعّمة بالكامل وخالية من أي أمراض.'],
  ['dogs','Siberian Husky','هاسكي سيبيري عيون زرقا عمره ٦ شهور',15000,0,6,'male',1,'القاهرة','التجمع الخامس',
    ['dog_husky'],
    'هاسكي سيبيري أصلي بعيون زرقا، شعر كثيف ونظيف.\nمتطعّم ومتعود على الحمام.\nنشيط جداً ومحتاج مساحة للجري.'],
  ['dogs','Labrador Retriever','لابرادور أسود عمره سنتين مدرب',9000,2,0,'male',1,'الشرقية','العاشر من رمضان',
    ['dog_lab'],
    'لابرادور أسود مدرب على الأوامر الأساسية ومتعود على البيت.\nممتاز مع الأطفال وهادي جداً.'],
  ['dogs','Pomeranian','بوميرانيان مينى صغير جداً ٣ شهور',11000,0,3,'female',1,'الإسكندرية','سموحة',
    ['dog_pom'],
    'بوميرانيان مينى بحجم صغير جداً، شعر كثيف ونعومة عالية.\nمتطعّمة ومتعودة على البيت.'],
  ['dogs','Egyptian Baladi Dog','كلب بلدي مصري للحراسة عمره سنة',1500,1,0,'male',1,'البحيرة','كوم حمادة',
    ['dog_baladi'],
    'كلب بلدي مصري قوي وصحته ممتازة، مناسب للحراسة في الأراضي والمزارع.\nمتطعّم ضد السعار.'],

  ['cats','Persian','قط شيرازي أحمر بيكي فيس عمره ٥ شهور',4500,0,5,'male',1,'الجيزة','المهندسين',
    ['cat_persian'],
    'قط شيرازي أحمر بيكي فيس، شعر طويل وكثيف.\nمتطعّم ومتعود على الليتر بوكس.\nهادي جداً وبيحب اللعب.'],
  ['cats','Scottish Fold','سكوتش فولد أنثى كريمي عمرها ٨ شهور',6000,0,8,'female',1,'القاهرة','مصر الجديدة',
    ['cat_british'],
    'أنثى سكوتش فولد بودانين مطويين، لون كريمي مخطط.\nمتطعّمة بالكامل ومعاها كارنيه.'],
  ['cats','Egyptian Mau','ماو مصري أصلي منقّط عمره سنة',3500,1,0,'male',1,'القاهرة','المعادي',
    ['cat_mau'],
    'ماو مصري أصلي بنقط طبيعية واضحة، أسرع سلالة قطط في العالم.\nصحته ممتازة ومتطعّم.'],
  ['cats','Siamese','قط سيامي عيون زرقا عمره ٦ شهور',3000,0,6,'female',1,'الإسكندرية','العجمي',
    ['cat_siamese'],
    'قطة سيامي بعيون زرقا صافية ولون كريمي.\nاجتماعية جداً وبتحب الناس.'],
  ['cats','Birman','قط بيرمان كولور بوينت عيون زرقا عمره ٣ شهور',7500,0,3,'male',1,'الجيزة','الشيخ زايد',
    ['cat_kitten'],
    'قط بيرمان صغير كولور بوينت، عيون زرقا صافية و"جوانتي" أبيض في رجليه.\nشعر حريري طويل ومتطعّم بالكامل.'],
  ['cats','Baladi Cat','قطة بلدي مخططة للتبني عمرها سنة',200,1,0,'female',0,'البحيرة','دمنهور',
    ['cat_baladi'],
    'قطة بلدي مخططة هادية ونضيفة، محتاجة بيت حنين.\nصحتها كويسة ومتعودة على الأكل الجاف.\nالسعر رمزي لتغطية التطعيم الأول.'],

  ['birds','African Grey Parrot','ببغاء أفريقي رمادي بيتكلم عمره سنتين',18000,2,0,'male',0,'الشرقية','الزقازيق',
    ['bird_parrot'],
    'ببغاء أفريقي رمادي بيتكلم كلمات كتير وبيقلد الأصوات.\nأليف جداً ومتعود على الناس.\nمعاه القفص.'],
  ['birds','Cockatiel','كوكاتيل أبيض لوتينو زوج',1800,1,0,'unknown',0,'القاهرة','شبرا',
    ['bird_cockatiel'],
    'زوج كوكاتيل لوتينو أبيض بخدود برتقالي.\nمنتجين وبيبيضوا بانتظام.'],
  ['birds','Canary','كناري مغرد أصفر درجة أولى',900,0,8,'male',0,'الجيزة','إمبابة',
    ['bird_canary'],
    'كناري مغرد بصوت عالي وجميل، لون أصفر صافي.\nصحته ممتازة وريشه كامل.'],
  ['birds','Budgerigar','بدرة (بادجي) ألوان مشكلة — السعر للزوج',350,0,6,'unknown',0,'الدقهلية','المنصورة',
    ['bird_budgie'],
    'بدرة بألوان مشكلة (أخضر، أزرق، أصفر). السعر للزوج الواحد.\nمتوفر كميات.'],

  ['fish','Betta (Siamese Fighting Fish)','سمكة بيتا ذكر ألوان نادرة',250,0,6,'male',0,'الإسكندرية','سيدي جابر',
    ['fish_betta'],
    'سمكة بيتا ذكر بألوان نادرة وزعانف طويلة.\nصحتها ممتازة ونشيطة.'],
  ['fish','Goldfish','جولد فيش أوراندا حجم كبير',400,1,0,'unknown',0,'القاهرة','وسط البلد',
    ['fish_gold'],
    'جولد فيش أوراندا بتاج كبير على الراس، حجم ١٠ سم تقريباً.\nصحتها ممتازة.'],
  ['fish','Clownfish','سمك مهرج زوج مياه مالحة',1200,0,10,'unknown',0,'الإسكندرية','المنتزه',
    ['fish_clown'],
    'زوج سمك مهرج (نيمو) لأحواض المياه المالحة.\nمتأقلمين على الأكل الجاف.'],
  ['fish','Discus','سمك ديسكس ألوان زاهية',900,1,0,'unknown',0,'الجيزة','فيصل',
    ['fish_tank'],
    'سمك ديسكس بألوان زاهية جداً، حجم متوسط.\nمتوفر أكتر من لون.'],

  ['reptiles','Leopard Gecko','أبو بريص ليوبارد ألوان مورف',1500,0,8,'male',0,'القليوبية','بنها',
    ['rept_gecko'],
    'أبو بريص ليوبارد مورف بألوان مميزة، أليف جداً وسهل التربية.\nبياكل صراصير وديدان.'],
  ['reptiles','Bearded Dragon','تنين ملتحي عمره سنة أليف جداً',3500,1,0,'male',0,'القاهرة','حلوان',
    ['rept_iguana'],
    'تنين ملتحي أليف جداً ومتعود على الحمل باليد.\nبياكل خضار وحشرات.'],
  ['reptiles','Egyptian Tortoise','سلحفاة مصرية صغيرة',800,0,10,'unknown',0,'الجيزة','أكتوبر',
    ['rept_turtle'],
    'سلحفاة مصرية صغيرة الحجم، صحتها ممتازة.\nسهلة التربية وبتاكل خضار.'],
  ['reptiles','Corn Snake','ثعبان الذرة غير سام أليف',2200,1,0,'female',0,'الشرقية','بلبيس',
    ['rept_snake'],
    'ثعبان الذرة غير سام تماماً وأليف، مناسب للمبتدئين.\nبياكل فئران مجمدة.'],
];

// ============================================================
async function seed() {
  console.log('\n🌱  Seeding the pet marketplace database...\n');

  // ---------- 1. Categories ----------
  for (const [slug, en, ar, icon, image, order] of CATEGORIES) {
    await pool.execute(
      `INSERT INTO categories (slug, name_en, name_ar, icon, image, sort_order)
       VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name_ar=VALUES(name_ar), icon=VALUES(icon),
                               image=VALUES(image), sort_order=VALUES(sort_order)`,
      [slug, en, ar, icon, image, order]
    );
  }
  const [cats] = await pool.query('SELECT id, slug FROM categories');
  const catId = {};
  cats.forEach(c => { catId[c.slug] = c.id; });
  console.log(`✅  Categories: ${cats.length}`);

  // ---------- 2. Breeds ----------
  let breedTotal = 0;
  for (const [slug, list] of Object.entries(BREEDS)) {
    const id = catId[slug];
    if (!id) continue;
    for (const [en, ar] of list) {
      await pool.execute(
        `INSERT INTO breeds (category_id, name_en, name_ar) VALUES (?,?,?)
         ON DUPLICATE KEY UPDATE name_ar=VALUES(name_ar)`,
        [id, en, ar]
      );
      breedTotal++;
    }
    console.log(`    ${slug.padEnd(9)} → ${list.length} breeds`);
  }
  console.log(`✅  Breeds: ${breedTotal}`);

  // ---------- 3. Admin ----------
  // Fictional demo identity — not a real person, and not a real national ID.
  // Same as the demo sellers below: made-up name, placeholder 14-digit number.
  const adminHash = await bcrypt.hash('admin123', 10);
  await pool.execute(
    `INSERT INTO users (full_name, national_id, email, password_hash, role, governorate, verification_status)
     VALUES (?,?,?,?,'admin',?, 'approved')
     ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role='admin'`,
    ['مدحت كامل راغب شلبي', '29001010101010', 'admin@petmarket.com', adminHash, 'الشرقية']
  );
  console.log('✅  Admin: admin@petmarket.com / admin123');

  // ---------- 4. Demo sellers ----------
  const sellerHash = await bcrypt.hash('seller123', 10);
  for (const s of SELLERS) {
    await pool.execute(
      `INSERT INTO users (full_name, national_id, email, password_hash, role, shop_name, governorate, verification_status)
       VALUES (?,?,?,?,'seller',?,?, 'approved')
       ON DUPLICATE KEY UPDATE shop_name=VALUES(shop_name), verification_status='approved'`,
      [s.full_name, s.national_id, s.email, sellerHash, s.shop_name, s.governorate]
    );
  }
  const [sellerRows] = await pool.query(
    `SELECT id, email FROM users WHERE role='seller' ORDER BY id`
  );
  const sellerId = {};
  sellerRows.forEach(r => { sellerId[r.email] = r.id; });
  console.log(`✅  Demo sellers: ${sellerRows.length} (password: seller123)`);

  // ---------- 5. Demo listings ----------
  const [[{ n: existing }]] = await pool.query('SELECT COUNT(*) AS n FROM listings');
  if (existing > 0) {
    console.log(`ℹ️   Listings already present (${existing}) — skipping demo listings.`);
  } else {
    const [breedRows] = await pool.query('SELECT id, category_id, name_en FROM breeds');
    const breedKey = {};
    breedRows.forEach(b => { breedKey[`${b.category_id}|${b.name_en}`] = b.id; });

    const sellerByCat = {
      dogs:     sellerId['ahmed@demo.com'],
      cats:     sellerId['mona@demo.com'],
      birds:    sellerId['karim@demo.com'],
      fish:     sellerId['hala@demo.com'],
      reptiles: sellerId['youssef@demo.com'],
    };

    // Guard: a photo file must belong to exactly one listing. Reusing an image
    // across listings is what made galleries show other animals' photos, so
    // fail loudly here rather than seeding a broken marketplace.
    const seenPhoto = new Map();
    for (const L of LISTINGS) {
      const [, , title, , , , , , , , photos] = L;
      for (const p of photos) {
        if (seenPhoto.has(p)) {
          throw new Error(
            `Photo "${p}" is used by two listings:\n` +
            `   - ${seenPhoto.get(p)}\n   - ${title}\n` +
            `   Every listing needs its own photo files.`
          );
        }
        seenPhoto.set(p, title);
      }
    }

    let made = 0;
    for (const L of LISTINGS) {
      const [slug, breedEn, title, price, yrs, mos, gender, vacc, gov, city, photos, desc] = L;
      const cid = catId[slug];
      const sid = sellerByCat[slug];
      if (!cid || !sid) continue;

      const bid = breedKey[`${cid}|${breedEn}`] || null;

      const [res] = await pool.execute(
        `INSERT INTO listings
          (seller_id, category_id, breed_id, title, description, price,
           age_years, age_months, gender, vaccinated, governorate, city, status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'approved')`,
        [sid, cid, bid, title, desc, price, yrs, mos, gender, vacc, gov, city]
      );

      const values = photos.map((p, i) => [res.insertId, `/images/listings/${p}.jpg`, i === 0 ? 1 : 0, i]);
      await pool.query(
        'INSERT INTO listing_photos (listing_id, photo_url, is_primary, sort_order) VALUES ?',
        [values]
      );
      made++;
    }
    console.log(`✅  Demo listings: ${made} (approved & live)`);
  }

  // ---------- Summary ----------
  const [[counts]] = await pool.query(`
    SELECT (SELECT COUNT(*) FROM categories) c,
           (SELECT COUNT(*) FROM breeds)     b,
           (SELECT COUNT(*) FROM users)      u,
           (SELECT COUNT(*) FROM listings)   l`);

  console.log(`
╔════════════════════════════════════════════╗
║            Seed complete ✓                 ║
╠════════════════════════════════════════════╣
║  Categories .......... ${String(counts.c).padEnd(20)}║
║  Breeds .............. ${String(counts.b).padEnd(20)}║
║  Users ............... ${String(counts.u).padEnd(20)}║
║  Listings ............ ${String(counts.l).padEnd(20)}║
╠════════════════════════════════════════════╣
║  Admin:  admin@petmarket.com / admin123    ║
║  Seller: ahmed@demo.com     / seller123    ║
╚════════════════════════════════════════════╝
`);

  await pool.end();
}

seed().catch(err => {
  console.error('\n❌  Seed failed:', err.message);
  console.error('    Make sure MySQL is running and the schema was created.\n');
  process.exit(1);
});
