const UNICODE_FRACTIONS = {
  '½': 0.5,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 0.25,
  '¾': 0.75,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};

const UNIT_ALIASES = new Map([
  ['cup', 'cup'], ['cups', 'cups'], ['c', 'cup'], ['c.', 'cup'],
  ['tbsp', 'tbsp'], ['tbs', 'tbsp'], ['tbsp.', 'tbsp'], ['tablespoon', 'tbsp'], ['tablespoons', 'tbsp'],
  ['tsp', 'tsp'], ['tsp.', 'tsp'], ['teaspoon', 'tsp'], ['teaspoons', 'tsp'],
  ['oz', 'oz'], ['oz.', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'],
  ['lb', 'lb'], ['lbs', 'lbs'], ['lb.', 'lb'], ['pound', 'lb'], ['pounds', 'lbs'],
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'],
  ['kg', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
  ['ml', 'ml'], ['milliliter', 'ml'], ['milliliters', 'ml'],
  ['l', 'L'], ['liter', 'L'], ['liters', 'L'],
  ['pt', 'pt'], ['pint', 'pint'], ['pints', 'pints'],
  ['qt', 'qt'], ['quart', 'quart'], ['quarts', 'quarts'],
  ['clove', 'clove'], ['cloves', 'cloves'],
  ['slice', 'slice'], ['slices', 'slices'],
  ['piece', 'piece'], ['pieces', 'pieces'],
  ['can', 'can'], ['cans', 'cans'],
  ['jar', 'jar'], ['jars', 'jars'],
  ['pkg', 'package'], ['package', 'package'], ['packages', 'packages'],
  ['stick', 'stick'], ['sticks', 'sticks'],
  ['bunch', 'bunch'], ['bunches', 'bunches'],
  ['sprig', 'sprig'], ['sprigs', 'sprigs'],
  ['pinch', 'pinch'], ['dash', 'dash'],
  ['small', 'small'], ['medium', 'medium'], ['large', 'large'],
  ['head', 'head'], ['heads', 'heads'],
  ['stalk', 'stalk'], ['stalks', 'stalks'],
]);

const CATEGORY_KEYWORDS = [
  { slug: 'breakfast', words: ['pancake', 'waffle', 'oatmeal', 'granola', 'egg', 'omelet', 'frittata', 'breakfast', 'muffin', 'french toast', 'hash', 'syrup', 'cereal', 'brunch'] },
  { slug: 'desserts', words: ['pie', 'cake', 'cookie', 'brownie', 'tart', 'pudding', 'flan', 'cobbler', 'crisp', 'frosting', 'chocolate', 'vanilla', 'dessert', 'sweet', 'cheesecake', 'churro', 'tres leches'] },
  { slug: 'baking', words: ['bread', 'sourdough', 'loaf', 'biscuit', 'scone', 'roll', 'yeast', 'flour', 'dough', 'bake', 'focaccia', 'cornbread', 'brioche'] },
  { slug: 'soups', words: ['soup', 'stew', 'broth', 'chowder', 'bisque', 'chili', 'pozole', 'gumbo', 'ramen', 'simmer', 'stock'] },
  { slug: 'drinks', words: ['tea', 'coffee', 'lemonade', 'cider', 'punch', 'smoothie', 'horchata', 'agua fresca', 'cocktail', 'drink', 'beverage', 'juice', 'latte'] },
  { slug: 'appetizers', words: ['dip', 'salsa', 'guacamole', 'bruschetta', 'crostini', 'appetizer', 'starter', 'skewer', 'wings', 'nachos', 'empanada', 'hummus'] },
  { slug: 'lunch', words: ['salad', 'sandwich', 'wrap', 'panini', 'lunch', 'bowl', 'vinaigrette', 'quesadilla', 'slaw'] },
  { slug: 'holidays', words: ['christmas', 'thanksgiving', 'easter', 'holiday', 'tamale', 'turkey', 'cranberry', 'stuffing', 'eggnog', 'feast', 'celebration', 'tradition'] },
];

export function parseQuantityString(raw) {
  if (!raw || typeof raw !== 'string') return { numeric: null, text: '' };
  let cleaned = raw.trim();
  // Convert unicode fractions into ASCII spaced equivalents
  for (const [glyph, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (cleaned.includes(glyph)) {
      cleaned = cleaned.replace(new RegExp(glyph, 'g'), ` ${val} `).trim();
      const parts = cleaned.split(/\s+/).map(Number);
      if (parts.every((n) => Number.isFinite(n))) {
        const sum = parts.reduce((a, b) => a + b, 0);
        return { numeric: Math.round(sum * 1000) / 1000, text: raw.trim() };
      }
    }
  }

  // Handle mixed number like "1 1/2"
  const mixedMatch = cleaned.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den !== 0) {
      return {
        numeric: Math.round((whole + num / den) * 1000) / 1000,
        text: `${whole} ${num}/${den}`,
      };
    }
  }

  // Handle simple fraction like "3/4"
  const fracMatch = cleaned.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den !== 0) {
      return {
        numeric: Math.round((num / den) * 1000) / 1000,
        text: `${num}/${den}`,
      };
    }
  }

  // Handle plain decimal or integer
  const numMatch = cleaned.match(/^(\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    if (Number.isFinite(val)) {
      return { numeric: val, text: numMatch[1] };
    }
  }

  return { numeric: null, text: cleaned };
}

