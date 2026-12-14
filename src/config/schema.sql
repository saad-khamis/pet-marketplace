-- ============================================================
-- Pet Marketplace — Database Schema
-- Innovation University | Software & Web Development
-- Saad Mohamed Saad Khamis (24030352)
-- Mohamed Mahmoud Moharram (24030353)
-- ============================================================

CREATE DATABASE IF NOT EXISTS pet_marketplace
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pet_marketplace;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,

  -- Identity (required for EVERY user: buyer, seller, admin)
  full_name     VARCHAR(200) NOT NULL,          -- الاسم الكامل كما في البطاقة
  national_id   VARCHAR(14)  NOT NULL UNIQUE,   -- الرقم القومي (14 رقم)

  -- Account
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('buyer','seller','admin') NOT NULL DEFAULT 'buyer',
  phone         VARCHAR(20),
  governorate   VARCHAR(50),
  city          VARCHAR(80),
  avatar        VARCHAR(500),

  -- Seller-only: public brand / shop name
  shop_name     VARCHAR(120) DEFAULT NULL,      -- اسم المحل / اسم الشهرة

  -- Seller verification (National ID photos)
  id_photo_front VARCHAR(500),
  id_photo_back  VARCHAR(500),
  verification_status ENUM('none','pending','approved','rejected') NOT NULL DEFAULT 'none',
  rejection_note TEXT,

  -- Moderation
  is_banned  TINYINT(1) NOT NULL DEFAULT 0,
  ban_reason TEXT,

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_role (role),
  INDEX idx_verif (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug     VARCHAR(50)  NOT NULL UNIQUE,
  name_en  VARCHAR(100) NOT NULL,
  name_ar  VARCHAR(100) NOT NULL,
  icon     VARCHAR(16),
  image    VARCHAR(500),
  sort_order INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- BREEDS (pre-loaded reference data)
-- ============================================================
CREATE TABLE IF NOT EXISTS breeds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  name_ar VARCHAR(120) NOT NULL,
  UNIQUE KEY uq_breed (category_id, name_en),
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- LISTINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS listings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id   INT NOT NULL,
  category_id INT NOT NULL,
  breed_id    INT,

  title       VARCHAR(200) NOT NULL,
  description TEXT,
  price       DECIMAL(10,2) NOT NULL,

  age_years   INT DEFAULT 0,
  age_months  INT DEFAULT 0,
  gender      ENUM('male','female','unknown') DEFAULT 'unknown',
  vaccinated  TINYINT(1) DEFAULT 0,
  medical_notes VARCHAR(500),

  governorate VARCHAR(50),
  city        VARCHAR(80),

  status ENUM('pending','approved','rejected','sold') NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  views_count INT NOT NULL DEFAULT 0,
  sold_at     TIMESTAMP NULL,

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_status  (status, is_active),
  INDEX idx_cat     (category_id),
  INDEX idx_seller  (seller_id),
  INDEX idx_price   (price),
  FOREIGN KEY (seller_id)   REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (breed_id)    REFERENCES breeds(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- LISTING PHOTOS (3–5 per listing)
-- ============================================================
CREATE TABLE IF NOT EXISTS listing_photos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  photo_url  VARCHAR(500) NOT NULL,
  is_primary TINYINT(1) DEFAULT 0,
  sort_order INT DEFAULT 0,
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- FAVORITES
-- ============================================================
CREATE TABLE IF NOT EXISTS favorites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  listing_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fav (user_id, listing_id),
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- MESSAGES + OFFERS (in-app chat)
-- ============================================================
CREATE TABLE IF NOT EXISTS conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  buyer_id   INT NOT NULL,
  seller_id  INT NOT NULL,
  last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_convo (listing_id, buyer_id),
  FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
  FOREIGN KEY (buyer_id)   REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (seller_id)  REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender_id INT NOT NULL,
  body      TEXT,
  is_offer  TINYINT(1) DEFAULT 0,
  offer_amount DECIMAL(10,2),
  offer_status ENUM('pending','accepted','rejected','countered') DEFAULT NULL,
  is_read   TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_convo (conversation_id, created_at),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- TRANSACTIONS (escrow: Vodafone Cash / InstaPay)
-- ============================================================
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id INT NOT NULL,
  buyer_id   INT NOT NULL,
  seller_id  INT NOT NULL,
  amount     DECIMAL(10,2) NOT NULL,
  payment_method ENUM('vodafone_cash','instapay') NOT NULL,
  payment_reference VARCHAR(100),
  status ENUM('awaiting_payment','paid','delivered','confirmed','released','refunded','disputed')
         NOT NULL DEFAULT 'awaiting_payment',
  buyer_confirmed  TINYINT(1) DEFAULT 0,
  seller_confirmed TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (listing_id) REFERENCES listings(id),
  FOREIGN KEY (buyer_id)   REFERENCES users(id),
  FOREIGN KEY (seller_id)  REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reviewer_id INT NOT NULL,
  seller_id   INT NOT NULL,
  listing_id  INT NOT NULL,
  rating INT NOT NULL,
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reviewer_id) REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (seller_id)   REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (listing_id)  REFERENCES listings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reporter_id INT NOT NULL,
  listing_id  INT,
  reported_user_id INT,
  reason TEXT NOT NULL,
  status ENUM('pending','reviewed','resolved') DEFAULT 'pending',
  admin_notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title   VARCHAR(200) NOT NULL,
  body    TEXT,
  type    VARCHAR(40),
  link    VARCHAR(500),
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user (user_id, is_read),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- ACCESSORIES (بيت بلاي يوز)
-- ============================================================
CREATE TABLE IF NOT EXISTS accessories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  kind ENUM('toys','cages','tanks','food','medicine','cleaning','other') NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  condition_status ENUM('new','like_new','good','fair') DEFAULT 'good',
  photo VARCHAR(500),
  governorate VARCHAR(50),
  status ENUM('pending','approved','rejected','sold') DEFAULT 'pending',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
