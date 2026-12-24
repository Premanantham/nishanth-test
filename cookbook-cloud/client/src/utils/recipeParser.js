const UNICODE_FRACTIONS = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6,
  '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

const UNIT_ALIASES = new Map([
  ['cup', 'cup'], ['cups', 'cups'], ['c', 'cup'], ['c.', 'cup'],
  ['tbsp', 'tbsp'], ['tbs', 'tbsp'], ['tbsp.', 'tbsp'], ['tablespoon', 'tbsp'], ['tablespoons', 'tbsp'],
  ['tsp', 'tsp'], ['tsp.', 'tsp'], ['teaspoon', 'tsp'], ['teaspoons', 'tsp'],
  ['oz', 'oz'], ['oz.', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'],
  ['lb', 'lb'], ['lbs', 'lbs'], ['lb.', 'lb'], ['pound', 'lb'], ['pounds', 'lbs'],
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'], ['kg', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
  ['ml', 'ml'], ['l', 'L'], ['pt', 'pt'], ['pint', 'pint'], ['qt', 'qt'], ['quart', 'quart'],
  ['clove', 'clove'], ['cloves', 'cloves'], ['slice', 'slice'], ['slices', 'slices'],
  ['piece', 'piece'], ['pieces', 'pieces'], ['can', 'can'], ['cans', 'cans'],
  ['jar', 'jar'], ['jars', 'jars'], ['pkg', 'package'], ['package', 'package'],
  ['stick', 'stick'], ['sticks', 'sticks'], ['bunch', 'bunch'], ['sprig', 'sprig'],
  ['pinch', 'pinch'], ['dash', 'dash'], ['small', 'small'], ['medium', 'medium'], ['large', 'large'],
]);

const CATEGORY_KEYWORDS = [
  { slug: 'breakfast', words: ['pancake', 'waffle', 'oatmeal', 'granola', 'egg', 'omelet', 'frittata', 'breakfast', 'muffin', 'french toast', 'syrup', 'brunch'] },
  { slug: 'desserts', words: ['pie', 'cake', 'cookie', 'brownie', 'tart', 'pudding', 'flan', 'cobbler', 'crisp', 'chocolate', 'vanilla', 'dessert', 'cheesecake', 'churro'] },
  { slug: 'baking', words: ['bread', 'sourdough', 'loaf', 'biscuit', 'scone', 'roll', 'yeast', 'flour', 'dough', 'bake', 'focaccia', 'cornbread', 'brioche'] },
  { slug: 'soups', words: ['soup', 'stew', 'broth', 'chowder', 'bisque', 'chili', 'pozole', 'gumbo', 'ramen', 'stock'] },
  { slug: 'drinks', words: ['tea', 'coffee', 'lemonade', 'cider', 'punch', 'smoothie', 'horchata', 'agua fresca', 'cocktail', 'drink', 'juice', 'latte'] },
  { slug: 'appetizers', words: ['dip', 'salsa', 'guacamole', 'bruschetta', 'appetizer', 'starter', 'skewer', 'wings', 'nachos', 'empanada', 'hummus'] },
  { slug: 'lunch', words: ['salad', 'sandwich', 'wrap', 'panini', 'lunch', 'bowl', 'vinaigrette', 'quesadilla', 'slaw'] },
  { slug: 'holidays', words: ['christmas', 'thanksgiving', 'easter', 'holiday', 'tamale', 'turkey', 'cranberry', 'stuffing', 'eggnog', 'feast'] },
];

export function parseQuantityString(raw) {
  if (!raw || typeof raw !== 'string') return { numeric: null, text: '' };
  let cleaned = raw.trim();
  for (const [glyph, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (cleaned.includes(glyph)) {
      cleaned = cleaned.replace(new RegExp(glyph, 'g'), ` ${val} `).trim();
      const parts = cleaned.split(/\s+/).map(Number);
      if (parts.every((n) => Number.isFinite(n))) {
        return { numeric: Math.round(parts.reduce((a, b) => a + b, 0) * 1000) / 1000, text: raw.trim() };
      }
    }
  }
  const mixed = cleaned.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed && Number(mixed[3]) !== 0) {
    return { numeric: Math.round((Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])) * 1000) / 1000, text: `${mixed[1]} ${mixed[2]}/${mixed[3]}` };
  }
  const frac = cleaned.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac && Number(frac[2]) !== 0) {
    return { numeric: Math.round((Number(frac[1]) / Number(frac[2])) * 1000) / 1000, text: `${frac[1]}/${frac[2]}` };
  }
  const num = cleaned.match(/^(\d+(?:\.\d+)?)$/);
  if (num) return { numeric: Number(num[1]), text: num[1] };
  return { numeric: null, text: cleaned };
}

