const { Pool } = require("pg");
try { process.loadEnvFile(); } catch {} // no .env file on Vercel

// Cloudflare: create the pool on first use, with a new connection each time
let cfPool;
const cf = () => (cfPool ||= new Pool({ connectionString: globalThis.CF_ENV.HYPERDRIVE.connectionString, max: 100, maxUses: 1 }));

module.exports = globalThis.CF_DB
  ? { query: (...a) => cf().query(...a), connect: () => cf().connect() }
  : process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 3 }) // Supabase
  : new Pool({ host: "localhost", port: 5432, user: "postgres", password: process.env.DB_PASSWORD, database: "share_ride" });