export function formatScaledQuantity(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
  const num = Number(value);
  if (num <= 0) return '';

  const whole = Math.floor(num + 1e-6);
  const frac = num - whole;
  if (frac < 0.04) return String(whole || '');

  const commonFractions = [
    [1 / 8, '⅛'],
    [1 / 4, '¼'],
    [1 / 3, '⅓'],
    [3 / 8, '⅜'],
    [1 / 2, '½'],
    [5 / 8, '⅝'],
    [2 / 3, '⅔'],
    [3 / 4, '¾'],
    [7 / 8, '⅞'],
  ];

  for (const [target, glyph] of commonFractions) {
    if (Math.abs(frac - target) < 0.055) {
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }

  if (frac > 0.94) return String(whole + 1);
  return String(Math.round(num * 100) / 100);
}

export function parseIngredientLine(line) {
  const original = String(line || '')
    .replace(/^[\s•*\-–—□☐✓]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!original) return null;

  // Extract leading quantity (integer, decimal, fraction, mixed number, or unicode fraction)
  const qtyRegex =
    /^((?:\d+\s+\d+\s*\/\s*\d+)|(?:\d+\s*\/\s*\d+)|(?:\d+(?:\.\d+)?\s*[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])|(?:[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])|(?:\d+(?:\.\d+)?))\s*(.*)$/;
  let quantity = null;
  let quantity_text = '';
  let rest = original;

  const qtyMatch = original.match(qtyRegex);
  if (qtyMatch) {
    const parsedQty = parseQuantityString(qtyMatch[1]);
    quantity = parsedQty.numeric;
    quantity_text = parsedQty.text;
    rest = qtyMatch[2].trim();
  }

  // Extract unit from first token if recognized
  let unit = '';
  const words = rest.split(/\s+/);
  if (words.length > 1) {
    const firstClean = words[0].toLowerCase().replace(/,$/, '');
    if (UNIT_ALIASES.has(firstClean)) {
      unit = UNIT_ALIASES.get(firstClean);
      rest = words.slice(1).join(' ').trim();
    }
  }

  // Strip optional leading "of "
  rest = rest.replace(/^of\s+/i, '');

  // Split trailing notes after comma or parentheses
  let name = rest;
  let notes = '';
  const commaIdx = rest.indexOf(',');
  if (commaIdx > 0) {
    name = rest.slice(0, commaIdx).trim();
    notes = rest.slice(commaIdx + 1).trim();
  } else {
    const parenMatch = rest.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (parenMatch) {
      name = parenMatch[1].trim();
      notes = parenMatch[2].trim();
    }
  }

  if (!name) {
    name = original;
    quantity = null;
    quantity_text = '';
    unit = '';
    notes = '';
  }

  return {
    quantity,
    quantity_text,
    unit,
    name,
    notes,
  };
}

function parseMinutesFromText(text) {
  let total = 0;
  const hrMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/i);
  const minMatch = text.match(/(\d+)\s*(?:min|mins|minute|minutes)\b/i);
  if (hrMatch) total += Math.round(Number(hrMatch[1]) * 60);
  if (minMatch) total += Number(minMatch[1]);
  return total;
}

