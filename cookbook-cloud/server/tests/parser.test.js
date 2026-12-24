import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatScaledQuantity,
  guessCategory,
  parseIngredientLine,
  parseQuantityString,
  parseRecipeText,
} from '../src/parser.js';

test('parseQuantityString handles integers, decimals, fractions, mixed numbers, and unicode glyphs', () => {
  assert.deepEqual(parseQuantityString('2'), { numeric: 2, text: '2' });
  assert.deepEqual(parseQuantityString('1.5'), { numeric: 1.5, text: '1.5' });
  assert.deepEqual(parseQuantityString('3/4'), { numeric: 0.75, text: '3/4' });
  assert.deepEqual(parseQuantityString('1 1/2'), { numeric: 1.5, text: '1 1/2' });
  assert.equal(parseQuantityString('½').numeric, 0.5);
  assert.equal(parseQuantityString('1 ¾').numeric, 1.75);
});

test('formatScaledQuantity produces readable culinary fractions', () => {
  assert.equal(formatScaledQuantity(0.5), '½');
  assert.equal(formatScaledQuantity(1.25), '1 ¼');
  assert.equal(formatScaledQuantity(2.75), '2 ¾');
  assert.equal(formatScaledQuantity(0.333), '⅓');
  assert.equal(formatScaledQuantity(3), '3');
});

test('parseIngredientLine splits qty, unit, name, and preparation notes', () => {
  assert.deepEqual(parseIngredientLine('1 1/2 cups all-purpose flour, sifted'), {
    quantity: 1.5,
    quantity_text: '1 1/2',
    unit: 'cups',
    name: 'all-purpose flour',
    notes: 'sifted',
  });
  assert.deepEqual(parseIngredientLine('- ¾ tsp ground cinnamon'), {
    quantity: 0.75,
    quantity_text: '¾',
    unit: 'tsp',
    name: 'ground cinnamon',
    notes: '',
  });
  assert.deepEqual(parseIngredientLine('Pinch of flaky sea salt'), {
    quantity: null,
    quantity_text: '',
    unit: 'pinch',
    name: 'flaky sea salt',
    notes: '',
  });
});

test('parseRecipeText extracts metadata, ingredients, steps, tips, and story from OCR card text', () => {
  const sampleOcr = `
Abuela's Honey Cornbread (1984)
Serves: 8
Prep: 15 mins
Cook: 25 mins
From the kitchen of: Abuela Maria

Ingredients:
1 1/2 cups yellow cornmeal
1 cup all-purpose flour
1/3 cup wildflower honey
2 large eggs, lightly beaten

Instructions:
1. Preheat oven to 400 F and butter a 9-inch cast-iron skillet.
2. Whisk dry ingredients together, then fold in honey and eggs until combined.
3. Bake 25 minutes until golden brown around the edges.

Tips:
Brush warm crust with salted honey butter right out of the oven.

Story:
Baked every Thanksgiving alongside the green chile stew.
`;

  const parsed = parseRecipeText(sampleOcr);
  assert.equal(parsed.title, "Abuela's Honey Cornbread (1984)");
  assert.equal(parsed.servings, 8);
  assert.equal(parsed.prep_time_min, 15);
  assert.equal(parsed.cook_time_min, 25);
  assert.equal(parsed.origin_year, '1984');
  assert.equal(parsed.story_author, 'Abuela Maria');
  assert.equal(parsed.category_slug, 'baking');
  assert.equal(parsed.ingredients.length, 4);
  assert.equal(parsed.ingredients[0].quantity, 1.5);
  assert.equal(parsed.ingredients[0].unit, 'cups');
  assert.equal(parsed.steps.length, 3);
  assert.equal(parsed.steps[2].timer_minutes, 25);
  assert.match(parsed.tips, /salted honey butter/i);
  assert.match(parsed.story, /Thanksgiving/i);
});

test('parseRecipeText extracts single-line OCR metadata headers', () => {
  const singleLineHeader = `Abuela's Cinnamon Buttermilk Pancakes
Serves: 4 Prep: 10 mins Cook: 15 mins From the kitchen of: Abuela Carmen, 1978
Ingredients:
1 1/2 cups all-purpose flour
Instructions:
1. Mix and cook.`;
  const parsed = parseRecipeText(singleLineHeader);
  assert.equal(parsed.servings, 4);
  assert.equal(parsed.prep_time_min, 10);
  assert.equal(parsed.cook_time_min, 15);
  assert.equal(parsed.story_author, 'Abuela Carmen, 1978');
  assert.equal(parsed.origin_year, '1978');
});

test('guessCategory recognizes key dish types', () => {
  assert.equal(guessCategory('Blueberry Buttermilk Pancakes'), 'breakfast');
  assert.equal(guessCategory('Chocolate Layer Cake'), 'desserts');
  assert.equal(guessCategory('Roasted Tomato Soup'), 'soups');
  assert.equal(guessCategory('Hibiscus Agua Fresca'), 'drinks');
});
