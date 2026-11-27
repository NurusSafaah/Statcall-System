import mysql from 'mysql2/promise';

// Membuat Connection Pool ke XAMPP
// Pool lebih disarankan daripada koneksi tunggal agar aplikasi tidak crash saat banyak antrean
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USERNAME || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'db_statcall',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export default pool;