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
`).then(() => console.log("Tables created successfully"))
  .catch((e) => console.log("Error:", e.code, e.message))
  .finally(() => db.end());
