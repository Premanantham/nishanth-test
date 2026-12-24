import { Router } from 'express';
import { getDb, plain, plainAll } from '../db.js';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  generateJoinCode,
  getPublicUser,
  hashPassword,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from '../auth.js';
import { cleanString, isValidEmail, validateAvatarColor } from '../validation.js';

const router = Router();

router.post('/register', (req, res) => {
  const db = getDb();
  const name = cleanString(req.body?.name, 100);
  const email = cleanString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const familyName = cleanString(req.body?.family_name, 100);
  const joinCode = cleanString(req.body?.join_code, 30).toUpperCase();
  const familyRoleTitle = cleanString(req.body?.family_role_title, 80) || 'Family Cook';
  const avatarColor = validateAvatarColor(req.body?.avatar_color);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  let familyId;
  let role = 'member';

  if (joinCode) {
    const family = plain(db.prepare(`SELECT id, name FROM families WHERE UPPER(join_code) = ?`).get(joinCode));
    if (!family) {
      return res.status(404).json({ error: 'Family join code not found. Double-check the code or leave it blank to create a new family cookbook.' });
    }
    familyId = family.id;
    role = 'member';
  } else {
    const newFamilyName = familyName || `${name.split(' ')[0]} Family Kitchen`;
    let code = generateJoinCode(newFamilyName);
    while (db.prepare(`SELECT id FROM families WHERE join_code = ?`).get(code)) {
      code = generateJoinCode(newFamilyName);
    }
    const famResult = db
      .prepare(`INSERT INTO families (name, motto, origin, join_code) VALUES (?, ?, ?, ?)`)
      .run(newFamilyName, 'Preserving family flavors and kitchen stories for generations.', '', code);
    familyId = Number(famResult.lastInsertRowid);
    role = 'admin';
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (family_id, name, email, password_hash, role, family_role_title, avatar_color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(familyId, name, email, passwordHash, role, familyRoleTitle, avatarColor);

  const userId = Number(result.lastInsertRowid);
  const userRow = plain(db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId));
  const { token } = createSession(userId);
  setSessionCookie(res, token);

  return res.status(201).json({ user: getPublicUser(userRow), token });
});

router.post('/login', (req, res) => {
  const db = getDb();
  const email = cleanString(req.body?.email, 180).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const userRow = plain(db.prepare(`SELECT * FROM users WHERE email = ?`).get(email));
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const { token } = createSession(userRow.id);
  setSessionCookie(res, token);
  return res.json({ user: getPublicUser(userRow), token });
});

router.post('/logout', (req, res) => {
  // Destroy session token if present
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)cc_session=([^;]+)/);
  if (match) {
    try {
      destroySession(decodeURIComponent(match[1]));
    } catch {
      destroySession(match[1]);
    }
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    destroySession(auth.slice(7).trim());
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: getPublicUser(req.user) });
});

router.put('/profile', requireAuth, (req, res) => {
  const db = getDb();
  const name = cleanString(req.body?.name, 100);
  const familyRoleTitle = cleanString(req.body?.family_role_title, 80);
  const bio = cleanString(req.body?.bio, 400);
  const favoriteCuisine = cleanString(req.body?.favorite_cuisine, 120);
  const avatarColor = validateAvatarColor(req.body?.avatar_color || req.user.avatar_color);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }

  db.prepare(
    `UPDATE users
     SET name = ?, family_role_title = ?, bio = ?, favorite_cuisine = ?, avatar_color = ?
     WHERE id = ?`
  ).run(name, familyRoleTitle || 'Family Cook', bio, favoriteCuisine, avatarColor, req.user.id);

  const updated = plain(db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user.id));
  return res.json({ user: getPublicUser(updated) });
});

router.put('/password', requireAuth, (req, res) => {
  const db = getDb();
  const currentPassword = typeof req.body?.current_password === 'string' ? req.body.current_password : '';
  const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';

  if (!verifyPassword(currentPassword, req.user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashPassword(newPassword), req.user.id);
  return res.json({ ok: true, message: 'Password updated successfully.' });
});

router.get('/family', requireAuth, (req, res) => {
  const db = getDb();
  const family = plain(
    db.prepare(`SELECT id, name, motto, origin, join_code, created_at FROM families WHERE id = ?`).get(
      req.user.family_id
    )
  );
  const members = plainAll(
    db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, u.family_role_title, u.bio, u.favorite_cuisine, u.avatar_color, u.created_at,
                (SELECT COUNT(*) FROM recipes r WHERE r.author_id = u.id) AS recipe_count
         FROM users u
         WHERE u.family_id = ?
         ORDER BY u.role ASC, u.name ASC`
      )
      .all(req.user.family_id)
  );

  return res.json({
    family: family
      ? {
          id: family.id,
          name: family.name,
          motto: family.motto || '',
          origin: family.origin || '',
          join_code: req.user.role === 'admin' ? family.join_code : undefined,
          created_at: family.created_at,
        }
      : null,
    members,
  });
});

router.put('/family', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only family admins can update family cookbook details.' });
  }
  const db = getDb();
  const name = cleanString(req.body?.name, 100);
  const motto = cleanString(req.body?.motto, 240);
  const origin = cleanString(req.body?.origin, 140);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Family name must be at least 2 characters.' });
  }

  db.prepare(`UPDATE families SET name = ?, motto = ?, origin = ? WHERE id = ?`).run(
    name,
    motto,
    origin,
    req.user.family_id
  );

  const family = plain(
    db.prepare(`SELECT id, name, motto, origin, join_code, created_at FROM families WHERE id = ?`).get(
      req.user.family_id
    )
  );
  return res.json({ family });
});

router.post('/family/regenerate-code', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only family admins can regenerate the join code.' });
  }
  const db = getDb();
  const family = plain(db.prepare(`SELECT name FROM families WHERE id = ?`).get(req.user.family_id));
  let code = generateJoinCode(family?.name || 'FAM');
  while (db.prepare(`SELECT id FROM families WHERE join_code = ?`).get(code)) {
    code = generateJoinCode(family?.name || 'FAM');
  }
  db.prepare(`UPDATE families SET join_code = ? WHERE id = ?`).run(code, req.user.family_id);
  return res.json({ join_code: code });
});

export default router;
