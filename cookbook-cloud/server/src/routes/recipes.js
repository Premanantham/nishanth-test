import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { Router } from 'express';
import { COOKING_PREFERENCES, getDb, getUploadDir, plain, plainAll, runInTransaction } from '../db.js';
import { canModifyRecipe, requireAuth } from '../auth.js';
import { parseQuantityString, parseRecipeText } from '../parser.js';
import { cleanString, parseNonNegativeInt, parsePositiveNumber, sanitizeFilename, sanitizeTags } from '../validation.js';
import { runCloudOcr } from '../ocr.js';

const router = Router();

const ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = getUploadDir();
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME.get(file.mimetype) || '.png';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `recipe-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, and WebP images are allowed.'));
    }
    cb(null, true);
  },
});

function safeParseJsonArray(str) {
  try {
    const parsed = JSON.parse(str || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hydrateRecipe(db, row, userId, { includeDetails = false } = {}) {
  if (!row) return null;
  const fav = db.prepare(`SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?`).get(userId, row.id);
  const favCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM favorites WHERE recipe_id = ?`).get(row.id);
  const shareCountRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM shares WHERE recipe_id = ? AND revoked_at IS NULL`)
    .get(row.id);
  const ingCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM ingredients WHERE recipe_id = ?`).get(row.id);

  const hydrated = {
    id: row.id,
    family_id: row.family_id,
    author_id: row.author_id,
    author_name: row.author_name || 'Family Member',
    author_role_title: row.author_role_title || 'Family Cook',
    author_avatar_color: row.author_avatar_color || '#B84A32',
    updated_by_id: row.updated_by_id,
    updated_by_name: row.updated_by_name || null,
    title: row.title,
    description: row.description || '',
    category_slug: row.category_slug,
    category_name: row.category_name || row.category_slug,
    category_color: row.category_color || '#B84A32',
    servings: Number(row.servings || 4),
    prep_time_min: Number(row.prep_time_min || 0),
    cook_time_min: Number(row.cook_time_min || 0),
    total_time_min: Number(row.prep_time_min || 0) + Number(row.cook_time_min || 0),
    difficulty: row.difficulty || 'Medium',
    tags: safeParseJsonArray(row.tags_json),
    tips: row.tips || '',
    story: row.story || '',
    story_author: row.story_author || '',
    story_occasion: row.story_occasion || '',
    origin_year: row.origin_year || '',
    original_image_path: row.original_image_path || null,
    processed_image_path: row.processed_image_path || null,
    raw_ocr_text: row.raw_ocr_text || '',
    ocr_confidence: row.ocr_confidence,
    ocr_engine: row.ocr_engine || null,
    source_type: row.source_type || 'manual',
    is_sample: Boolean(row.is_sample),
    is_favorite: Boolean(fav),
    favorite_count: Number(favCountRow?.cnt || 0),
    active_share_count: Number(shareCountRow?.cnt || 0),
    ingredient_count: Number(ingCountRow?.cnt || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  if (includeDetails) {
    hydrated.ingredients = plainAll(
      db
        .prepare(
          `SELECT id, sort_order, quantity, quantity_text, unit, name, notes
           FROM ingredients
           WHERE recipe_id = ?
           ORDER BY sort_order ASC, id ASC`
        )
        .all(row.id)
    );
    hydrated.steps = plainAll(
      db
        .prepare(
          `SELECT id, step_number, instruction, timer_minutes
           FROM steps
           WHERE recipe_id = ?
           ORDER BY step_number ASC, id ASC`
        )
        .all(row.id)
    );
  }
  return hydrated;
}

const BASE_RECIPE_SELECT = `
  SELECT r.*,
         u.name AS author_name,
         u.family_role_title AS author_role_title,
         u.avatar_color AS author_avatar_color,
         ub.name AS updated_by_name,
         c.name AS category_name,
         c.color AS category_color
  FROM recipes r
  JOIN users u ON u.id = r.author_id
  LEFT JOIN users ub ON ub.id = r.updated_by_id
  LEFT JOIN categories c ON c.slug = r.category_slug
`;

function validateCategorySlug(db, slug) {
  const cleaned = cleanString(slug || 'dinner', 40).toLowerCase();
  const row = db.prepare(`SELECT slug FROM categories WHERE slug = ?`).get(cleaned);
  return row ? row.slug : 'dinner';
}

function normalizeIngredients(rawIngredients) {
  if (!Array.isArray(rawIngredients)) return [];
  const out = [];
  for (let i = 0; i < rawIngredients.length; i++) {
    const item = rawIngredients[i] || {};
    const name = cleanString(item.name, 200);
    if (!name) continue;
    let quantity = null;
    let quantity_text = cleanString(item.quantity_text ?? (item.quantity != null ? String(item.quantity) : ''), 40);
    if (quantity_text) {
      const parsed = parseQuantityString(quantity_text);
      quantity = parsed.numeric;
      quantity_text = parsed.text;
    } else if (item.quantity !== null && item.quantity !== undefined && item.quantity !== '') {
      const n = Number(item.quantity);
      if (Number.isFinite(n)) {
        quantity = n;
        quantity_text = String(n);
      }
    }
    out.push({
      sort_order: i + 1,
      quantity,
      quantity_text,
      unit: cleanString(item.unit, 40),
      name,
      notes: cleanString(item.notes, 200),
    });
  }
  return out;
}

function normalizeSteps(rawSteps) {
  if (!Array.isArray(rawSteps)) return [];
  const out = [];
  for (const item of rawSteps) {
    const instruction =
      typeof item === 'string' ? cleanString(item, 2000) : cleanString(item?.instruction, 2000);
    if (!instruction) continue;
    const rawTimer = typeof item === 'object' ? item?.timer_minutes : null;
    const timer =
      rawTimer === null || rawTimer === undefined || rawTimer === ''
        ? null
        : parseNonNegativeInt(rawTimer, null, 1440) || null;
    out.push({
      step_number: out.length + 1,
      instruction,
      timer_minutes: timer,
    });
  }
  return out;
}

function isSafeImagePath(p) {
  if (!p || typeof p !== 'string') return false;
  if (!p.startsWith('/uploads/')) return false;
  const filename = p.slice('/uploads/'.length);
  return sanitizeFilename(filename) === filename && !filename.includes('..');
}

function maybeDeleteUploadedFile(db, imagePath) {
  if (!isSafeImagePath(imagePath)) return;
  const filename = path.basename(imagePath);
  if (filename.startsWith('sample-')) return;
  const stillUsed = db
    .prepare(`SELECT 1 FROM recipes WHERE original_image_path = ? OR processed_image_path = ? LIMIT 1`)
    .get(imagePath, imagePath);
  if (stillUsed) return;
  const fullPath = path.join(getUploadDir(), filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup error
    }
  }
}

