# Pet & Animal Marketplace Platform

**Course:** CF311 Web Application Development — Innovation University

**Team**

| Name | ID |
|---|---|
| Saad Mohamed Saad Khamis | 24030352 |
| Mohamed Mahmoud Moharram | 24030353 |

---

## What the platform does

A marketplace where people in Egypt buy and sell pets and farm animals — dogs, cats, birds, fish and reptiles — browsable by category, breed, governorate, price and age.
Anyone can register as a buyer; a buyer who wants to sell must upload national ID photos and be approved by an administrator before posting anything.
Every listing needs 3–5 photos and is held in a `pending` state until an administrator approves or rejects it, so nothing goes live unreviewed.
Buyers and sellers talk through an in-app chat that blocks phone numbers, and can make, accept or reject price offers inside the conversation.
The interface is entirely in Arabic and laid out right-to-left.

## Tech stack

- **Node.js**
- **Express 4**
- **MySQL / MariaDB** (`mysql2`)
- **EJS**
- **Hand-written CSS — no front-end framework**

Also used: `bcryptjs` for password hashing, `express-session` + `connect-flash` for sessions and flash messages, `multer` for uploads, `dotenv` for configuration.

## Running it locally

### Prerequisites

- Node.js 18 or newer
- A running MySQL or MariaDB server — XAMPP is what the project was developed against
- npm (ships with Node.js)

### Steps

**1. Install dependencies**

```bash
npm install
```

**2. Create your configuration**

Copy the template and fill in your own values:

```bash
cp .env.example .env
```

With a default XAMPP install, `DB_USER=root` and an empty `DB_PASSWORD` is correct. Set `SESSION_SECRET` to any long random string. `.env` is gitignored and must never be committed.

**3. Start MySQL**

Open the XAMPP Control Panel and press **Start** next to MySQL. (On Linux/macOS: `sudo systemctl start mysql` or `brew services start mysql`.)

**4. Create the database, tables and demo data**

```bash
node setup-db.js
```

This creates the database, builds all 13 tables and seeds categories, breeds, an administrator, five demo sellers and demo listings. It is safe to re-run. If it finds a database built by an older version of the project it rebuilds from scratch; `node setup-db.js --fresh` forces that.

**5. Start the server**

```bash
npm start
```

**6. Open** <http://localhost:3000>

### Demo accounts

Created by the seed script. These are fictional accounts with published passwords — a course demo, not real credentials.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@petmarket.com` | `admin123` |
| Seller | `ahmed@demo.com` | `seller123` |
| Seller | `mona@demo.com` | `seller123` |
| Seller | `karim@demo.com` | `seller123` |
| Seller | `hala@demo.com` | `seller123` |
| Seller | `youssef@demo.com` | `seller123` |

### Other scripts

```bash
npm run dev     # nodemon, restarts on file changes
npm run seed    # re-seed without rebuilding the schema
npm run check   # diagnose the environment and database connection
npm test        # end-to-end test suite (server must be running)
```

## Project structure

```
src/
  app.js            Express entry point — sessions, flash, schema gate, error handling
  config/           mysql2 pool, schema.sql (13 tables), seed data, schema guard
  models/           User · Listing · Catalog · Category · Favorite · Chat · adminOps
  controllers/      auth · browse · seller · admin
  middleware/       auth (role guards) · upload (multer)
  routes/           all routes, grouped by area
  utils/            validators (national ID, 4-word name, price, phone) · asyncHandler
views/
  partials/         header · footer · listing-card · seller-nav · admin-nav
  auth/ browse/ seller/ admin/ account/ static/
public/
  css/style.css     the whole design system, hand-written
  js/main.js        flash dismiss · favorites · dropdowns
  images/           category banners and demo listing photos
  uploads/          runtime listing photos — gitignored
private/
  uploads/ids/      national ID photos — outside public/, sent only through an admin route
test/
  suite.js          end-to-end test suite
setup-db.js         one-command database setup
check.js            environment diagnostics
```

## Status

An honest account of where the project actually stands.

### Fully working

- **Accounts and roles** — registration with a validated 14-digit Egyptian national ID and a 4-word legal name, login/logout, bcrypt password hashing, session handling, and three roles (buyer, seller, administrator).
- **Seller verification** — a buyer applies to sell, uploads front and back ID photos, and waits for an administrator to approve or reject. Unverified sellers cannot post.
- **Listings** — create with 3–5 photos, browse with filters (category, breed, governorate, price, age), search, detail pages, activate/deactivate, mark as sold, delete. Duplicate titles from the same seller are blocked.
- **Moderation** — administrator dashboard, listing review queue with approve/reject, verification queue, user management with ban and delete.
- **Favorites** — add and remove without a page reload, plus a favorites page.
- **Chat and offers** — per-listing conversations, unread counts, phone numbers blocked in messages, and offers that can be accepted or rejected.
- **Privacy rules** — national IDs and legal names are never shown to other users; buyers only ever see a seller's shop name.
- **Resilience** — if MySQL is down or the schema is outdated, the site shows one clear explanatory page instead of stack traces, and recovers by itself once the database is fixed.

### Tables that exist in the database but have no UI yet

The schema was designed for the full product; five tables are not yet reachable from the interface.

| Table | State |
|---|---|
| `transactions` | Escrow table for the Vodafone Cash / InstaPay flow. Created, and the admin dashboard counts open rows, but there is no payment or escrow screen — no money ever moves. |
| `reviews` | Created, and a seller's average rating is read from it, but nothing writes to it. There is no screen for leaving a review, so every rating is zero. |
| `reports` | Created and cleaned up correctly when users or listings are deleted, but there is no "report this listing / user" button anywhere. |
| `notifications` | Created, and a row is inserted when an administrator decides on a listing, but there is no notifications page or bell — the rows are never displayed. |
| `accessories` | Created, and upload handling exists, but `/accessories` renders a "coming soon" placeholder. No accessory listings can be created or browsed. |

### Other known gaps

- The contact form at `/contact` is not wired to anything and says so on the page.
- `/privacy` currently renders the terms page.
- Escrow, payments and delivery confirmation are designed in the schema and described in the UI copy, but are not implemented.

## License

MIT — coursework for CF311 Web Application Development, Innovation University.
