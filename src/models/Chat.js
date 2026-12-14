const pool = require('../config/database');

class Chat {
  /** Find or create the conversation between a buyer and a listing's seller. */
  static async openConversation(listingId, buyerId, sellerId) {
    const [rows] = await pool.execute(
      'SELECT * FROM conversations WHERE listing_id=? AND buyer_id=? LIMIT 1', [listingId, buyerId]
    );
    if (rows.length) return rows[0];

    const [res] = await pool.execute(
      'INSERT INTO conversations (listing_id, buyer_id, seller_id) VALUES (?,?,?)',
      [listingId, buyerId, sellerId]
    );
    const [created] = await pool.execute('SELECT * FROM conversations WHERE id=?', [res.insertId]);
    return created[0];
  }

  static async conversation(id) {
    const [rows] = await pool.execute(
      `SELECT cv.*, l.title, l.price, l.seller_id AS listing_seller,
              (SELECT photo_url FROM listing_photos p WHERE p.listing_id=l.id
                ORDER BY p.is_primary DESC, p.id ASC LIMIT 1) AS photo_url,
              bu.full_name AS buyer_name,
              se.shop_name AS seller_shop, se.full_name AS seller_name
       FROM conversations cv
       JOIN listings l ON l.id = cv.listing_id
       JOIN users bu   ON bu.id = cv.buyer_id
       JOIN users se   ON se.id = cv.seller_id
       WHERE cv.id=? LIMIT 1`, [id]
    );
    return rows[0] || null;
  }

  static async listFor(userId) {
    const [rows] = await pool.execute(
      `SELECT cv.*, l.title, l.price,
              (SELECT photo_url FROM listing_photos p WHERE p.listing_id=l.id
                ORDER BY p.is_primary DESC, p.id ASC LIMIT 1) AS photo_url,
              bu.full_name AS buyer_name,
              se.shop_name AS seller_shop,
              (SELECT body FROM messages m WHERE m.conversation_id=cv.id
                ORDER BY m.id DESC LIMIT 1) AS last_body,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=cv.id
                AND m.sender_id<>? AND m.is_read=0) AS unread
       FROM conversations cv
       JOIN listings l ON l.id = cv.listing_id
       JOIN users bu   ON bu.id = cv.buyer_id
       JOIN users se   ON se.id = cv.seller_id
       WHERE cv.buyer_id=? OR cv.seller_id=?
       ORDER BY cv.last_message_at DESC`,
      [userId, userId, userId]
    );
    return rows;
  }

  static async messages(conversationId) {
    const [rows] = await pool.execute(
      `SELECT m.*, u.full_name, u.shop_name
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id=? ORDER BY m.id ASC`, [conversationId]
    );
    return rows;
  }

  static async send(conversationId, senderId, body) {
    await pool.execute(
      'INSERT INTO messages (conversation_id, sender_id, body) VALUES (?,?,?)',
      [conversationId, senderId, body]
    );
    await pool.execute('UPDATE conversations SET last_message_at=NOW() WHERE id=?', [conversationId]);
  }

  static async sendOffer(conversationId, senderId, amount) {
    await pool.execute(
      `INSERT INTO messages (conversation_id, sender_id, body, is_offer, offer_amount, offer_status)
       VALUES (?,?,?,1,?, 'pending')`,
      [conversationId, senderId, 'عرض سعر', amount]
    );
    await pool.execute('UPDATE conversations SET last_message_at=NOW() WHERE id=?', [conversationId]);
  }

  static async respondToOffer(messageId, status) {
    await pool.execute('UPDATE messages SET offer_status=? WHERE id=? AND is_offer=1', [status, messageId]);
  }

  static async markRead(conversationId, userId) {
    await pool.execute(
      'UPDATE messages SET is_read=1 WHERE conversation_id=? AND sender_id<>?', [conversationId, userId]
    );
  }

  static async unreadCount(userId) {
    const [[r]] = await pool.execute(
      `SELECT COUNT(*) AS n FROM messages m
       JOIN conversations cv ON cv.id = m.conversation_id
       WHERE (cv.buyer_id=? OR cv.seller_id=?) AND m.sender_id<>? AND m.is_read=0`,
      [userId, userId, userId]
    );
    return r.n;
  }
}

module.exports = Chat;