export function parseIngredientLine(line) {
  const original = String(line || '').replace(/^[\s•*\-–—□☐✓]+/, '').replace(/\s+/g, ' ').trim();
  if (!original) return null;
  const qtyRe = /^((?:\d+\s+\d+\s*\/\s*\d+)|(?:\d+\s*\/\s*\d+)|(?:\d+(?:\.\d+)?\s*[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])|(?:[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])|(?:\d+(?:\.\d+)?))\s*(.*)$/;
  let quantity = null;
  let quantity_text = '';
  let rest = original;
  const m = original.match(qtyRe);
  if (m) {
    const pq = parseQuantityString(m[1]);
    quantity = pq.numeric;
    quantity_text = pq.text;
    rest = m[2].trim();
  }
  let unit = '';
  const words = rest.split(/\s+/);
  if (words.length > 1) {
    const first = words[0].toLowerCase().replace(/,$/, '');
    if (UNIT_ALIASES.has(first)) {
      unit = UNIT_ALIASES.get(first);
      rest = words.slice(1).join(' ').trim();
    }
  }
  rest = rest.replace(/^of\s+/i, '');
  let name = rest;
  let notes = '';
  const ci = rest.indexOf(',');
  if (ci > 0) {
    name = rest.slice(0, ci).trim();
    notes = rest.slice(ci + 1).trim();
  }
  return { quantity, quantity_text, unit, name: name || original, notes };
}

function parseMinutes(text) {
  let total = 0;
  const hr = text.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/i);
  const mn = text.match(/(\d+)\s*(?:min|mins|minute|minutes)\b/i);
  if (hr) total += Math.round(Number(hr[1]) * 60);
  if (mn) total += Number(mn[1]);
  return total;
}

function detectTimer(inst) {
  const m = inst.match(/\b(\d+)\s*(?:-\s*\d+\s*)?(minutes?|mins?|hours?|hrs?)\b/i);
  if (!m) return null;
  const v = Number(m[1]);
  return /hour|hr/i.test(m[2]) ? Math.round(v * 60) : v;
}

function guessCategory(title = '', body = '') {
  const matches = (text, words) =>
    words.some((w) => (w.includes(' ') ? text.includes(w) : new RegExp(`\\b${w}s?\\b`, 'i').test(text)));
  const t = String(title).toLowerCase();
  const b = String(body).toLowerCase();
  for (const c of CATEGORY_KEYWORDS) if (matches(t, c.words)) return c.slug;
  for (const c of CATEGORY_KEYWORDS) if (matches(b, c.words)) return c.slug;
  return 'dinner';
}

