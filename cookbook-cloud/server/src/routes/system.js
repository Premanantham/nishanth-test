import { Router } from 'express';
import { getDb, plainAll } from '../db.js';
import { getOcrStatus } from '../ocr.js';
import { requireAuth } from '../auth.js';

const router = Router();

router.get('/health', (_req, res) => {
  try {
    const db = getDb();
    db.prepare('SELECT 1 AS ok').get();
    return res.json({
      status: 'ok',
      service: 'cookbook-cloud',
      database: 'sqlite (connected)',
      ocr: getOcrStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', error: err.message });
  }
});

router.get('/ocr-status', (_req, res) => {
  return res.json(getOcrStatus());
});

router.get('/export-cookbook', requireAuth, (req, res) => {
  const db = getDb();
  const familyId = req.user.family_id;
  const family = db.prepare(`SELECT name, motto, origin FROM families WHERE id = ?`).get(familyId);
  const recipes = plainAll(
    db
      .prepare(
        `SELECT r.*, c.name AS category_name, u.name AS author_name
         FROM recipes r
         JOIN users u ON u.id = r.author_id
         LEFT JOIN categories c ON c.slug = r.category_slug
         WHERE r.family_id = ?
         ORDER BY r.category_slug ASC, r.title ASC`
      )
      .all(familyId)
  ).map((r) => ({
    ...r,
    tags: (() => {
      try {
        return JSON.parse(r.tags_json || '[]');
      } catch {
        return [];
      }
    })(),
    ingredients: plainAll(
      db.prepare(`SELECT quantity, quantity_text, unit, name, notes FROM ingredients WHERE recipe_id = ? ORDER BY sort_order`).all(r.id)
    ),
    steps: plainAll(
      db.prepare(`SELECT step_number, instruction, timer_minutes FROM steps WHERE recipe_id = ? ORDER BY step_number`).all(r.id)
    ),
  }));

  res.setHeader('Content-Disposition', 'attachment; filename="cookbook-cloud-export.json"');
  return res.json({
    exported_at: new Date().toISOString(),
    family: family ? { ...family } : null,
    recipe_count: recipes.length,
    recipes,
  });
});

export default router;
