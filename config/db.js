const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Mysql pool connection
const pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});


// connection test
pool.getConnection()
    .then(conn => {
        console.log("MySQL Connected successfully");
        conn.release();
    })
    .catch(err => console.log("MySQL Connection Error:", err.message));

module.exports = pool;
