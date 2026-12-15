const fs = require('fs');
const path = require('path');
const mysql = require('mysql2');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function buildSslConfig() {
  if (
    process.env.DB_SSL !== 'true' &&
    !process.env.DB_CA_PATH &&
    !process.env.DB_CA_CERT
  ) {
    return undefined;
  }

  if (process.env.DB_CA_PATH) {
    const caPath = path.resolve(__dirname, '..', process.env.DB_CA_PATH);
    return {
      ca: fs.readFileSync(caPath, 'utf8'),
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
    };
  }

  if (process.env.DB_CA_CERT) {
    return {
      ca: process.env.DB_CA_CERT.replace(/\\n/g, '\n'),
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
    };
  }

  return {
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
  };
}

const ssl = buildSslConfig();

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ...(ssl ? { ssl } : {}),
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = db.promise();
