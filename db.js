const { Pool } = require("pg");
try { process.loadEnvFile(); } catch {} // no .env file on Vercel

module.exports = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3 }) // Supabase
  : new Pool({ host: "localhost", port: 5432, user: "postgres", password: process.env.DB_PASSWORD, database: "share_ride" });
