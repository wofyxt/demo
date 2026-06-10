require('dotenv').config();

const { Pool } = require('pg');

// Настройки подключения к БД
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

// Экспортируем pool, чтобы мы могли использовать его в server.js
module.exports = pool;