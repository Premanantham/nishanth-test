const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim()) && email.trim().length <= 180;
}

export function parsePositiveNumber(value, fallback = 4, min = 0.25, max = 500) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function parseNonNegativeInt(value, fallback = 0, max = 10080) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(max, Math.round(num));
}

export function sanitizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const result = [];
  for (const tag of tags) {
    const cleaned = cleanString(String(tag || ''), 40);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 12) break;
  }
  return result;
}

export function sanitizeFilename(name = '') {
  return name.replace(/[^a-zA-Z0-9._-]/g, '');
}

export function validateAvatarColor(color) {
  const allowed = ['#B84A32', '#3E5C49', '#B8863B', '#7A3E52', '#3F6C70', '#6E5239', '#8A5233'];
  if (typeof color === 'string' && allowed.includes(color.toUpperCase())) return color.toUpperCase();
  if (typeof color === 'string' && allowed.includes(color)) return color;
  return '#B84A32';
}
