export function formatScaledQuantity(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
  const num = Number(value);
  if (num <= 0) return '';

  const whole = Math.floor(num + 1e-6);
  const frac = num - whole;
  if (frac < 0.04) return String(whole || '');

  const common = [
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

  for (const [target, glyph] of common) {
    if (Math.abs(frac - target) < 0.055) {
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }
  if (frac > 0.94) return String(whole + 1);
  return String(Math.round(num * 100) / 100);
}

export function scaleIngredientQuantity(ingredient, baseServings, targetServings) {
  const base = Number(baseServings) || 1;
  const target = Number(targetServings) || base;
  if (ingredient.quantity === null || ingredient.quantity === undefined || !Number.isFinite(Number(ingredient.quantity))) {
    return ingredient.quantity_text || '';
  }
  const scaled = (Number(ingredient.quantity) * target) / base;
  return formatScaledQuantity(scaled) || String(Math.round(scaled * 100) / 100);
}

export function formatMinutes(mins) {
  const n = Number(mins) || 0;
  if (n <= 0) return '—';
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function recipeToMarkdown(recipe, targetServings = null) {
  const servings = targetServings || recipe.servings || 4;
  const lines = [];
  lines.push(`# ${recipe.title}`);
  if (recipe.description) lines.push('', recipe.description);
  lines.push('', `- **Category:** ${recipe.category_name || recipe.category_slug}`);
  lines.push(`- **Servings:** ${servings}`);
  if (recipe.prep_time_min) lines.push(`- **Prep Time:** ${formatMinutes(recipe.prep_time_min)}`);
  if (recipe.cook_time_min) lines.push(`- **Cook Time:** ${formatMinutes(recipe.cook_time_min)}`);
  if (recipe.origin_year) lines.push(`- **Origin Year:** ${recipe.origin_year}`);
  if (recipe.tags?.length) lines.push(`- **Tags:** ${recipe.tags.join(', ')}`);

  if (recipe.ingredients?.length) {
    lines.push('', '## Ingredients');
    for (const ing of recipe.ingredients) {
      const qty = scaleIngredientQuantity(ing, recipe.servings, servings);
      const prefix = [qty, ing.unit].filter(Boolean).join(' ');
      const notes = ing.notes ? `, ${ing.notes}` : '';
      lines.push(`- ${prefix ? `${prefix} ` : ''}${ing.name}${notes}`);
    }
  }

  if (recipe.steps?.length) {
    lines.push('', '## Instructions');
    recipe.steps.forEach((step, idx) => {
      const timer = step.timer_minutes ? ` *(${step.timer_minutes} min)*` : '';
      lines.push(`${idx + 1}. ${step.instruction}${timer}`);
    });
  }

  if (recipe.tips) {
    lines.push('', '## Cooking Tips', `> ${recipe.tips}`);
  }

  if (recipe.story) {
    lines.push('', '## Family Recipe Story', recipe.story);
    const credit = [recipe.story_author, recipe.story_occasion, recipe.origin_year].filter(Boolean).join(' · ');
    if (credit) lines.push(`— *${credit}*`);
  }

  lines.push('', '---', '*Preserved with CookbookCloud*');
  return lines.join('\n');
}
