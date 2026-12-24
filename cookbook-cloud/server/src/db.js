import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_CATEGORIES = [
  { name: 'Breakfast', slug: 'breakfast', description: 'Warm mornings, griddle cakes, and weekend pastries', color: '#D48B3E', icon: 'sunrise', sort_order: 1 },
  { name: 'Lunch', slug: 'lunch', description: 'Fresh salads, sandwiches, and midday staples', color: '#5A7D56', icon: 'salad', sort_order: 2 },
  { name: 'Dinner', slug: 'dinner', description: 'Sunday suppers, roasts, pastas, and mains', color: '#B84A32', icon: 'flame', sort_order: 3 },
  { name: 'Desserts', slug: 'desserts', description: 'Pies, cookies, cakes, and sweet heirlooms', color: '#9E4B63', icon: 'cake', sort_order: 4 },
  { name: 'Appetizers', slug: 'appetizers', description: 'Starters, dips, and party bites', color: '#B07C3A', icon: 'sparkles', sort_order: 5 },
  { name: 'Soups & Stews', slug: 'soups', description: 'Simmered broths, chowders, and comfort bowls', color: '#7D5B3B', icon: 'soup', sort_order: 6 },
  { name: 'Baking', slug: 'baking', description: 'Breads, biscuits, scones, and hearth loaves', color: '#8F6239', icon: 'wheat', sort_order: 7 },
  { name: 'Drinks', slug: 'drinks', description: 'Aguas frescas, teas, ciders, and family tonics', color: '#3F6C70', icon: 'cup', sort_order: 8 },
  { name: 'Holidays & Traditions', slug: 'holidays', description: 'Seasonal feasts and celebration keepsakes', color: '#7A3E36', icon: 'calendar', sort_order: 9 },
];

export const COOKING_PREFERENCES = [
  'Heirloom',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Quick Meal',
  'One-Pot',
  'Kid-Friendly',
  'Make-Ahead',
  'Spicy',
];

let dbInstance = null;

export function getDbPath() {
  const configured = process.env.DB_PATH || path.join(SERVER_ROOT, 'data', 'cookbook.db');
  return path.isAbsolute(configured) ? configured : path.resolve(SERVER_ROOT, configured);
}

export function getUploadDir() {
  const configured = process.env.UPLOAD_DIR || path.join(SERVER_ROOT, 'uploads');
  return path.isAbsolute(configured) ? configured : path.resolve(SERVER_ROOT, configured);
}

export function initDb(customPath = null) {
  const dbPath = customPath || getDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  fs.mkdirSync(getUploadDir(), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS families (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      motto TEXT DEFAULT '',
      origin TEXT DEFAULT '',
      join_code TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
      family_role_title TEXT DEFAULT 'Family Cook',
      bio TEXT DEFAULT '',
      favorite_cuisine TEXT DEFAULT '',
      avatar_color TEXT DEFAULT '#B84A32',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      color TEXT DEFAULT '#B84A32',
      icon TEXT DEFAULT 'utensils',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      updated_by_id INTEGER,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      category_slug TEXT NOT NULL DEFAULT 'dinner',
      servings REAL NOT NULL DEFAULT 4,
      prep_time_min INTEGER NOT NULL DEFAULT 0,
      cook_time_min INTEGER NOT NULL DEFAULT 0,
      difficulty TEXT NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy', 'Medium', 'Heirloom')),
      tags_json TEXT NOT NULL DEFAULT '[]',
      tips TEXT DEFAULT '',
      story TEXT DEFAULT '',
      story_author TEXT DEFAULT '',
      story_occasion TEXT DEFAULT '',
      origin_year TEXT DEFAULT '',
      original_image_path TEXT,
      processed_image_path TEXT,
      raw_ocr_text TEXT DEFAULT '',
      ocr_confidence REAL,
      ocr_engine TEXT,
      source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'ocr')),
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (updated_by_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (category_slug) REFERENCES categories(slug)
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      quantity REAL,
      quantity_text TEXT DEFAULT '',
      unit TEXT DEFAULT '',
      name TEXT NOT NULL,
      notes TEXT DEFAULT '',
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      step_number INTEGER NOT NULL,
      instruction TEXT NOT NULL,
      timer_minutes INTEGER,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, recipe_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      created_by_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      recipient_name TEXT DEFAULT '',
      recipient_email TEXT DEFAULT '',
      message TEXT DEFAULT '',
      expires_at TEXT,
      revoked_at TEXT,
      view_count INTEGER NOT NULL DEFAULT 0,
      last_viewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recipes_family ON recipes(family_id);
    CREATE INDEX IF NOT EXISTS idx_recipes_category ON recipes(category_slug);
    CREATE INDEX IF NOT EXISTS idx_recipes_updated ON recipes(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ingredients_recipe ON ingredients(recipe_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_ingredients_name ON ingredients(name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_steps_recipe ON steps(recipe_id, step_number);
    CREATE INDEX IF NOT EXISTS idx_shares_token ON shares(token);
    CREATE INDEX IF NOT EXISTS idx_shares_recipe ON shares(recipe_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  `);

  const upsertCategory = db.prepare(`
    INSERT INTO categories (name, slug, description, color, icon, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      color = excluded.color,
      icon = excluded.icon,
      sort_order = excluded.sort_order
  `);

  for (const cat of DEFAULT_CATEGORIES) {
    upsertCategory.run(cat.name, cat.slug, cat.description, cat.color, cat.icon, cat.sort_order);
  }

  dbInstance = db;
  return db;
}

export function getDb() {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}

export function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore if already closed
    }
    dbInstance = null;
  }
}

export function plain(row) {
  return row ? { ...row } : null;
}

export function plainAll(rows) {
  return Array.isArray(rows) ? rows.map((r) => ({ ...r })) : [];
}

export function runInTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw err;
  }
}
