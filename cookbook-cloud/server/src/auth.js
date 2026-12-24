import crypto from 'node:crypto';
import { getDb, plain } from './db.js';

export const SESSION_COOKIE_NAME = 'cc_session';
const SESSION_TTL_DAYS = 14;
const SCRYPT_KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, keyBuf.length);
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateJoinCode(familyName = 'FAM') {
  const prefix = familyName
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(3, 'K');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  return `${prefix}-${rand}`;
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId) {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  // Opportunistic cleanup of expired sessions
  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(new Date().toISOString());
  db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`).run(
    tokenHash,
    userId,
    expiresAt
  );
  return { token: rawToken, expiresAt };
}

export function destroySession(rawToken) {
  if (!rawToken) return;
  const db = getDb();
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSessionToken(rawToken));
}

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function extractToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function setSessionCookie(res, token) {
  const isSecure = String(process.env.COOKIE_SECURE || 'false').toLowerCase() === 'true';
  const maxAge = SESSION_TTL_DAYS * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function getPublicUser(userRow) {
  if (!userRow) return null;
  const db = getDb();
  const family = plain(
    db.prepare(`SELECT id, name, motto, origin, join_code, created_at FROM families WHERE id = ?`).get(
      userRow.family_id
    )
  );
  return {
    id: userRow.id,
    family_id: userRow.family_id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    family_role_title: userRow.family_role_title || 'Family Cook',
    bio: userRow.bio || '',
    favorite_cuisine: userRow.favorite_cuisine || '',
    avatar_color: userRow.avatar_color || '#B84A32',
    created_at: userRow.created_at,
    family: family
      ? {
          id: family.id,
          name: family.name,
          motto: family.motto || '',
          origin: family.origin || '',
          join_code: userRow.role === 'admin' ? family.join_code : undefined,
          has_join_code: Boolean(family.join_code),
          created_at: family.created_at,
        }
      : null,
  };
}

export function getUserFromRequest(req) {
  const token = extractToken(req);
  if (!token) return null;
  const db = getDb();
  const tokenHash = hashSessionToken(token);
  const row = plain(
    db
      .prepare(
        `SELECT u.*, s.expires_at AS session_expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash)
  );
  if (!row) return null;
  if (new Date(row.session_expires_at).getTime() < Date.now()) {
    destroySession(token);
    return null;
  }
  return row;
}

export function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.user = user;
  req.sessionToken = extractToken(req);
  next();
}

export function canModifyRecipe(user, recipe) {
  if (!user || !recipe) return false;
  if (user.family_id !== recipe.family_id) return false;
  return user.role === 'admin' || user.id === recipe.author_id;
}
