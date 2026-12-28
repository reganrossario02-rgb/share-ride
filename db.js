const { Pool } = require("pg");
process.loadEnvFile();

module.exports = new Pool({
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: process.env.DB_PASSWORD,
  database: "share_ride",
});
