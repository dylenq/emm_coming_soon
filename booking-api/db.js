import { DatabaseSync } from 'node:sqlite';

export function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY, pro TEXT, type TEXT, start TEXT, end TEXT,
    name TEXT, email TEXT, phone TEXT, notes TEXT,
    amount REAL, status TEXT, hold_expires INTEGER, event_id TEXT, meet_link TEXT, created INTEGER
  )`);
  // Separate table so existing bookings rows need no migration (D-01); existing paid rows are not
  // backfilled because all data so far is sandbox.
  db.exec(`CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY, booking_id TEXT NOT NULL, kind TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', last_error TEXT, created INTEGER NOT NULL,
    UNIQUE (booking_id, kind)
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS jobs_due ON jobs (status, next_attempt)');
  return db;
}
