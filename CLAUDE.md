# Pet Marketplace — سوق الحيوانات

University web project — **Innovation University · Software & Web Development**
- سعد محمد سعد خميس — 24030352
- محمد محمود محرم — 24030353

## Stack
Node.js (Express) · MySQL · EJS · vanilla CSS/JS. RTL Arabic throughout (Cairo font).

## Run it
```
npm install
npm run setup     # creates DB + tables + seeds breeds/demo data
npm start         # http://localhost:3000
```
MySQL must be running (XAMPP Control Panel → Start MySQL).

## Accounts
| Role   | Email                 | Password  |
|--------|-----------------------|-----------|
| Admin  | admin@petmarket.com   | admin123  |
| Seller | ahmed@demo.com        | seller123 |
|        | mona@demo.com         | seller123 |
|        | karim@demo.com        | seller123 |
|        | hala@demo.com         | seller123 |
|        | youssef@demo.com      | seller123 |

## Structure
```
src/
  app.js                  Express entry (session, flash, globals, error handling)
  config/
    database.js           mysql2 pool
    schema.sql            13 tables
    seed.js               5 categories · 158 breeds · admin · 5 sellers · 24 listings
  models/                 User · Listing · Catalog · Favorite · Chat
  controllers/            auth · browse · seller · admin
  middleware/             auth (isLoggedIn/isSeller/isVerifiedSeller/isAdmin) · upload (multer)
  routes/index.js         all routes in one file
  utils/validators.js     national ID, 4-word name, shop name, price, phone
views/
  partials/               header · footer · listing-card · seller-nav · admin-nav
  auth/ browse/ seller/ admin/ account/ static/
public/
  css/style.css           design system (light, desktop-first, responsive)
  js/main.js              flash dismiss · favorites · dropdowns
  images/                 category banners · listing photos
  uploads/                animals/ ids/ accessories/  (runtime, gitignored)
```

## Business rules implemented
- **Every user** (buyer + seller) provides a 4-word full name as on the national ID, plus a validated 14-digit national ID. Both are private — never shown to other users.
- **Shop name (اسم الشهرة)** is sellers-only, and it's the only name buyers see.
- Sellers must upload ID photos and be approved by the admin before they can post.
- Listings require 3–5 photos, go to `pending`, and need admin approval.
- Duplicate listing titles from one seller are blocked (anti-fraud).
- Phone numbers are blocked in chat; all contact stays in-app.
- Offers in chat can be accepted or rejected (InDrive-style).
- Escrow model: Vodafone Cash / InstaPay, money released after both parties confirm.
