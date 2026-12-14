const pool = require('../config/database');

class Category {
  // Get all categories
  static async getAll() {
    const [rows] = await pool.execute('SELECT * FROM categories ORDER BY id');
    return rows;
  }

  // Get category by ID
  static async findById(id) {
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [id]);
    return rows[0] || null;
  }
}

module.exports = Category;
