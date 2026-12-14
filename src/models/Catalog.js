const pool = require('../config/database');

class Catalog {
  static async categories() {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY sort_order, id');
    return rows;
  }

  static async categoriesWithCounts() {
    const [rows] = await pool.query(
      `SELECT c.*, COALESCE(x.n, 0) AS listing_count
       FROM categories c
       LEFT JOIN (
         SELECT category_id, COUNT(*) AS n FROM listings
          WHERE status='approved' AND is_active=1 GROUP BY category_id
       ) x ON x.category_id = c.id
       ORDER BY c.sort_order, c.id`
    );
    return rows;
  }

  static async category(id) {
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id=? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async breeds(categoryId = null) {
    if (categoryId) {
      const [rows] = await pool.execute(
        'SELECT * FROM breeds WHERE category_id=? ORDER BY name_ar', [categoryId]
      );
      return rows;
    }
    const [rows] = await pool.query('SELECT * FROM breeds ORDER BY category_id, name_ar');
    return rows;
  }

  /** Breeds grouped by category id — for the dynamic dropdown on the listing form. */
  static async breedsGrouped() {
    const rows = await this.breeds();
    const map = {};
    rows.forEach(b => {
      if (!map[b.category_id]) map[b.category_id] = [];
      map[b.category_id].push({ id: b.id, name_ar: b.name_ar, name_en: b.name_en });
    });
    return map;
  }
}

module.exports = Catalog;
