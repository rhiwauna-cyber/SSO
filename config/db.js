// Mengimpor mysql2/promise agar query database bisa menggunakan async/await
const mysql = require("mysql2/promise");
require("dotenv").config();

// Membuat connection pool ke database sso_db
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "sso_db",
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;
