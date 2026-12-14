const pool = require('../config/database');

const SELECT_CARD = `
  SELECT l.*,
         b.name_ar  AS breed_ar,
         c.name_ar  AS cat_ar, c.icon AS cat_icon, c.id AS cat_id,
         u.shop_name, u.full_name AS seller_name,
         (SELECT photo_url FROM listing_photos p
           WHERE p.listing_id = l.id ORDER BY p.is_primary DESC, p.sort_order ASC, p.id ASC LIMIT 1) AS photo_url
  FROM listings l
  JOIN categories c ON c.id = l.category_id
  JOIN users u      ON u.id = l.seller_id
  LEFT JOIN breeds b ON b.id = l.breed_id
`;

class Listing {
  static async create(data) {
    const [res] = await pool.execute(
      `INSERT INTO listings
        (seller_id, category_id, breed_id, title, description, price,
         age_years, age_months, gender, vaccinated, medical_notes,
         governorate, city, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')`,
      [
        data.seller_id, data.category_id, data.breed_id || null,
        data.title, data.description || null, data.price,
        data.age_years || 0, data.age_months || 0, data.gender || 'unknown',
        data.vaccinated ? 1 : 0, data.medical_notes || null,
        data.governorate || null, data.city || null
      ]
    );
    return res.insertId;
  }

  static async addPhotos(listingId, urls) {
    if (!urls || !urls.length) return;
    const values = urls.map((u, i) => [listingId, u, i === 0 ? 1 : 0, i]);
    await pool.query(
      'INSERT INTO listing_photos (listing_id, photo_url, is_primary, sort_order) VALUES ?',
      [values]
    );
  }

  static async photos(listingId) {
    const [rows] = await pool.execute(
      'SELECT * FROM listing_photos WHERE listing_id=? ORDER BY is_primary DESC, sort_order ASC, id ASC',
      [listingId]
    );
    return rows;
  }

  static async findById(id) {
    const [rows] = await pool.execute(`${SELECT_CARD} WHERE l.id = ? LIMIT 1`, [id]);
    return rows[0] || null;
  }

  static async incrementViews(id) {
    await pool.execute('UPDATE listings SET views_count = views_count + 1 WHERE id=?', [id]);
  }

  /** Public browse with filters + pagination. */
  static async browse(filters = {}) {
    const where = [`l.status='approved'`, `l.is_active=1`];
    const params = [];

    if (filters.category)  { where.push('l.category_id = ?'); params.push(filters.category); }
    if (filters.breed)     { where.push('l.breed_id = ?');    params.push(filters.breed); }
    if (filters.gender)    { where.push('l.gender = ?');      params.push(filters.gender); }
    if (filters.governorate) { where.push('l.governorate = ?'); params.push(filters.governorate); }
    if (filters.vaccinated)  { where.push('l.vaccinated = 1'); }
    if (filters.minPrice)  { where.push('l.price >= ?'); params.push(filters.minPrice); }
    if (filters.maxPrice)  { where.push('l.price <= ?'); params.push(filters.maxPrice); }
    if (filters.q) {
      where.push('(l.title LIKE ? OR l.description LIKE ? OR b.name_ar LIKE ? OR b.name_en LIKE ?)');
      const like = `%${filters.q}%`;
      params.push(like, like, like, like);
    }

    const sortMap = {
      newest:     'l.created_at DESC',
      oldest:     'l.created_at ASC',
      price_asc:  'l.price ASC',
      price_desc: 'l.price DESC',
      popular:    'l.views_count DESC'
    };
    const order = sortMap[filters.sort] || sortMap.newest;

    const page  = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(48, parseInt(filters.limit, 10) || 16);
    const offset = (page - 1) * limit;

    const whereSql = `WHERE ${where.join(' AND ')}`;

    const [rows] = await pool.execute(
      `${SELECT_CARD} ${whereSql} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const [[cnt]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM listings l
       LEFT JOIN breeds b ON b.id = l.breed_id ${whereSql}`,
      params
    );

    return {
      rows,
      total: cnt.total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(cnt.total / limit))
    };
  }

  static async latest(limit = 8) {
    const n = Math.min(parseInt(limit, 10) || 8, 24);
    const [rows] = await pool.query(
      `${SELECT_CARD} WHERE l.status='approved' AND l.is_active=1 ORDER BY l.created_at DESC LIMIT ${n}`
    );
    return rows;
  }

  static async similar(listingId, categoryId, limit = 4) {
    const n = Math.min(parseInt(limit, 10) || 4, 12);
    const [rows] = await pool.execute(
      `${SELECT_CARD} WHERE l.status='approved' AND l.is_active=1
         AND l.category_id = ? AND l.id <> ? ORDER BY RAND() LIMIT ${n}`,
      [categoryId, listingId]
    );
    return rows;
  }

  static async bySeller(sellerId, status = null) {
    if (status) {
      const [rows] = await pool.execute(
        `${SELECT_CARD} WHERE l.seller_id=? AND l.status=? ORDER BY l.created_at DESC`,
        [sellerId, status]
      );
      return rows;
    }
    const [rows] = await pool.execute(
      `${SELECT_CARD} WHERE l.seller_id=? ORDER BY l.created_at DESC`, [sellerId]
    );
    return rows;
  }

  static async byStatus(status) {
    const [rows] = await pool.execute(
      `${SELECT_CARD} WHERE l.status=? ORDER BY l.created_at ASC`, [status]
    );
    return rows;
  }

  static async setStatus(id, status, reason = null) {
    await pool.execute(
      'UPDATE listings SET status=?, rejection_reason=?, sold_at=IF(?=\'sold\', NOW(), sold_at) WHERE id=?',
      [status, reason, status, id]
    );
  }

  static async setActive(id, sellerId, active) {
    await pool.execute('UPDATE listings SET is_active=? WHERE id=? AND seller_id=?', [active ? 1 : 0, id, sellerId]);
  }

  static async remove(id, sellerId) {
    await pool.execute('DELETE FROM listings WHERE id=? AND seller_id=?', [id, sellerId]);
  }

  /** Anti-duplicate: same seller, same title, still live. */
  static async duplicateExists(sellerId, title) {
    const [rows] = await pool.execute(
      `SELECT id FROM listings
        WHERE seller_id=? AND title=? AND status IN ('pending','approved') AND is_active=1 LIMIT 1`,
      [sellerId, title]
    );
    return rows.length > 0;
  }

  static async countsByCategory() {
    const [rows] = await pool.query(
      `SELECT category_id, COUNT(*) AS n FROM listings
        WHERE status='approved' AND is_active=1 GROUP BY category_id`
    );
    const map = {};
    rows.forEach(r => { map[r.category_id] = r.n; });
    return map;
  }

  static async adminStats() {
    const [[r]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role<>'admin')                    AS users,
        (SELECT COUNT(*) FROM users WHERE role='seller')                    AS sellers,
        (SELECT COUNT(*) FROM listings)                                     AS listings,
        (SELECT COUNT(*) FROM listings WHERE status='pending')              AS pending,
        (SELECT COUNT(*) FROM users WHERE verification_status='pending')    AS verifs,
        (SELECT COUNT(*) FROM transactions WHERE status NOT IN ('released','refunded')) AS open_tx`
    );
    return r;
  }
}

module.exports = Listing;