export function parseRecipeText(rawText = '') {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) {
    return { title: '', description: '', category_slug: 'dinner', servings: 4, prep_time_min: 0, cook_time_min: 0, story_author: '', origin_year: '', story_occasion: '', ingredients: [], steps: [], tips: '', story: '', tags: ['Heirloom'] };
  }
  let title = '';
  let servings = 4;
  let prep_time_min = 0;
  let cook_time_min = 0;
  let story_author = '';
  let origin_year = '';
  let section = 'header';
  const headerNotes = [];
  const ingredientLines = [];
  const stepLines = [];
  const tipLines = [];
  const storyLines = [];

  for (const line of lines) {
    if (section === 'header') {
      let meta = false;
      const is = line.match(/\b(?:serves?|servings?|yield|makes)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
      if (is) { servings = Math.max(1, Number(is[1])); meta = true; }
      const ip = line.match(/\bprep(?:\s*time)?\s*[:\-]\s*(\d+(?:\.\d+)?\s*(?:hrs?|hours?|mins?|minutes?))/i);
      if (ip) { prep_time_min = parseMinutes(ip[1]) || prep_time_min; meta = true; }
      const ic = line.match(/\b(?:cook|bake)(?:\s*time)?\s*[:\-]\s*(\d+(?:\.\d+)?\s*(?:hrs?|hours?|mins?|minutes?))/i);
      if (ic) { cook_time_min = parseMinutes(ic[1]) || cook_time_min; meta = true; }
      const inf = line.match(/\b(?:from the kitchen of|recipe by|contributor|by)\s*[:\-]\s*([^|]+)$/i);
      if (inf && !story_author) {
        story_author = inf[1].trim();
        const yr = story_author.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
        if (yr && !origin_year) origin_year = yr[1];
        meta = true;
      }
      if (meta && title) continue;
    }

    const norm = line.toLowerCase().replace(/[:\-_]+$/g, '').trim();
    if (/^(ingredients?|what you(?:'|’)?ll need)$/.test(norm)) { section = 'ingredients'; continue; }
    if (/^(instructions?|directions?|method|steps?|preparation)$/.test(norm)) { section = 'steps'; continue; }
    if (/^(tips?|cooking tips?|notes?|secrets?)$/.test(norm)) { section = 'tips'; continue; }
    if (/^(story|family story|memories|history)$/.test(norm)) { section = 'story'; continue; }

    if (section === 'header') {
      if (!title) {
        title = line.replace(/^#+\s*/, '').trim();
        const yr = title.match(/\((18\d{2}|19\d{2}|20\d{2})\)/);
        if (yr && !origin_year) origin_year = yr[1];
      } else {
        headerNotes.push(line);
      }
    } else if (section === 'ingredients') {
      ingredientLines.push(line);
    } else if (section === 'steps') {
      stepLines.push(line);
    } else if (section === 'tips') {
      tipLines.push(line.replace(/^[-•*]\s*/, ''));
    } else if (section === 'story') {
      storyLines.push(line);
    }
  }

  const ingredients = ingredientLines.map(parseIngredientLine).filter(Boolean);
  const steps = stepLines.map((raw) => {
    const clean = raw.replace(/^\d+[.)]\s*|^[-•*]\s*/, '').trim();
    return { instruction: clean, timer_minutes: detectTimer(clean) };
  }).filter((s) => s.instruction);

  const fullText = lines.join(' ');
  if (!origin_year) {
    const yr = fullText.match(/\b(19[1-9]\d|20[0-2]\d)\b/);
    if (yr) origin_year = yr[1];
  }
  const tags = ['Heirloom'];
  const lower = fullText.toLowerCase();
  if (/gluten[\s-]?free/.test(lower)) tags.push('Gluten-Free');
  if (/vegetarian/.test(lower)) tags.push('Vegetarian');
  if (/vegan/.test(lower)) tags.push('Vegan');
  if (/dairy[\s-]?free/.test(lower)) tags.push('Dairy-Free');
  if (/spicy|jalape|cayenne/.test(lower)) tags.push('Spicy');
  if (prep_time_min + cook_time_min > 0 && prep_time_min + cook_time_min <= 30) tags.push('Quick Meal');

  return {
    title: title || 'Untitled Heirloom Recipe',
    description: headerNotes.join(' ').slice(0, 260),
    category_slug: guessCategory(title, fullText),
    servings,
    prep_time_min,
    cook_time_min,
    story_author,
    origin_year,
    story_occasion: '',
    ingredients,
    steps,
    tips: tipLines.join(' ').trim(),
    story: storyLines.join(' ').trim(),
    tags: [...new Set(tags)],
  };
}