router.use(requireAuth);

router.get('/meta/categories', (req, res) => {
  const db = getDb();
  const categories = plainAll(
    db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(*) FROM recipes r WHERE r.family_id = ? AND r.category_slug = c.slug) AS recipe_count
         FROM categories c
         ORDER BY c.sort_order ASC`
      )
      .all(req.user.family_id)
  );
  return res.json({ categories, preferences: COOKING_PREFERENCES });
});

router.get('/meta/dashboard', (req, res) => {
  const db = getDb();
  const familyId = req.user.family_id;

  const stats = {
    total_recipes: Number(
      db.prepare(`SELECT COUNT(*) AS cnt FROM recipes WHERE family_id = ?`).get(familyId)?.cnt || 0
    ),
    scanned_recipes: Number(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM recipes WHERE family_id = ? AND (original_image_path IS NOT NULL OR source_type = 'ocr')`
        )
        .get(familyId)?.cnt || 0
    ),
    stories_count: Number(
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM recipes WHERE family_id = ? AND LENGTH(TRIM(COALESCE(story, ''))) > 0`)
        .get(familyId)?.cnt || 0
    ),
    favorites_count: Number(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM favorites f JOIN recipes r ON r.id = f.recipe_id WHERE f.user_id = ? AND r.family_id = ?`
        )
        .get(req.user.id, familyId)?.cnt || 0
    ),
    active_shares_count: Number(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM shares s JOIN recipes r ON r.id = s.recipe_id WHERE r.family_id = ? AND s.revoked_at IS NULL`
        )
        .get(familyId)?.cnt || 0
    ),
    family_members_count: Number(
      db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE family_id = ?`).get(familyId)?.cnt || 0
    ),
  };

  const categories = plainAll(
    db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(*) FROM recipes r WHERE r.family_id = ? AND r.category_slug = c.slug) AS recipe_count
         FROM categories c
         ORDER BY c.sort_order ASC`
      )
      .all(familyId)
  );

  const recentRows = plainAll(
    db
      .prepare(`${BASE_RECIPE_SELECT} WHERE r.family_id = ? ORDER BY r.created_at DESC, r.id DESC LIMIT 6`)
      .all(familyId)
  );

  const favoriteRows = plainAll(
    db
      .prepare(
        `${BASE_RECIPE_SELECT}
         JOIN favorites f ON f.recipe_id = r.id AND f.user_id = ?
         WHERE r.family_id = ?
         ORDER BY f.created_at DESC
         LIMIT 4`
      )
      .all(req.user.id, familyId)
  );

  const storyRows = plainAll(
    db
      .prepare(
        `${BASE_RECIPE_SELECT}
         WHERE r.family_id = ? AND LENGTH(TRIM(COALESCE(r.story, ''))) > 0
         ORDER BY r.origin_year ASC, r.created_at DESC
         LIMIT 4`
      )
      .all(familyId)
  );

  return res.json({
    stats,
    categories,
    recent: recentRows.map((row) => hydrateRecipe(db, row, req.user.id)),
    favorites: favoriteRows.map((row) => hydrateRecipe(db, row, req.user.id)),
    stories: storyRows.map((row) => hydrateRecipe(db, row, req.user.id)),
  });
});

router.get('/meta/samples', (_req, res) => {
  const uploadDir = getUploadDir();
  const sampleFiles = [
    {
      id: 'sample-card-pancakes',
      title: "Abuela's Cinnamon Buttermilk Pancakes",
      url: '/uploads/sample-cinnamon-pancakes.png',
      note: 'Warm heirloom breakfast card with clear handwriting and fractions.',
    },
    {
      id: 'sample-card-soup',
      title: 'Roasted Tomato Basil Soup',
      url: '/uploads/sample-tomato-soup.png',
      note: 'Slightly tilted aged index card ideal for testing deskew + contrast boost.',
    },
    {
      id: 'sample-card-lemon-cake',
      title: "Aunt Sofia's Lemon Olive Oil Cake",
      url: '/uploads/sample-lemon-cake.png',
      note: 'Cream recipe card featuring ingredients, steps, tip, and story.',
    },
  ].filter((item) => fs.existsSync(path.join(uploadDir, path.basename(item.url))));

  return res.json({ samples: sampleFiles });
});

router.post('/parse-text', (req, res) => {
  const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
  if (!rawText.trim()) {
    return res.status(400).json({ error: 'Please provide recipe text to extract.' });
  }
  const parsed = parseRecipeText(rawText);
  return res.json({ parsed });
});

router.post('/ocr-cloud', async (req, res) => {
  try {
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/png';
    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }
    const result = await runCloudOcr(imageBase64, mimeType);
    return res.json({ ...result, parsed: parseRecipeText(result.text) });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/upload-image', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }
    return res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  });
});

router.get('/', (req, res) => {
  const db = getDb();
  const q = cleanString(req.query.q || '', 120);
  const category = cleanString(req.query.category || '', 40).toLowerCase();
  const ingredient = cleanString(req.query.ingredient || '', 80);
  const tag = cleanString(req.query.tag || '', 40);
  const source = cleanString(req.query.source || '', 20);
  const favoritesOnly = req.query.favorites === '1' || req.query.favorites === 'true';
  const maxTimeRaw = req.query.maxTime ? Number(req.query.maxTime) : null;
  const sort = cleanString(req.query.sort || 'newest', 30);

  const where = ['r.family_id = ?'];
  const params = [req.user.family_id];

  if (category && category !== 'all') {
    where.push('r.category_slug = ?');
    params.push(category);
  }

  if (source === 'ocr' || source === 'manual') {
    where.push('r.source_type = ?');
    params.push(source);
  }

  if (favoritesOnly) {
    where.push('EXISTS (SELECT 1 FROM favorites f WHERE f.recipe_id = r.id AND f.user_id = ?)');
    params.push(req.user.id);
  }

  if (Number.isFinite(maxTimeRaw) && maxTimeRaw > 0) {
    where.push('(r.prep_time_min + r.cook_time_min) <= ? AND (r.prep_time_min + r.cook_time_min) > 0');
    params.push(maxTimeRaw);
  }

  if (ingredient) {
    const ingPattern = `%${ingredient}%`;
    where.push('EXISTS (SELECT 1 FROM ingredients i WHERE i.recipe_id = r.id AND i.name LIKE ? COLLATE NOCASE)');
    params.push(ingPattern);
  }

  if (tag) {
    where.push('LOWER(r.tags_json) LIKE ?');
    params.push(`%"${tag.toLowerCase()}"%`);
  }

  if (q) {
    const pat = `%${q}%`;
    where.push(`(
      r.title LIKE ? COLLATE NOCASE OR
      r.description LIKE ? COLLATE NOCASE OR
      r.tips LIKE ? COLLATE NOCASE OR
      r.story LIKE ? COLLATE NOCASE OR
      r.story_author LIKE ? COLLATE NOCASE OR
      r.tags_json LIKE ? COLLATE NOCASE OR
      u.name LIKE ? COLLATE NOCASE OR
      EXISTS (SELECT 1 FROM ingredients i WHERE i.recipe_id = r.id AND (i.name LIKE ? COLLATE NOCASE OR i.notes LIKE ? COLLATE NOCASE)) OR
      EXISTS (SELECT 1 FROM steps s WHERE s.recipe_id = r.id AND s.instruction LIKE ? COLLATE NOCASE)
    )`);
    params.push(pat, pat, pat, pat, pat, pat, pat, pat, pat, pat);
  }

  let orderBy = 'r.created_at DESC, r.id DESC';
  switch (sort) {
    case 'oldest':
      orderBy = 'r.created_at ASC, r.id ASC';
      break;
    case 'updated':
      orderBy = 'r.updated_at DESC, r.id DESC';
      break;
    case 'title':
      orderBy = 'r.title COLLATE NOCASE ASC';
      break;
    case 'quickest':
      orderBy = 'CASE WHEN (r.prep_time_min + r.cook_time_min) = 0 THEN 99999 ELSE (r.prep_time_min + r.cook_time_min) END ASC, r.title ASC';
      break;
    case 'favorites':
      orderBy = '(SELECT COUNT(*) FROM favorites f WHERE f.recipe_id = r.id) DESC, r.created_at DESC';
      break;
    default:
      break;
  }

  const sql = `${BASE_RECIPE_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`;
  const rows = plainAll(db.prepare(sql).all(...params));
  const recipes = rows.map((row) => hydrateRecipe(db, row, req.user.id));
  return res.json({ recipes, total: recipes.length });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid recipe ID.' });
  }
  const db = getDb();
  const row = plain(
    db.prepare(`${BASE_RECIPE_SELECT} WHERE r.id = ? AND r.family_id = ?`).get(id, req.user.family_id)
  );
  if (!row) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }
  const recipe = hydrateRecipe(db, row, req.user.id, { includeDetails: true });
  recipe.can_edit = canModifyRecipe(req.user, row);
  return res.json({ recipe });
});

router.post('/', (req, res) => {
  const db = getDb();
  const title = cleanString(req.body?.title, 160);
  if (!title) {
    return res.status(400).json({ error: 'Recipe title is required.' });
  }

  const description = cleanString(req.body?.description, 600);
  const categorySlug = validateCategorySlug(db, req.body?.category_slug);
  const servings = parsePositiveNumber(req.body?.servings, 4);
  const prepTimeMin = parseNonNegativeInt(req.body?.prep_time_min, 0);
  const cookTimeMin = parseNonNegativeInt(req.body?.cook_time_min, 0);
  const difficulty = ['Easy', 'Medium', 'Heirloom'].includes(req.body?.difficulty)
    ? req.body.difficulty
    : 'Medium';
  const tags = sanitizeTags(req.body?.tags);
  const tips = cleanString(req.body?.tips, 2500);
  const story = cleanString(req.body?.story, 4000);
  const storyAuthor = cleanString(req.body?.story_author, 120);
  const storyOccasion = cleanString(req.body?.story_occasion, 120);
  const originYear = cleanString(req.body?.origin_year, 20);
  const originalImagePath = isSafeImagePath(req.body?.original_image_path) ? req.body.original_image_path : null;
  const processedImagePath = isSafeImagePath(req.body?.processed_image_path) ? req.body.processed_image_path : null;
  const rawOcrText = cleanString(req.body?.raw_ocr_text, 15000);
  const ocrConfidence =
    typeof req.body?.ocr_confidence === 'number' && Number.isFinite(req.body.ocr_confidence)
      ? Math.max(0, Math.min(100, Math.round(req.body.ocr_confidence * 10) / 10))
      : null;
  const ocrEngine = cleanString(req.body?.ocr_engine, 60) || null;
  const sourceType = req.body?.source_type === 'ocr' ? 'ocr' : 'manual';
  const ingredients = normalizeIngredients(req.body?.ingredients);
  const steps = normalizeSteps(req.body?.steps);

  const newId = runInTransaction(db, () => {
    const result = db
      .prepare(
        `INSERT INTO recipes (
          family_id, author_id, updated_by_id, title, description, category_slug,
          servings, prep_time_min, cook_time_min, difficulty, tags_json,
          tips, story, story_author, story_occasion, origin_year,
          original_image_path, processed_image_path, raw_ocr_text, ocr_confidence, ocr_engine, source_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.family_id,
        req.user.id,
        req.user.id,
        title,
        description,
        categorySlug,
        servings,
        prepTimeMin,
        cookTimeMin,
        difficulty,
        JSON.stringify(tags),
        tips,
        story,
        storyAuthor,
        storyOccasion,
        originYear,
        originalImagePath,
        processedImagePath,
        rawOcrText,
        ocrConfidence,
        ocrEngine,
        sourceType
      );
    const id = Number(result.lastInsertRowid);

    const insertIng = db.prepare(
      `INSERT INTO ingredients (recipe_id, sort_order, quantity, quantity_text, unit, name, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ing of ingredients) {
      insertIng.run(id, ing.sort_order, ing.quantity, ing.quantity_text, ing.unit, ing.name, ing.notes);
    }

    const insertStep = db.prepare(
      `INSERT INTO steps (recipe_id, step_number, instruction, timer_minutes)
       VALUES (?, ?, ?, ?)`
    );
    for (const st of steps) {
      insertStep.run(id, st.step_number, st.instruction, st.timer_minutes);
    }
    return id;
  });

  const createdRow = plain(db.prepare(`${BASE_RECIPE_SELECT} WHERE r.id = ?`).get(newId));
  const recipe = hydrateRecipe(db, createdRow, req.user.id, { includeDetails: true });
  recipe.can_edit = true;
  return res.status(201).json({ recipe });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid recipe ID.' });
  }
  const db = getDb();
  const existing = plain(db.prepare(`SELECT * FROM recipes WHERE id = ? AND family_id = ?`).get(id, req.user.family_id));
  if (!existing) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }
  if (!canModifyRecipe(req.user, existing)) {
    return res.status(403).json({ error: 'Only the recipe creator or a family admin can edit this recipe.' });
  }

  const title = cleanString(req.body?.title ?? existing.title, 160);
  if (!title) {
    return res.status(400).json({ error: 'Recipe title is required.' });
  }
  const description = req.body?.description !== undefined ? cleanString(req.body.description, 600) : existing.description;
  const categorySlug =
    req.body?.category_slug !== undefined
      ? validateCategorySlug(db, req.body.category_slug)
      : existing.category_slug;
  const servings = req.body?.servings !== undefined ? parsePositiveNumber(req.body.servings, existing.servings) : existing.servings;
  const prepTimeMin = req.body?.prep_time_min !== undefined ? parseNonNegativeInt(req.body.prep_time_min, existing.prep_time_min) : existing.prep_time_min;
  const cookTimeMin = req.body?.cook_time_min !== undefined ? parseNonNegativeInt(req.body.cook_time_min, existing.cook_time_min) : existing.cook_time_min;
  const difficulty =
    req.body?.difficulty && ['Easy', 'Medium', 'Heirloom'].includes(req.body.difficulty)
      ? req.body.difficulty
      : existing.difficulty;
  const tags = req.body?.tags !== undefined ? sanitizeTags(req.body.tags) : safeParseJsonArray(existing.tags_json);
  const tips = req.body?.tips !== undefined ? cleanString(req.body.tips, 2500) : existing.tips;
  const story = req.body?.story !== undefined ? cleanString(req.body.story, 4000) : existing.story;
  const storyAuthor = req.body?.story_author !== undefined ? cleanString(req.body.story_author, 120) : existing.story_author;
  const storyOccasion = req.body?.story_occasion !== undefined ? cleanString(req.body.story_occasion, 120) : existing.story_occasion;
  const originYear = req.body?.origin_year !== undefined ? cleanString(req.body.origin_year, 20) : existing.origin_year;
  const originalImagePath =
    req.body?.original_image_path === null
      ? null
      : isSafeImagePath(req.body?.original_image_path)
      ? req.body.original_image_path
      : existing.original_image_path;
  const processedImagePath =
    req.body?.processed_image_path === null
      ? null
      : isSafeImagePath(req.body?.processed_image_path)
      ? req.body.processed_image_path
      : existing.processed_image_path;
  const rawOcrText = req.body?.raw_ocr_text !== undefined ? cleanString(req.body.raw_ocr_text, 15000) : existing.raw_ocr_text;

  runInTransaction(db, () => {
    db.prepare(
      `UPDATE recipes
       SET title = ?, description = ?, category_slug = ?, servings = ?,
           prep_time_min = ?, cook_time_min = ?, difficulty = ?, tags_json = ?,
           tips = ?, story = ?, story_author = ?, story_occasion = ?, origin_year = ?,
           original_image_path = ?, processed_image_path = ?, raw_ocr_text = ?,
           updated_by_id = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      title,
      description,
      categorySlug,
      servings,
      prepTimeMin,
      cookTimeMin,
      difficulty,
      JSON.stringify(tags),
      tips,
      story,
      storyAuthor,
      storyOccasion,
      originYear,
      originalImagePath,
      processedImagePath,
      rawOcrText,
      req.user.id,
      id
    );

    if (Array.isArray(req.body?.ingredients)) {
      db.prepare(`DELETE FROM ingredients WHERE recipe_id = ?`).run(id);
      const insertIng = db.prepare(
        `INSERT INTO ingredients (recipe_id, sort_order, quantity, quantity_text, unit, name, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ing of normalizeIngredients(req.body.ingredients)) {
        insertIng.run(id, ing.sort_order, ing.quantity, ing.quantity_text, ing.unit, ing.name, ing.notes);
      }
    }

    if (Array.isArray(req.body?.steps)) {
      db.prepare(`DELETE FROM steps WHERE recipe_id = ?`).run(id);
      const insertStep = db.prepare(
        `INSERT INTO steps (recipe_id, step_number, instruction, timer_minutes)
         VALUES (?, ?, ?, ?)`
      );
      for (const st of normalizeSteps(req.body.steps)) {
        insertStep.run(id, st.step_number, st.instruction, st.timer_minutes);
      }
    }
  });

  if (existing.original_image_path && existing.original_image_path !== originalImagePath) {
    maybeDeleteUploadedFile(db, existing.original_image_path);
  }
  if (existing.processed_image_path && existing.processed_image_path !== processedImagePath) {
    maybeDeleteUploadedFile(db, existing.processed_image_path);
  }

  const updatedRow = plain(db.prepare(`${BASE_RECIPE_SELECT} WHERE r.id = ?`).get(id));
  const recipe = hydrateRecipe(db, updatedRow, req.user.id, { includeDetails: true });
  recipe.can_edit = true;
  return res.json({ recipe });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid recipe ID.' });
  }
  const db = getDb();
  const existing = plain(db.prepare(`SELECT * FROM recipes WHERE id = ? AND family_id = ?`).get(id, req.user.family_id));
  if (!existing) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }
  if (!canModifyRecipe(req.user, existing)) {
    return res.status(403).json({ error: 'Only the recipe creator or a family admin can delete this recipe.' });
  }

  db.prepare(`DELETE FROM recipes WHERE id = ?`).run(id);
  if (existing.original_image_path) maybeDeleteUploadedFile(db, existing.original_image_path);
  if (existing.processed_image_path) maybeDeleteUploadedFile(db, existing.processed_image_path);
  return res.json({ ok: true });
});

router.post('/:id/favorite', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid recipe ID.' });
  }
  const db = getDb();
  const recipe = db.prepare(`SELECT id FROM recipes WHERE id = ? AND family_id = ?`).get(id, req.user.family_id);
  if (!recipe) {
    return res.status(404).json({ error: 'Recipe not found.' });
  }

  const existing = db.prepare(`SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?`).get(req.user.id, id);
  let isFavorite;
  if (existing) {
    db.prepare(`DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?`).run(req.user.id, id);
    isFavorite = false;
  } else {
    db.prepare(`INSERT INTO favorites (user_id, recipe_id) VALUES (?, ?)`).run(req.user.id, id);
    isFavorite = true;
  }
  const count = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM favorites WHERE recipe_id = ?`).get(id)?.cnt || 0);
  return res.json({ is_favorite: isFavorite, favorite_count: count });
});

export default router;
