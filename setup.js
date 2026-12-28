const db = require("./db");

db.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rides (
    id SERIAL PRIMARY KEY, driver_id INTEGER REFERENCES users(id),
    vehicle_type TEXT NOT NULL, from_place TEXT NOT NULL, to_place TEXT NOT NULL,
    ride_time TIMESTAMP NOT NULL, seats INTEGER NOT NULL CHECK (seats >= 0),
    price INTEGER NOT NULL CHECK (price > 0), original_price INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY, ride_id INTEGER REFERENCES rides(id),
    passenger_id INTEGER REFERENCES users(id), agreed_price INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting');
  CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id), about TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vehicles (
    user_id INTEGER REFERENCES users(id), type TEXT NOT NULL, model TEXT NOT NULL,
    color TEXT NOT NULL, reg_number TEXT NOT NULL, PRIMARY KEY (user_id, type));
  -- stops Supabase's public API from reading these tables; your server still can
  ALTER TABLE users ENABLE ROW LEVEL SECURITY;
  ALTER TABLE rides ENABLE ROW LEVEL SECURITY;
  ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
  ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
  ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
`).then(() => process.env.DATABASE_URL && db.query(
  "DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO ''Asia/Kolkata''', current_database()); END $$"))
  .then(() => console.log("Tables created successfully"))
  .catch((e) => console.log("Error:", e.code, e.message))
  .finally(() => db.end());
