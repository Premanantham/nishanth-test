import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, plain, plainAll } from '../db.js';
import { canModifyRecipe, requireAuth } from '../auth.js';
import { cleanString } from '../validation.js';

const router = Router();

function safeParseJsonArray(str) {
  try {
    const parsed = JSON.parse(str || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Public read-only shared recipe lookup (NO auth required)
router.get('/public/:token', (req, res) => {
  const token = cleanString(req.params.token, 120);
  if (!token) {
    return res.status(400).json({ error: 'Invalid share link.' });
  }
  const db = getDb();
  const share = plain(
    db
      .prepare(
        `SELECT s.*, u.name AS shared_by_name, f.name AS family_name, f.motto AS family_motto
         FROM shares s
         JOIN users u ON u.id = s.created_by_id
         JOIN recipes r ON r.id = s.recipe_id
         JOIN families f ON f.id = r.family_id
         WHERE s.token = ?`
      )
      .get(token)
  );

  if (!share) {
    return res.status(404).json({ error: 'This shared recipe link could not be found.' });
  }
  if (share.revoked_at) {
    return res.status(410).json({ error: 'This shared recipe link has been revoked by the family.' });
  }
  if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) {
    return res.status(410).json({ error: 'This shared recipe link has expired.' });
  }

  db.prepare(`UPDATE shares SET view_count = view_count + 1, last_viewed_at = datetime('now') WHERE id = ?`).run(
    share.id
  );

  const recipeRow = plain(
    db
      .prepare(
        `SELECT r.*, c.name AS category_name, c.color AS category_color, u.name AS author_name
         FROM recipes r
         JOIN users u ON u.id = r.author_id
         LEFT JOIN categories c ON c.slug = r.category_slug
         WHERE r.id = ?`
      )
      .get(share.recipe_id)
  );
  if (!recipeRow) {
    return res.status(404).json({ error: 'Recipe no longer exists.' });
  }

  const ingredients = plainAll(
    db
      .prepare(
        `SELECT id, sort_order, quantity, quantity_text, unit, name, notes
         FROM ingredients WHERE recipe_id = ? ORDER BY sort_order ASC, id ASC`
      )
      .all(recipeRow.id)
  );
  const steps = plainAll(
    db
      .prepare(
        `SELECT id, step_number, instruction, timer_minutes
         FROM steps WHERE recipe_id = ? ORDER BY step_number ASC, id ASC`
      )
      .all(recipeRow.id)
  );

  return res.json({
    share: {
      recipient_name: share.recipient_name || '',
      message: share.message || '',
      shared_by_name: share.shared_by_name,
      family_name: share.family_name,
      family_motto: share.family_motto || '',
      expires_at: share.expires_at,
      view_count: Number(share.view_count) + 1,
      created_at: share.created_at,
    },
    recipe: {
      id: recipeRow.id,
      title: recipeRow.title,
      description: recipeRow.description || '',
      category_slug: recipeRow.category_slug,
      category_name: recipeRow.category_name || recipeRow.category_slug,
      category_color: recipeRow.category_color || '#B84A32',
      author_name: recipeRow.author_name,
      servings: Number(recipeRow.servings || 4),
      prep_time_min: Number(recipeRow.prep_time_min || 0),
      cook_time_min: Number(recipeRow.cook_time_min || 0),
      total_time_min: Number(recipeRow.prep_time_min || 0) + Number(recipeRow.cook_time_min || 0),
      difficulty: recipeRow.difficulty || 'Medium',
      tags: safeParseJsonArray(recipeRow.tags_json),
      tips: recipeRow.tips || '',
      story: recipeRow.story || '',
      story_author: recipeRow.story_author || '',
      story_occasion: recipeRow.story_occasion || '',
      origin_year: recipeRow.origin_year || '',
      original_image_path: recipeRow.original_image_path || null,
      processed_image_path: recipeRow.processed_image_path || null,
      ingredients,
      steps,
    },
  });
});

// Authenticated share management routes
router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const recipeIdFilter = req.query.recipe_id ? Number(req.query.recipe_id) : null;
  const where = ['r.family_id = ?'];
  const params = [req.user.family_id];

  if (Number.isInteger(recipeIdFilter) && recipeIdFilter > 0) {
    where.push('s.recipe_id = ?');
    params.push(recipeIdFilter);
  }

  const shares = plainAll(
    db
      .prepare(
        `SELECT s.*, r.title AS recipe_title, r.category_slug, c.name AS category_name, c.color AS category_color,
                u.name AS created_by_name
         FROM shares s
         JOIN recipes r ON r.id = s.recipe_id
         JOIN users u ON u.id = s.created_by_id
         LEFT JOIN categories c ON c.slug = r.category_slug
         WHERE ${where.join(' AND ')}
         ORDER BY s.created_at DESC, s.id DESC`
      )
      .all(...params)
  );

  return res.json({ shares });
});

router.post('/', (req, res) => {
  const db = getDb();
  const recipeId = Number(req.body?.recipe_id);
  if (!Number.isInteger(recipeId) || recipeId <= 0) {
    return res.status(400).json({ error: 'Valid recipe_id is required.' });
  }

  const recipe = plain(
    db.prepare(`SELECT id, family_id, title FROM recipes WHERE id = ? AND family_id = ?`).get(
      recipeId,
      req.user.family_id
    )
  );
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }

  const recipientName = cleanString(req.body?.recipient_name, 120);
  const recipientEmail = cleanString(req.body?.recipient_email, 180);
  const message = cleanString(req.body?.message, 600);
  const expiresInDaysRaw = req.body?.expires_in_days;
  let expiresAt = null;
  if (expiresInDaysRaw !== null && expiresInDaysRaw !== undefined && expiresInDaysRaw !== '' && Number(expiresInDaysRaw) > 0) {
    const days = Math.min(365, Math.max(1, Number(expiresInDaysRaw)));
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  const token = crypto.randomBytes(18).toString('base64url');
  const result = db
    .prepare(
      `INSERT INTO shares (recipe_id, created_by_id, token, recipient_name, recipient_email, message, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(recipe.id, req.user.id, token, recipientName, recipientEmail, message, expiresAt);

  const share = plain(
    db
      .prepare(
        `SELECT s.*, r.title AS recipe_title, u.name AS created_by_name
         FROM shares s
         JOIN recipes r ON r.id = s.recipe_id
         JOIN users u ON u.id = s.created_by_id
         WHERE s.id = ?`
      )
      .get(Number(result.lastInsertRowid))
  );

  return res.status(201).json({ share });
});

router.post('/:id/revoke', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid share ID.' });
  }
  const db = getDb();
  const row = plain(
    db
      .prepare(
        `SELECT s.*, r.family_id, r.author_id
         FROM shares s
         JOIN recipes r ON r.id = s.recipe_id
         WHERE s.id = ?`
      )
      .get(id)
  );
  if (!row || row.family_id !== req.user.family_id) {
    return res.status(404).json({ error: 'Share link not found.' });
  }
  if (req.user.role !== 'admin' && req.user.id !== row.created_by_id && !canModifyRecipe(req.user, row)) {
    return res.status(403).json({ error: 'You are not authorized to revoke this share link.' });
  }

  db.prepare(`UPDATE shares SET revoked_at = datetime('now') WHERE id = ?`).run(id);
  const updated = plain(db.prepare(`SELECT * FROM shares WHERE id = ?`).get(id));
  return res.json({ share: updated });
});

export default router;
