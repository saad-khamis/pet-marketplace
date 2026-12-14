const pool = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
  static async create({ full_name, national_id, email, password, role, shop_name, governorate, city, phone }) {
    const hash = await bcrypt.hash(password, 10);
    const [res] = await pool.execute(
      `INSERT INTO users
        (full_name, national_id, email, password_hash, role, shop_name, governorate, city, phone, verification_status)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        full_name, national_id, email.toLowerCase(), hash, role,
        role === 'seller' ? shop_name : null,
        governorate || null, city || null, phone || null,
        role === 'seller' ? 'none' : 'none'
      ]
    );
    return res.insertId;
  }

  static async findByEmail(email) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [String(email).toLowerCase()]);
    return rows[0] || null;
  }

  static async findByNationalId(nid) {
    const [rows] = await pool.execute('SELECT id FROM users WHERE national_id = ? LIMIT 1', [nid]);
    return rows[0] || null;
  }

  static async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async verifyPassword(plain, hash) {
    return bcrypt.compare(plain, hash);
  }

  /** Public session object — never carries national_id or password. */
  static toSession(u) {
    return {
      id: u.id,
      full_name: u.full_name,
      shop_name: u.shop_name,
      email: u.email,
      role: u.role,
      governorate: u.governorate,
      verification_status: u.verification_status,
      avatar: u.avatar
    };
  }

  static async submitIdPhotos(userId, front, back) {
    await pool.execute(
      `UPDATE users SET id_photo_front=?, id_photo_back=?, verification_status='pending', rejection_note=NULL
       WHERE id=?`,
      [front, back, userId]
    );
  }

  static async setVerification(userId, status, note = null) {
    await pool.execute('UPDATE users SET verification_status=?, rejection_note=? WHERE id=?', [status, note, userId]);
  }

  static async upgradeToSeller(userId, shopName) {
    await pool.execute(`UPDATE users SET role='seller', shop_name=? WHERE id=? AND role='buyer'`, [shopName, userId]);
  }

  static async pendingVerifications() {
    const [rows] = await pool.execute(
      `SELECT id, full_name, shop_name, email, governorate, id_photo_front, id_photo_back, created_at
       FROM users WHERE verification_status='pending' ORDER BY created_at ASC`
    );
    return rows;
  }

  static async all({ role = null, limit = 100 } = {}) {
    const lim = Math.min(parseInt(limit, 10) || 100, 500);
    if (role) {
      const [rows] = await pool.execute(
        `SELECT id, full_name, shop_name, email, role, governorate, verification_status, is_banned, created_at
         FROM users WHERE role=? ORDER BY created_at DESC LIMIT ${lim}`, [role]);
      return rows;
    }
    const [rows] = await pool.execute(
      `SELECT id, full_name, shop_name, email, role, governorate, verification_status, is_banned, created_at
       FROM users ORDER BY created_at DESC LIMIT ${lim}`);
    return rows;
  }

  static async setBan(userId, banned, reason = null) {
    await pool.execute('UPDATE users SET is_banned=?, ban_reason=? WHERE id=?', [banned ? 1 : 0, reason, userId]);
  }

  static async sellerStats(sellerId) {
    const [[r]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM listings WHERE seller_id=? AND status='approved' AND is_active=1) AS active,
        (SELECT COUNT(*) FROM listings WHERE seller_id=? AND status='pending')  AS pending,
        (SELECT COUNT(*) FROM listings WHERE seller_id=? AND status='sold')     AS sold,
        (SELECT COALESCE(SUM(views_count),0) FROM listings WHERE seller_id=?)   AS views`,
      [sellerId, sellerId, sellerId, sellerId]
    );
    return r;
  }

  static async rating(sellerId) {
    const [[r]] = await pool.execute(
      'SELECT COALESCE(AVG(rating),0) AS avg_rating, COUNT(*) AS total FROM reviews WHERE seller_id=?',
      [sellerId]
    );
    return { avg: Number(r.avg_rating).toFixed(1), total: r.total };
  }
}

module.exports = User;