function detectTimerMinutes(instruction) {
  const m = instruction.match(/\b(\d+)\s*(?:-\s*\d+\s*)?(minutes?|mins?|hours?|hrs?)\b/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  return /hour|hr/i.test(m[2]) ? Math.round(val * 60) : val;
}

export function guessCategory(title = '', fullText = '') {
  const titleLower = String(title || '').toLowerCase();
  const bodyLower = String(fullText || '').toLowerCase();
  const matches = (text, words) =>
    words.some((w) => {
      if (w.includes(' ')) return text.includes(w);
      return new RegExp(`\\b${w}s?\\b`, 'i').test(text);
    });

  // Prioritize the recipe title before falling back to ingredients/body text
  for (const cat of CATEGORY_KEYWORDS) {
    if (matches(titleLower, cat.words)) {
      return cat.slug;
    }
  }
  for (const cat of CATEGORY_KEYWORDS) {
    if (matches(bodyLower, cat.words)) {
      return cat.slug;
    }
  }
  return 'dinner';
}

export function parseRecipeText(rawText = '') {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      title: '',
      description: '',
      category_slug: 'dinner',
      servings: 4,
      prep_time_min: 0,
      cook_time_min: 0,
      story_author: '',
      origin_year: '',
      story_occasion: '',
      ingredients: [],
      steps: [],
      tips: '',
      story: '',
      tags: ['Heirloom'],
    };
  }

  let title = '';
  let servings = 4;
  let prep_time_min = 0;
  let cook_time_min = 0;
  let story_author = '';
  let origin_year = '';
  let story_occasion = '';
  let section = 'header';

  const headerNotes = [];
  const ingredientLines = [];
  const stepLines = [];
  const tipLines = [];
  const storyLines = [];

  for (const line of lines) {
    // Inline or standalone metadata line extraction (handles single-line card headers)
    if (section === 'header') {
      let matchedMeta = false;
      const inlineServings = line.match(/\b(?:serves?|servings?|yield|yields|makes)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
      if (inlineServings) {
        servings = Math.max(1, Number(inlineServings[1]));
        matchedMeta = true;
      }
      const inlinePrep = line.match(/\bprep(?:\s*time)?\s*[:\-]\s*(\d+(?:\.\d+)?\s*(?:hrs?|hours?|mins?|minutes?))/i);
      if (inlinePrep) {
        prep_time_min = parseMinutesFromText(inlinePrep[1]) || prep_time_min;
        matchedMeta = true;
      }
      const inlineCook = line.match(/\b(?:cook|bake)(?:\s*time)?\s*[:\-]\s*(\d+(?:\.\d+)?\s*(?:hrs?|hours?|mins?|minutes?))/i);
      if (inlineCook) {
        cook_time_min = parseMinutesFromText(inlineCook[1]) || cook_time_min;
        matchedMeta = true;
      }
      const inlineFrom = line.match(/\b(?:from the kitchen of|recipe by|contributor|by)\s*[:\-]\s*([^|]+)$/i);
      if (inlineFrom && !story_author) {
        story_author = inlineFrom[1].trim();
        const yearInAuthor = story_author.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
        if (yearInAuthor && !origin_year) origin_year = yearInAuthor[1];
        matchedMeta = true;
      }
      if (matchedMeta && title) {
        continue;
      }
    }

    // Standalone metadata checks in case they appear elsewhere
    const servingsMatch = line.match(/^(?:serves?|servings?|yield|yields|makes)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*$/i);
    if (servingsMatch) {
      servings = Math.max(1, Number(servingsMatch[1]));
      continue;
    }

    const prepMatch = line.match(/^prep(?:\s*time)?\s*[:\-]\s*(.+)$/i);
    if (prepMatch) {
      prep_time_min = parseMinutesFromText(prepMatch[1]) || prep_time_min;
      continue;
    }

    const cookMatch = line.match(/^(?:cook|bake)(?:\s*time)?\s*[:\-]\s*(.+)$/i);
    if (cookMatch) {
      cook_time_min = parseMinutesFromText(cookMatch[1]) || cook_time_min;
      continue;
    }

    const fromMatch = line.match(/^(?:from the kitchen of|by|author|contributor|recipe by)\s*[:\-]?\s*(.+)$/i);
    if (fromMatch && !story_author) {
      story_author = fromMatch[1].trim();
      const yearInAuthor = story_author.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
      if (yearInAuthor && !origin_year) origin_year = yearInAuthor[1];
      continue;
    }

    // Section heading switches
    const normalized = line.toLowerCase().replace(/[:\-_]+$/g, '').trim();
    if (/^(ingredients?|what you(?:'|’)?ll need|shopping list)$/.test(normalized)) {
      section = 'ingredients';
      continue;
    }
    if (/^(instructions?|directions?|method|steps?|preparation|how to make(?: it)?)$/.test(normalized)) {
      section = 'steps';
      continue;
    }
    if (/^(tips?|cooking tips?|notes?|chef(?:'|’)?s? notes?|secrets?|hints?)$/.test(normalized)) {
      section = 'tips';
      continue;
    }
    if (/^(story|family story|memories|memory|history|background|about this recipe)$/.test(normalized)) {
      section = 'story';
      continue;
    }

    if (section === 'header') {
      if (!title) {
        title = line.replace(/^#+\s*/, '').trim();
        const yearMatch = title.match(/\((18\d{2}|19\d{2}|20\d{2})\)/);
        if (yearMatch && !origin_year) origin_year = yearMatch[1];
      } else {
        // Infer section if the card lacked explicit headings
        if (/^[-•*]\s+/.test(line) || /^\d[\d\s/½⅓⅔¼¾⅛⅜⅝⅞]*\s*(cups?|tbsp|tsp|oz|lb|g|kg|cloves?|cans?|sticks?|pinch|dash)\b/i.test(line)) {
          section = 'ingredients';
          ingredientLines.push(line);
        } else if (/^\d+[.)]\s+/.test(line)) {
          section = 'steps';
          stepLines.push(line);
        } else if (/^(tip|note)\s*:/i.test(line)) {
          tipLines.push(line.replace(/^(tip|note)\s*:\s*/i, ''));
        } else {
          headerNotes.push(line);
        }
      }
    } else if (section === 'ingredients') {
      if (/^\d+[.)]\s+[A-Z].{22,}/.test(line)) {
        section = 'steps';
        stepLines.push(line);
      } else {
        ingredientLines.push(line);
      }
    } else if (section === 'steps') {
      if (/^(tip|note|secret)\s*:/i.test(line)) {
        section = 'tips';
        tipLines.push(line.replace(/^(tip|note|secret)\s*:\s*/i, ''));
      } else {
        stepLines.push(line);
      }
    } else if (section === 'tips') {
      tipLines.push(line.replace(/^[-•*]\s*/, ''));
    } else if (section === 'story') {
      storyLines.push(line);
    }
  }

  const ingredients = ingredientLines
    .map((line) => parseIngredientLine(line))
    .filter(Boolean);

  // Merge wrapped continuation lines inside numbered steps
  const steps = [];
  for (const raw of stepLines) {
    const numMatch = raw.match(/^\d+[.)]\s*(.+)$/);
    const bulletMatch = raw.match(/^[-•*]\s*(.+)$/);
    if (numMatch) {
      const inst = numMatch[1].trim();
      steps.push({ instruction: inst, timer_minutes: detectTimerMinutes(inst) });
    } else if (bulletMatch) {
      const inst = bulletMatch[1].trim();
      steps.push({ instruction: inst, timer_minutes: detectTimerMinutes(inst) });
    } else if (steps.length > 0 && raw.length < 140 && !/[.!?]$/.test(steps[steps.length - 1].instruction)) {
      const merged = `${steps[steps.length - 1].instruction} ${raw}`.trim();
      steps[steps.length - 1] = {
        instruction: merged,
        timer_minutes: detectTimerMinutes(merged),
      };
    } else {
      steps.push({ instruction: raw, timer_minutes: detectTimerMinutes(raw) });
    }
  }

  const fullText = lines.join(' ');
  const yearFallback = fullText.match(/\b(19[1-9]\d|20[0-2]\d)\b/);
  if (!origin_year && yearFallback) {
    origin_year = yearFallback[1];
  }

  const tags = ['Heirloom'];
  const lower = fullText.toLowerCase();
  if (/gluten[\s-]?free/.test(lower)) tags.push('Gluten-Free');
  if (/vegetarian|veggie/.test(lower)) tags.push('Vegetarian');
  if (/vegan/.test(lower)) tags.push('Vegan');
  if (/dairy[\s-]?free/.test(lower)) tags.push('Dairy-Free');
  if (/spicy|jalape|cayenne|chili flake|habanero/.test(lower)) tags.push('Spicy');
  if (prep_time_min + cook_time_min > 0 && prep_time_min + cook_time_min <= 30) {
    tags.push('Quick Meal');
  }

  return {
    title: title || 'Untitled Heirloom Recipe',
    description: headerNotes.join(' ').slice(0, 260),
    category_slug: guessCategory(title, fullText),
    servings,
    prep_time_min,
    cook_time_min,
    story_author,
    origin_year,
    story_occasion,
    ingredients,
    steps,
    tips: tipLines.join(' ').trim(),
    story: storyLines.join(' ').trim(),
    tags: [...new Set(tags)],
  };
}
