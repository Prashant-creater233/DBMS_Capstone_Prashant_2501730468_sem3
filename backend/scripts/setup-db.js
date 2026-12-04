// Creates the database (if allowed) and applies database/schema.sql
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { dbConfig } = require('../config/db');

(async () => {
  const { database, ...conn } = dbConfig;
  let c = await mysql.createConnection({ ...conn, multipleStatements: true });
  try { await c.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4`); } catch (e) { console.log('(skipping CREATE DATABASE:', e.message + ')'); }
  await c.end();
  c = await mysql.createConnection({ ...conn, database, multipleStatements: true });
  await c.query(fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf8'));
  const [t] = await c.query('SHOW TABLES');
  console.log(`Schema applied. ${t.length} tables in "${database}".`);
  await c.end();
})().catch((e) => { console.error('Schema setup failed:', e.message); process.exit(1); });
