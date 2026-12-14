const pool = require('../config/database');

class Favorite {
  static async toggle(userId, listingId) {
    const [rows] = await pool.execute(
      'SELECT id FROM favorites WHERE user_id=? AND listing_id=? LIMIT 1', [userId, listingId]
    );
    if (rows.length) {
      await pool.execute('DELETE FROM favorites WHERE id=?', [rows[0].id]);
      return false;
    }
    await pool.execute('INSERT INTO favorites (user_id, listing_id) VALUES (?,?)', [userId, listingId]);
    return true;
  }

  static async idsFor(userId) {
    if (!userId) return new Set();
    const [rows] = await pool.execute('SELECT listing_id FROM favorites WHERE user_id=?', [userId]);
    return new Set(rows.map(r => r.listing_id));
  }

  static async listFor(userId) {
    const [rows] = await pool.execute(
      `SELECT l.*, b.name_ar AS breed_ar, c.name_ar AS cat_ar, c.icon AS cat_icon,
              u.shop_name,
              (SELECT photo_url FROM listing_photos p WHERE p.listing_id=l.id
                ORDER BY p.is_primary DESC, p.id ASC LIMIT 1) AS photo_url
       FROM favorites f
       JOIN listings l   ON l.id = f.listing_id
       JOIN categories c ON c.id = l.category_id
       JOIN users u      ON u.id = l.seller_id
       LEFT JOIN breeds b ON b.id = l.breed_id
       WHERE f.user_id=? ORDER BY f.created_at DESC`,
      [userId]
    );
    return rows.map(r => ({ ...r, is_favorited: true }));
  }

  static async count(userId) {
    const [[r]] = await pool.execute('SELECT COUNT(*) AS n FROM favorites WHERE user_id=?', [userId]);
    return r.n;
  }
}

module.exports = Favorite;
