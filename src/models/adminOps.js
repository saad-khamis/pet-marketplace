const pool = require('../config/database');
const fs = require('fs');
const path = require('path');

const { ID_DIR } = require('../middleware/upload');

const UPLOADS = path.join(__dirname, '..', '..', 'public');

/** Delete photo files that live under public/uploads (never the seeded demo images). */
function removeFiles(urls) {
  urls.forEach(u => {
    if (!u || !u.startsWith('/uploads/')) return;   // keep /images/* demo assets
    const p = path.join(UPLOADS, u);
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch (e) { /* ignore */ }
  });
}

/** Delete a user's national ID photos from the private folder. */
function removeIdPhotos(names) {
  names.filter(Boolean).forEach(n => {
    try { fs.unlinkSync(path.join(ID_DIR, path.basename(n))); } catch (e) { /* already gone */ }
  });
}

const AdminOps = {
  /** Permanently delete a listing, its photos (rows + files) and anything hanging off it. */
  async deleteListing(id) {
    const [photos] = await pool.execute('SELECT photo_url FROM listing_photos WHERE listing_id=?', [id]);
    const [[row]] = await pool.execute('SELECT title FROM listings WHERE id=? LIMIT 1', [id]);

    // FKs cascade for photos/favorites/conversations; transactions & reviews
    // reference listings without ON DELETE, so clear them first.
    await pool.execute('DELETE FROM reviews      WHERE listing_id=?', [id]);
    await pool.execute('DELETE FROM transactions WHERE listing_id=?', [id]);
    await pool.execute('DELETE FROM reports      WHERE reported_listing_id=?', [id]).catch(() => {});
    await pool.execute('DELETE FROM listings     WHERE id=?', [id]);

    removeFiles(photos.map(p => p.photo_url));
    return row ? row.title : null;
  },

  /** Take a live listing off the site without deleting it (back to the review queue). */
  async unpublishListing(id, reason) {
    await pool.execute(
      `UPDATE listings SET status='pending', is_active=1, rejection_reason=? WHERE id=?`,
      [reason || null, id]
    );
    const [[row]] = await pool.execute('SELECT seller_id, title FROM listings WHERE id=? LIMIT 1', [id]);
    return row;
  },

  /** Hide a listing immediately (stays approved, just not visible). */
  async setVisibility(id, visible) {
    await pool.execute('UPDATE listings SET is_active=? WHERE id=?', [visible ? 1 : 0, id]);
  },

  async listingOwner(id) {
    const [[row]] = await pool.execute('SELECT seller_id, title FROM listings WHERE id=? LIMIT 1', [id]);
    return row || null;
  },

  /** Delete a user and everything they own. Never an admin. */
  async deleteUser(id) {
    const [[u]] = await pool.execute('SELECT role, full_name, shop_name, id_photo_front, id_photo_back FROM users WHERE id=? LIMIT 1', [id]);
    if (!u || u.role === 'admin') return null;

    const [listings] = await pool.execute('SELECT id FROM listings WHERE seller_id=?', [id]);
    for (const l of listings) await AdminOps.deleteListing(l.id);

    await pool.execute('DELETE FROM reviews WHERE reviewer_id=? OR seller_id=?', [id, id]);
    await pool.execute('DELETE FROM transactions WHERE buyer_id=? OR seller_id=?', [id, id]);
    await pool.execute('DELETE FROM reports WHERE reporter_id=? OR reported_user_id=?', [id, id]).catch(() => {});
    await pool.execute('DELETE FROM users WHERE id=?', [id]);
    removeIdPhotos([u.id_photo_front, u.id_photo_back]);

    return u.shop_name || u.full_name;
  }
};

module.exports = AdminOps;
