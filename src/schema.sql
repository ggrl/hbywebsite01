-- Every content table has a seed flag: 1 marks mock data, so `npm run seed:remove`
-- can delete exactly the mock rows and leave real content alone.

CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  date TEXT NOT NULL,
  image_id TEXT REFERENCES images(id),
  seed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS team (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  photo_id TEXT NOT NULL REFERENCES images(id),
  position INTEGER NOT NULL,
  seed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS price_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,
  seed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS prices (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES price_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cents INTEGER NOT NULL,
  from_price INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  seed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY,
  image_id TEXT NOT NULL REFERENCES images(id),
  alt TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  seed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
