if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ quiet: true });
}
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

module.exports = pool;