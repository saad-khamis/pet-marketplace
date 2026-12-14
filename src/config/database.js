const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:     process.env.DB_HOST || 'localhost',
  port:     process.env.DB_PORT || 3306,
  user:     process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'pet_marketplace',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: false
});

// A pool-level error (MySQL stopped, connection dropped) must never crash the
// process — queries surface their own errors and the error handler reports them.
pool.on('error', err => {
  console.error('⚠  MySQL pool error:', err.code || err.message);
});

/** True when MySQL is reachable. Used for the startup check and the DB-down page. */
async function isReachable() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    return true;
  } catch (err) {
    return false;
  }
}

/** True when the error means "MySQL isn't running / can't be reached". */
function isConnectionError(err) {
  if (!err) return false;
  const codes = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EHOSTUNREACH',
                 'PROTOCOL_CONNECTION_LOST', 'ER_CON_COUNT_ERROR', 'ECONNRESET'];
  if (codes.includes(err.code)) return true;
  if (Array.isArray(err.errors) && err.errors.some(e => codes.includes(e.code))) return true;
  return false;
}

/** True when the error means the database/tables don't exist yet. */
function isMissingSchema(err) {
  return !!err && ['ER_BAD_DB_ERROR', 'ER_NO_SUCH_TABLE'].includes(err.code);
}

module.exports = pool;
module.exports.isReachable = isReachable;
module.exports.isConnectionError = isConnectionError;
module.exports.isMissingSchema = isMissingSchema;
