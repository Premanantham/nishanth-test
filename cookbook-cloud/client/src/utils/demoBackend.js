import { parseQuantityString, parseRecipeText } from './recipeParser.js';

const STORAGE_KEY = 'cookbook_cloud_static_db_v1';
const SESSION_KEY = 'cookbook_cloud_static_session_v1';

const CATEGORIES = [
  { name: 'Breakfast', slug: 'breakfast', description: 'Warm mornings, griddle cakes, and weekend pastries', color: '#D48B3E', sort_order: 1 },
  { name: 'Lunch', slug: 'lunch', description: 'Fresh salads, sandwiches, and midday staples', color: '#5A7D56', sort_order: 2 },
  { name: 'Dinner', slug: 'dinner', description: 'Sunday suppers, roasts, pastas, and mains', color: '#B84A32', sort_order: 3 },
  { name: 'Desserts', slug: 'desserts', description: 'Pies, cookies, cakes, and sweet heirlooms', color: '#9E4B63', sort_order: 4 },
  { name: 'Appetizers', slug: 'appetizers', description: 'Starters, dips, and party bites', color: '#B07C3A', sort_order: 5 },
  { name: 'Soups & Stews', slug: 'soups', description: 'Simmered broths, chowders, and comfort bowls', color: '#7D5B3B', sort_order: 6 },
  { name: 'Baking', slug: 'baking', description: 'Breads, biscuits, scones, and hearth loaves', color: '#8F6239', sort_order: 7 },
  { name: 'Drinks', slug: 'drinks', description: 'Aguas frescas, teas, ciders, and family tonics', color: '#3F6C70', sort_order: 8 },
  { name: 'Holidays & Traditions', slug: 'holidays', description: 'Seasonal feasts and celebration keepsakes', color: '#7A3E36', sort_order: 9 },
];

const PREFERENCES = [
  'Heirloom', 'Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free',
  'Quick Meal', 'One-Pot', 'Kid-Friendly', 'Make-Ahead', 'Spicy',
];

function nowIso() { return new Date().toISOString(); }
function randCode(prefix = 'FAM') {
  const clean = prefix.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4).padEnd(3, 'K');
  return `${clean}-${Math.floor(1000 + Math.random() * 8999)}`;
}
function randToken() {
  return 'sh_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
function simpleHash(pw) {
  let h = 5381;
  for (let i = 0; i < pw.length; i++) h = ((h << 5) + h) ^ pw.charCodeAt(i);
  return 'demo_' + (h >>> 0).toString(16);
}
function apiError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function buildInitialDb() {
  const t = nowIso();
  return {
    nextFamilyId: 2,
    nextUserId: 3,
    nextRecipeId: 9,
    nextShareId: 2,
    families: [
      {
        id: 1,
        name: 'The Rivera Family Kitchen',
        motto: 'Every smudge of flour and marginalia note is a voice from our table.',
        origin: 'Oaxaca & Santa Fe — est. 1978',
        join_code: 'RIVE-1978',
        created_at: t,
      },
    ],
    users: [
      {
        id: 1,
        family_id: 1,
        name: 'Elena Rivera',
        email: 'elena@riverafamily.demo',
        password_hash: simpleHash('Cookbook123!'),
        role: 'admin',
        family_role_title: 'Family Archivist',
        bio: 'Collecting Abuela’s handwritten index cards and Sunday dinner stories so the next generation never loses a pinch of cinnamon.',
        favorite_cuisine: 'Mexican Home Cooking & Rustic Baking',
        avatar_color: '#B84A32',
        created_at: t,
      },
      {
        id: 2,
        family_id: 1,
        name: 'Mateo Rivera',
        email: 'mateo@riverafamily.demo',
        password_hash: simpleHash('Cookbook123!'),
        role: 'member',
        family_role_title: 'Weekend Baker & Grill Master',
        bio: 'Scaling recipes for big backyard cookouts and learning sourdough from Aunt Sofia.',
        favorite_cuisine: 'Wood-Fired Mains & Artisan Breads',
        avatar_color: '#3E5C49',
        created_at: t,
      },
    ],
    recipes: [
      {
        id: 1, family_id: 1, author_id: 1, updated_by_id: 1,
        title: "Abuela's Cinnamon Buttermilk Pancakes",
        description: 'Fluffy griddle cakes perfumed with Ceylon cinnamon, vanilla, and browned butter — our Sunday morning ritual.',
        category_slug: 'breakfast', servings: 4, prep_time_min: 10, cook_time_min: 15, difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Kid-Friendly', 'Quick Meal'],
        tips: 'Let the batter rest 10 minutes before ladling so the flour hydrates and the baking powder activates. Wipe the cast-iron skillet lightly with browned butter between batches.',
        story: 'Abuela kept this card pinned inside the pantry door with a faded clothespin. Whenever cousins slept over, the smell of toasted cinnamon on the iron griddle woke everyone before 7 AM.',
        story_author: 'Abuela Carmen Rivera', story_occasion: 'Sunday Mornings', origin_year: '1978',
        original_image_path: '/uploads/sample-cinnamon-pancakes.png', processed_image_path: '/uploads/sample-cinnamon-pancakes.png',
        raw_ocr_text: "Abuela's Cinnamon Buttermilk Pancakes\nServes: 4 | Prep: 10 mins | Cook: 15 mins\n\nIngredients:\n1 1/2 cups all-purpose flour\n2 tbsp brown sugar\n1 tsp ground cinnamon\n1 tsp baking powder\n1/2 tsp baking soda\n1/4 tsp kosher salt\n1 1/4 cups buttermilk, room temperature\n1 large egg, beaten\n3 tbsp unsalted butter, melted\n1 tsp pure vanilla extract",
        ocr_confidence: 94.2, ocr_engine: 'tesseract.js', source_type: 'ocr',
        ingredients: [
          { id: 101, quantity: 1.5, quantity_text: '1 1/2', unit: 'cups', name: 'all-purpose flour', notes: '' },
          { id: 102, quantity: 2, quantity_text: '2', unit: 'tbsp', name: 'brown sugar', notes: 'lightly packed' },
          { id: 103, quantity: 1, quantity_text: '1', unit: 'tsp', name: 'ground cinnamon', notes: 'Ceylon preferred' },
          { id: 104, quantity: 1, quantity_text: '1', unit: 'tsp', name: 'baking powder', notes: '' },
          { id: 105, quantity: 0.5, quantity_text: '1/2', unit: 'tsp', name: 'baking soda', notes: '' },
          { id: 106, quantity: 0.25, quantity_text: '1/4', unit: 'tsp', name: 'kosher salt', notes: '' },
          { id: 107, quantity: 1.25, quantity_text: '1 1/4', unit: 'cups', name: 'buttermilk', notes: 'room temperature' },
          { id: 108, quantity: 1, quantity_text: '1', unit: 'large', name: 'egg', notes: 'lightly beaten' },
          { id: 109, quantity: 3, quantity_text: '3', unit: 'tbsp', name: 'unsalted butter', notes: 'melted and cooled' },
          { id: 110, quantity: 1, quantity_text: '1', unit: 'tsp', name: 'pure vanilla extract', notes: '' },
        ],
        steps: [
          { id: 201, step_number: 1, instruction: 'Whisk flour, brown sugar, cinnamon, baking powder, baking soda, and salt in a large mixing bowl.', timer_minutes: null },
          { id: 202, step_number: 2, instruction: 'In a separate pitcher, whisk buttermilk, egg, melted butter, and vanilla until smooth.', timer_minutes: null },
          { id: 203, step_number: 3, instruction: 'Pour wet ingredients into dry and fold gently until just combined; a few small lumps keep them fluffy.', timer_minutes: null },
          { id: 204, step_number: 4, instruction: 'Rest the batter for 10 minutes while preheating a cast-iron griddle over medium heat.', timer_minutes: 10 },
          { id: 205, step_number: 5, instruction: 'Ladle 1/4-cup portions onto the lightly buttered griddle. Cook 2 minutes until bubbles set, flip, and cook 90 seconds more.', timer_minutes: 4 },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 2, family_id: 1, author_id: 1, updated_by_id: 1,
        title: 'Roasted Tomato Basil Soup',
        description: 'Velvety sheet-pan roasted tomatoes blended with caramelized garlic, fresh sweet basil, and a splash of cream.',
        category_slug: 'soups', servings: 6, prep_time_min: 15, cook_time_min: 45, difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Gluten-Free', 'Make-Ahead'],
        tips: 'Add a tiny pinch of baking soda right before blending if late-season tomatoes taste overly sharp. Serve alongside toasted sourdough brushed with garlic.',
        story: 'Written on the back of a green recipe card during a rainy October in 1994 after the garden produced forty pounds of Roma tomatoes in a single week.',
        story_author: 'Tía Rosa', story_occasion: 'Autumn Harvest', origin_year: '1994',
        original_image_path: '/uploads/sample-tomato-soup.png', processed_image_path: '/uploads/sample-tomato-soup.png',
        raw_ocr_text: 'Roasted Tomato Basil Soup\nServes: 6 | Prep: 15 mins | Cook: 45 mins',
        ocr_confidence: 91.8, ocr_engine: 'tesseract.js', source_type: 'ocr',
        ingredients: [
          { id: 111, quantity: 3, quantity_text: '3', unit: 'lbs', name: 'ripe Roma tomatoes', notes: 'halved lengthwise' },
          { id: 112, quantity: 1, quantity_text: '1', unit: 'large', name: 'yellow onion', notes: 'quartered' },
          { id: 113, quantity: 6, quantity_text: '6', unit: 'cloves', name: 'garlic', notes: 'unpeeled' },
          { id: 114, quantity: 3, quantity_text: '3', unit: 'tbsp', name: 'extra-virgin olive oil', notes: '' },
          { id: 115, quantity: 2, quantity_text: '2', unit: 'cups', name: 'vegetable broth', notes: 'low sodium' },
          { id: 116, quantity: 0.5, quantity_text: '1/2', unit: 'cup', name: 'fresh basil leaves', notes: 'loosely packed' },
          { id: 117, quantity: 0.33, quantity_text: '1/3', unit: 'cup', name: 'heavy cream', notes: 'or coconut milk for vegan' },
          { id: 118, quantity: 1, quantity_text: '1', unit: 'tsp', name: 'sea salt', notes: '' },
        ],
        steps: [
          { id: 211, step_number: 1, instruction: 'Preheat oven to 425°F (220°C). Arrange halved tomatoes, onion quarters, and unpeeled garlic on a parchment-lined sheet pan.', timer_minutes: null },
          { id: 212, step_number: 2, instruction: 'Drizzle with olive oil, season with sea salt and black pepper, and roast until deeply caramelized and blistered.', timer_minutes: 35 },
          { id: 213, step_number: 3, instruction: 'Squeeze roasted garlic from skins and simmer everything with vegetable broth for 10 minutes.', timer_minutes: 10 },
          { id: 214, step_number: 4, instruction: 'Add fresh basil leaves, blend until velvety smooth, stir in heavy cream, and serve warm.', timer_minutes: null },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 3, family_id: 1, author_id: 2, updated_by_id: 2,
        title: "Aunt Sofia's Lemon Olive Oil Cake",
        description: 'Bright, tender single-layer cake scented with Meyer lemon zest and fruity olive oil — even better the next morning.',
        category_slug: 'desserts', servings: 8, prep_time_min: 15, cook_time_min: 40, difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Rub the lemon zest directly into the sugar with your fingertips until fragrant before adding eggs. Dust with powdered sugar only once completely cool.',
        story: 'Aunt Sofia baked this for every graduation and Sunday afternoon cafecito. The original cream card still smells faintly of lemon oil.',
        story_author: 'Aunt Sofia Delgado', story_occasion: 'Sunday Cafecito', origin_year: '1986',
        original_image_path: '/uploads/sample-lemon-cake.png', processed_image_path: '/uploads/sample-lemon-cake.png',
        raw_ocr_text: "Aunt Sofia's Lemon Olive Oil Cake\nServes: 8 | Prep: 15 mins | Cook: 40 mins",
        ocr_confidence: 93.5, ocr_engine: 'tesseract.js', source_type: 'ocr',
        ingredients: [
          { id: 121, quantity: 2, quantity_text: '2', unit: 'cups', name: 'all-purpose flour', notes: '' },
          { id: 122, quantity: 1.25, quantity_text: '1 1/4', unit: 'cups', name: 'granulated sugar', notes: '' },
          { id: 123, quantity: 3, quantity_text: '3', unit: 'tbsp', name: 'fresh lemon zest', notes: 'from 3 lemons' },
          { id: 124, quantity: 3, quantity_text: '3', unit: 'large', name: 'eggs', notes: 'room temperature' },
          { id: 125, quantity: 0.75, quantity_text: '3/4', unit: 'cup', name: 'extra-virgin olive oil', notes: 'mild & fruity' },
          { id: 126, quantity: 0.5, quantity_text: '1/2', unit: 'cup', name: 'fresh lemon juice', notes: '' },
          { id: 127, quantity: 1.5, quantity_text: '1 1/2', unit: 'tsp', name: 'baking powder', notes: '' },
          { id: 128, quantity: 0.5, quantity_text: '1/2', unit: 'tsp', name: 'fine salt', notes: '' },
        ],
        steps: [
          { id: 221, step_number: 1, instruction: 'Preheat oven to 350°F (175°C). Grease a 9-inch springform pan and line the bottom with parchment paper.', timer_minutes: null },
          { id: 222, step_number: 2, instruction: 'Rub lemon zest into sugar until glossy and fragrant. Whisk in eggs one at a time until pale.', timer_minutes: null },
          { id: 223, step_number: 3, instruction: 'Stream in olive oil and fresh lemon juice, then fold in flour, baking powder, and salt.', timer_minutes: null },
          { id: 224, step_number: 4, instruction: 'Bake 38–42 minutes until golden and a toothpick exits clean. Cool completely before dusting sugar.', timer_minutes: 40 },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 4, family_id: 1, author_id: 1, updated_by_id: 1,
        title: 'Smoky Green Chile Chicken Enchiladas',
        description: 'Layered corn tortillas baked with Hatch green chile cream sauce, shredded herb chicken, and sharp Monterey Jack.',
        category_slug: 'dinner', servings: 6, prep_time_min: 25, cook_time_min: 30, difficulty: 'Medium',
        tags: ['Heirloom', 'Gluten-Free', 'Spicy', 'Make-Ahead'],
        tips: 'Briefly pass each corn tortilla through warm broth before layering so the edges never crack or turn soggy.',
        story: 'Every September after the roasting drums lined the market in Santa Fe, we packed the freezer with green chiles for winter nights.',
        story_author: 'Elena Rivera', story_occasion: 'Friday Family Night', origin_year: '1989',
        original_image_path: null, processed_image_path: null, raw_ocr_text: '', ocr_confidence: null, ocr_engine: null, source_type: 'manual',
        ingredients: [
          { id: 131, quantity: 3, quantity_text: '3', unit: 'cups', name: 'cooked shredded chicken', notes: '' },
          { id: 132, quantity: 12, quantity_text: '12', unit: 'pieces', name: 'corn tortillas', notes: '' },
          { id: 133, quantity: 1.5, quantity_text: '1 1/2', unit: 'cups', name: 'roasted Hatch green chiles', notes: 'chopped' },
          { id: 134, quantity: 2, quantity_text: '2', unit: 'cups', name: 'chicken broth', notes: '' },
          { id: 135, quantity: 0.75, quantity_text: '3/4', unit: 'cup', name: 'Mexican crema', notes: '' },
          { id: 136, quantity: 2.5, quantity_text: '2 1/2', unit: 'cups', name: 'Monterey Jack cheese', notes: 'grated' },
        ],
        steps: [
          { id: 231, step_number: 1, instruction: 'Simmer onion, green chiles, cumin, and chicken broth for 10 minutes, then blend with crema.', timer_minutes: 10 },
          { id: 232, step_number: 2, instruction: 'Dip tortillas in sauce, fill with chicken and cheese, roll seam-side down in a 9×13 baking dish.', timer_minutes: null },
          { id: 233, step_number: 3, instruction: 'Top with remaining sauce and cheese and bake at 375°F until bubbling and golden.', timer_minutes: 30 },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 5, family_id: 1, author_id: 2, updated_by_id: 2,
        title: 'Warm Rosemary Sea Salt Focaccia',
        description: 'Crisp-bottomed, airy dimpled hearth bread soaked with golden olive oil, rosemary needles, and flaky salt.',
        category_slug: 'baking', servings: 8, prep_time_min: 20, cook_time_min: 25, difficulty: 'Medium',
        tags: ['Vegan', 'Vegetarian', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Overnight cold fermentation in the fridge builds huge airy bubbles with zero kneading.',
        story: 'Mateo adapted this during the winter of 2020 for warm Friday porch drops.',
        story_author: 'Mateo Rivera', story_occasion: 'Friday Porch Drops', origin_year: '2020',
        original_image_path: null, processed_image_path: null, raw_ocr_text: '', ocr_confidence: null, ocr_engine: null, source_type: 'manual',
        ingredients: [
          { id: 141, quantity: 4, quantity_text: '4', unit: 'cups', name: 'bread flour', notes: '' },
          { id: 142, quantity: 2, quantity_text: '2', unit: 'cups', name: 'warm water', notes: '100°F' },
          { id: 143, quantity: 2, quantity_text: '2', unit: 'tsp', name: 'instant yeast', notes: '' },
          { id: 144, quantity: 0.25, quantity_text: '1/4', unit: 'cup', name: 'extra-virgin olive oil', notes: '' },
          { id: 145, quantity: 2, quantity_text: '2', unit: 'tbsp', name: 'fresh rosemary needles', notes: '' },
        ],
        steps: [
          { id: 241, step_number: 1, instruction: 'Stir flour, salt, yeast, and warm water into a shaggy dough; refrigerate 12–24 hours.', timer_minutes: null },
          { id: 242, step_number: 2, instruction: 'Turn into an oiled 9×13 pan, let puff, dimple deeply with oiled fingers, scatter rosemary and flaky salt.', timer_minutes: 90 },
          { id: 243, step_number: 3, instruction: 'Bake at 425°F for 22–26 minutes until deeply golden.', timer_minutes: 25 },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 6, family_id: 1, author_id: 1, updated_by_id: 1,
        title: 'Spiced Hibiscus & Orange Agua Fresca',
        description: 'Jewel-red chilled hibiscus infusion steeped with cinnamon bark and fresh Valencia orange peel.',
        category_slug: 'drinks', servings: 6, prep_time_min: 10, cook_time_min: 15, difficulty: 'Easy',
        tags: ['Heirloom', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Quick Meal'],
        tips: 'Strain out the hibiscus petals after 15 minutes so the drink stays bright and floral.',
        story: 'Served in a chipped glass pitcher at every backyard birthday party.',
        story_author: 'Abuela Carmen Rivera', story_occasion: 'Summer Birthdays', origin_year: '1982',
        original_image_path: null, processed_image_path: null, raw_ocr_text: '', ocr_confidence: null, ocr_engine: null, source_type: 'manual',
        ingredients: [
          { id: 151, quantity: 1, quantity_text: '1', unit: 'cup', name: 'dried hibiscus flowers', notes: 'jamaica' },
          { id: 152, quantity: 6, quantity_text: '6', unit: 'cups', name: 'cold water', notes: 'divided' },
          { id: 153, quantity: 0.5, quantity_text: '1/2', unit: 'cup', name: 'cane sugar', notes: '' },
          { id: 154, quantity: 1, quantity_text: '1', unit: 'piece', name: 'Mexican cinnamon stick', notes: '' },
        ],
        steps: [
          { id: 251, step_number: 1, instruction: 'Boil 2 cups water with cinnamon and orange peel, then steep hibiscus covered for 15 minutes.', timer_minutes: 15 },
          { id: 252, step_number: 2, instruction: 'Strain, dissolve cane sugar, top with 4 cups cold water, and serve over ice.', timer_minutes: null },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 7, family_id: 1, author_id: 2, updated_by_id: 2,
        title: 'Charred Corn & Avocado Heirloom Salad',
        description: 'Crisp summer corn blistered in cast iron, tossed with lime, cotija, heirloom tomatoes, and creamy avocado.',
        category_slug: 'lunch', servings: 4, prep_time_min: 15, cook_time_min: 10, difficulty: 'Easy',
        tags: ['Vegetarian', 'Gluten-Free', 'Quick Meal', 'Kid-Friendly'],
        tips: 'Add diced avocado last with two gentle folds so edges stay emerald green.',
        story: 'Our go-to midday porch lunch whenever heirloom tomatoes ripen at the farmers market.',
        story_author: 'Mateo Rivera', story_occasion: 'Summer Lunches', origin_year: '2018',
        original_image_path: null, processed_image_path: null, raw_ocr_text: '', ocr_confidence: null, ocr_engine: null, source_type: 'manual',
        ingredients: [
          { id: 161, quantity: 4, quantity_text: '4', unit: 'pieces', name: 'fresh sweet corn ears', notes: 'shucked' },
          { id: 162, quantity: 2, quantity_text: '2', unit: 'large', name: 'ripe avocados', notes: 'diced' },
          { id: 163, quantity: 1.5, quantity_text: '1 1/2', unit: 'cups', name: 'heirloom cherry tomatoes', notes: 'halved' },
          { id: 164, quantity: 0.5, quantity_text: '1/2', unit: 'cup', name: 'cotija cheese', notes: 'crumbled' },
          { id: 165, quantity: 3, quantity_text: '3', unit: 'tbsp', name: 'fresh lime juice', notes: '' },
        ],
        steps: [
          { id: 261, step_number: 1, instruction: 'Char corn kernels in a dry cast-iron skillet over high heat until lightly blistered.', timer_minutes: 6 },
          { id: 262, step_number: 2, instruction: 'Toss with tomatoes, cilantro, olive oil, and lime juice; fold in avocado and cotija right before serving.', timer_minutes: null },
        ],
        created_at: t, updated_at: t,
      },
      {
        id: 8, family_id: 1, author_id: 1, updated_by_id: 1,
        title: 'Nochebuena Red Chile Pork Tamales',
        description: 'Pillowy whipped masa steamed in fragrant corn husks around slow-braised ancho and guajillo pork shoulder.',
        category_slug: 'holidays', servings: 12, prep_time_min: 90, cook_time_min: 120, difficulty: 'Heirloom',
        tags: ['Heirloom', 'Gluten-Free', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Test whipped masa by dropping a half-teaspoon into cool water — if it floats, your tamales will steam light and tender.',
        story: 'Every December 23rd, three generations gather around the dining table with a stack of warm corn husks, music playing, and storytelling lasting past midnight.',
        story_author: 'Abuela Carmen Rivera', story_occasion: 'Christmas Eve (Nochebuena)', origin_year: '1972',
        original_image_path: null, processed_image_path: null, raw_ocr_text: '', ocr_confidence: null, ocr_engine: null, source_type: 'manual',
        ingredients: [
          { id: 171, quantity: 3, quantity_text: '3', unit: 'lbs', name: 'pork shoulder', notes: 'cut into chunks' },
          { id: 172, quantity: 6, quantity_text: '6', unit: 'pieces', name: 'dried guajillo chiles', notes: 'seeded' },
          { id: 173, quantity: 4, quantity_text: '4', unit: 'cups', name: 'masa harina', notes: '' },
          { id: 174, quantity: 3, quantity_text: '3', unit: 'cups', name: 'warm pork broth', notes: '' },
          { id: 175, quantity: 24, quantity_text: '24', unit: 'pieces', name: 'dried corn husks', notes: 'soaked warm' },
        ],
        steps: [
          { id: 271, step_number: 1, instruction: 'Simmer pork shoulder with onion, garlic, and bay leaf until fork-tender; shred and reserve broth.', timer_minutes: 90 },
          { id: 272, step_number: 2, instruction: 'Blend soaked guajillo chiles with broth and garlic, toss with shredded pork.', timer_minutes: null },
          { id: 273, step_number: 3, instruction: 'Whip lard until fluffy, beat in masa and warm broth, spread onto husks, fill, fold, and steam 75 minutes.', timer_minutes: 75 },
        ],
        created_at: t, updated_at: t,
      },
    ],
    favorites: [
      { user_id: 1, recipe_id: 1 }, { user_id: 2, recipe_id: 1 },
      { user_id: 1, recipe_id: 2 }, { user_id: 1, recipe_id: 3 },
      { user_id: 2, recipe_id: 3 }, { user_id: 2, recipe_id: 4 },
      { user_id: 1, recipe_id: 6 }, { user_id: 1, recipe_id: 8 },
      { user_id: 2, recipe_id: 8 },
    ],
    shares: [
      {
        id: 1, recipe_id: 1, created_by_id: 1, token: 'demo-rivera-pancakes',
        recipient_name: 'Aunt Clara & Cousins', recipient_email: 'clara@example.com',
        message: 'Here is Abuela’s original pancake card we promised to send before the weekend visit!',
        expires_at: null, revoked_at: null, view_count: 4, last_viewed_at: t, created_at: t,
      },
    ],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  const fresh = buildInitialDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw apiError('Browser storage is full (try removing a large photo or exporting JSON).', 507);
  }
}

function getCurrentUser(db) {
  const uid = Number(localStorage.getItem(SESSION_KEY) || 0);
  if (!uid) return null;
  return db.users.find((u) => u.id === uid) || null;
}

function requireUser(db) {
  const u = getCurrentUser(db);
  if (!u) throw apiError('Authentication required. Please sign in.', 401);
  return u;
}

function publicUser(db, u) {
  if (!u) return null;
  const f = db.families.find((fam) => fam.id === u.family_id);
  return {
    id: u.id, family_id: u.family_id, name: u.name, email: u.email, role: u.role,
    family_role_title: u.family_role_title, bio: u.bio || '', favorite_cuisine: u.favorite_cuisine || '',
    avatar_color: u.avatar_color || '#B84A32', created_at: u.created_at,
    family: f ? {
      id: f.id, name: f.name, motto: f.motto || '', origin: f.origin || '',
      join_code: u.role === 'admin' ? f.join_code : undefined,
      has_join_code: true, created_at: f.created_at,
    } : null,
  };
}

function hydrateRecipe(db, r, user, includeDetails = false) {
  const cat = CATEGORIES.find((c) => c.slug === r.category_slug) || CATEGORIES[2];
  const author = db.users.find((u) => u.id === r.author_id);
  const updater = db.users.find((u) => u.id === r.updated_by_id);
  const isFav = db.favorites.some((f) => f.user_id === user.id && f.recipe_id === r.id);
  const favCount = db.favorites.filter((f) => f.recipe_id === r.id).length;
  const activeShares = db.shares.filter((s) => s.recipe_id === r.id && !s.revoked_at).length;

  const out = {
    ...r,
    author_name: author?.name || 'Family Member',
    author_role_title: author?.family_role_title || 'Family Cook',
    author_avatar_color: author?.avatar_color || '#B84A32',
    updated_by_name: updater?.name || null,
    category_name: cat.name,
    category_color: cat.color,
    total_time_min: Number(r.prep_time_min || 0) + Number(r.cook_time_min || 0),
    is_favorite: isFav,
    favorite_count: favCount,
    active_share_count: activeShares,
    ingredient_count: r.ingredients?.length || 0,
    can_edit: user.family_id === r.family_id && (user.role === 'admin' || user.id === r.author_id),
  };
  if (!includeDetails) {
    delete out.ingredients;
    delete out.steps;
  }
  return out;
}

function normalizeIngs(list = []) {
  return list
    .filter((i) => i && String(i.name || '').trim())
    .map((i, idx) => {
      const qStr = String(i.quantity_text ?? (i.quantity != null ? i.quantity : '')).trim();
      const parsed = qStr ? parseQuantityString(qStr) : { numeric: null, text: '' };
      return {
        id: Date.now() + idx,
        quantity: parsed.numeric,
        quantity_text: parsed.text,
        unit: String(i.unit || '').trim(),
        name: String(i.name).trim(),
        notes: String(i.notes || '').trim(),
      };
    });
}

function normalizeSteps(list = []) {
  return list
    .map((s) => (typeof s === 'string' ? { instruction: s, timer_minutes: null } : s))
    .filter((s) => s && String(s.instruction || '').trim())
    .map((s, idx) => ({
      id: Date.now() + 1000 + idx,
      step_number: idx + 1,
      instruction: String(s.instruction).trim(),
      timer_minutes: s.timer_minutes ? Number(s.timer_minutes) || null : null,
    }));
}

async function fileToCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(apiError('Could not read uploaded image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function buildStaticExportData() {
  const db = loadDb();
  const user = requireUser(db);
  const family = db.families.find((f) => f.id === user.family_id);
  const recipes = db.recipes.filter((r) => r.family_id === user.family_id);
  return { exported_at: nowIso(), family, recipe_count: recipes.length, recipes };
}

export async function handleStaticApi(rawPath, { method = 'GET', body, isFormData = false } = {}) {
  const [pathname, queryStr = ''] = rawPath.split('?');
  const params = new URLSearchParams(queryStr);
  const db = loadDb();

  // System
  if (pathname === '/api/health') {
    return { status: 'ok', service: 'cookbook-cloud (GitHub Pages browser mode)', database: 'localStorage', ocr: { defaultEngine: 'tesseract.js', cloudConfigured: false } };
  }
  if (pathname === '/api/ocr-status') {
    return { defaultEngine: 'tesseract.js', cloudConfigured: false, cloudProvider: null };
  }

  // Auth
  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = requireUser(db);
    return { user: publicUser(db, user) };
  }
  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body?.email || '').trim().toLowerCase();
    const pw = String(body?.password || '');
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password_hash !== simpleHash(pw)) {
      throw apiError('Invalid email or password.', 401);
    }
    localStorage.setItem(SESSION_KEY, String(user.id));
    return { user: publicUser(db, user), token: `static-${user.id}` };
  }
  if (pathname === '/api/auth/register' && method === 'POST') {
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const pw = String(body?.password || '');
    if (name.length < 2) throw apiError('Please enter your full name.');
    if (!email.includes('@')) throw apiError('Please enter a valid email address.');
    if (pw.length < 8) throw apiError('Password must be at least 8 characters long.');
    if (db.users.some((u) => u.email.toLowerCase() === email)) throw apiError('An account with this email already exists.', 409);

    let familyId;
    let role = 'member';
    const joinCode = String(body?.join_code || '').trim().toUpperCase();
    if (joinCode) {
      const fam = db.families.find((f) => f.join_code.toUpperCase() === joinCode);
      if (!fam) throw apiError('Family join code not found. Try RIVE-1978 or create a new family.', 404);
      familyId = fam.id;
    } else {
      familyId = db.nextFamilyId++;
      const fname = String(body?.family_name || '').trim() || `${name.split(' ')[0]} Family Kitchen`;
      db.families.push({ id: familyId, name: fname, motto: 'Preserving family flavors and kitchen stories for generations.', origin: '', join_code: randCode(fname), created_at: nowIso() });
      role = 'admin';
    }
    const newUser = {
      id: db.nextUserId++, family_id: familyId, name, email,
      password_hash: simpleHash(pw), role,
      family_role_title: String(body?.family_role_title || 'Family Cook').trim(),
      bio: '', favorite_cuisine: '', avatar_color: body?.avatar_color || '#B84A32', created_at: nowIso(),
    };
    db.users.push(newUser);
    saveDb(db);
    localStorage.setItem(SESSION_KEY, String(newUser.id));
    return { user: publicUser(db, newUser), token: `static-${newUser.id}` };
  }
  if (pathname === '/api/auth/logout' && method === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }
  if (pathname === '/api/auth/profile' && method === 'PUT') {
    const user = requireUser(db);
    Object.assign(user, {
      name: String(body?.name || user.name).trim(),
      family_role_title: String(body?.family_role_title || 'Family Cook').trim(),
      bio: String(body?.bio || ''),
      favorite_cuisine: String(body?.favorite_cuisine || ''),
      avatar_color: body?.avatar_color || user.avatar_color,
    });
    saveDb(db);
    return { user: publicUser(db, user) };
  }
  if (pathname === '/api/auth/password' && method === 'PUT') {
    const user = requireUser(db);
    if (user.password_hash !== simpleHash(String(body?.current_password || ''))) {
      throw apiError('Current password is incorrect.');
    }
    if (String(body?.new_password || '').length < 8) {
      throw apiError('New password must be at least 8 characters.');
    }
    user.password_hash = simpleHash(body.new_password);
    saveDb(db);
    return { ok: true };
  }
  if (pathname === '/api/auth/family' && method === 'GET') {
    const user = requireUser(db);
    const family = db.families.find((f) => f.id === user.family_id);
    const members = db.users
      .filter((u) => u.family_id === user.family_id)
      .map((u) => ({
        id: u.id, name: u.name, email: u.email, role: u.role,
        family_role_title: u.family_role_title, avatar_color: u.avatar_color,
        recipe_count: db.recipes.filter((r) => r.author_id === u.id).length,
      }));
    return {
      family: family ? { ...family, join_code: user.role === 'admin' ? family.join_code : undefined } : null,
      members,
    };
  }
  if (pathname === '/api/auth/family' && method === 'PUT') {
    const user = requireUser(db);
    if (user.role !== 'admin') throw apiError('Only family admins can update family details.', 403);
    const family = db.families.find((f) => f.id === user.family_id);
    Object.assign(family, { name: String(body?.name || family.name).trim(), motto: String(body?.motto || ''), origin: String(body?.origin || '') });
    saveDb(db);
    return { family };
  }
  if (pathname === '/api/auth/family/regenerate-code' && method === 'POST') {
    const user = requireUser(db);
    if (user.role !== 'admin') throw apiError('Only family admins can regenerate the join code.', 403);
    const family = db.families.find((f) => f.id === user.family_id);
    family.join_code = randCode(family.name);
    saveDb(db);
    return { join_code: family.join_code };
  }

  // Public share view (no auth)
  const publicShareMatch = pathname.match(/^\/api\/shares\/public\/([^/]+)$/);
  if (publicShareMatch && method === 'GET') {
    const token = decodeURIComponent(publicShareMatch[1]);
    const share = db.shares.find((s) => s.token === token);
    if (!share) throw apiError('This shared recipe link could not be found.', 404);
    if (share.revoked_at) throw apiError('This shared recipe link has been revoked.', 410);
    if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) throw apiError('This shared recipe link has expired.', 410);
    share.view_count = (share.view_count || 0) + 1;
    share.last_viewed_at = nowIso();
    saveDb(db);
    const recipe = db.recipes.find((r) => r.id === share.recipe_id);
    if (!recipe) throw apiError('Recipe no longer exists.', 404);
    const cat = CATEGORIES.find((c) => c.slug === recipe.category_slug) || CATEGORIES[2];
    const sender = db.users.find((u) => u.id === share.created_by_id);
    const family = db.families.find((f) => f.id === recipe.family_id);
    return {
      share: { ...share, shared_by_name: sender?.name || 'Family Member', family_name: family?.name || 'Family Kitchen' },
      recipe: { ...recipe, category_name: cat.name, category_color: cat.color, total_time_min: Number(recipe.prep_time_min || 0) + Number(recipe.cook_time_min || 0) },
    };
  }

  // Protected recipe routes
  if (pathname === '/api/recipes/meta/categories') {
    const user = requireUser(db);
    return {
      categories: CATEGORIES.map((c) => ({ ...c, recipe_count: db.recipes.filter((r) => r.family_id === user.family_id && r.category_slug === c.slug).length })),
      preferences: PREFERENCES,
    };
  }
  if (pathname === '/api/recipes/meta/samples') {
    requireUser(db);
    return {
      samples: [
        { id: 'sample-card-pancakes', title: "Abuela's Cinnamon Buttermilk Pancakes", url: '/uploads/sample-cinnamon-pancakes.png', note: 'Warm heirloom breakfast card with clear handwriting and fractions.' },
        { id: 'sample-card-soup', title: 'Roasted Tomato Basil Soup', url: '/uploads/sample-tomato-soup.png', note: 'Slightly tilted aged index card ideal for testing deskew + contrast boost.' },
        { id: 'sample-card-lemon-cake', title: "Aunt Sofia's Lemon Olive Oil Cake", url: '/uploads/sample-lemon-cake.png', note: 'Cream recipe card featuring ingredients, steps, tip, and story.' },
      ],
    };
  }
  if (pathname === '/api/recipes/meta/dashboard') {
    const user = requireUser(db);
    const famRecipes = db.recipes.filter((r) => r.family_id === user.family_id);
    return {
      stats: {
        total_recipes: famRecipes.length,
        scanned_recipes: famRecipes.filter((r) => r.original_image_path || r.source_type === 'ocr').length,
        stories_count: famRecipes.filter((r) => String(r.story || '').trim().length > 0).length,
        favorites_count: db.favorites.filter((f) => f.user_id === user.id && famRecipes.some((r) => r.id === f.recipe_id)).length,
        active_shares_count: db.shares.filter((s) => !s.revoked_at && famRecipes.some((r) => r.id === s.recipe_id)).length,
        family_members_count: db.users.filter((u) => u.family_id === user.family_id).length,
      },
      categories: CATEGORIES.map((c) => ({ ...c, recipe_count: famRecipes.filter((r) => r.category_slug === c.slug).length })),
      recent: [...famRecipes].sort((a, b) => b.id - a.id).slice(0, 6).map((r) => hydrateRecipe(db, r, user)),
      favorites: famRecipes.filter((r) => db.favorites.some((f) => f.user_id === user.id && f.recipe_id === r.id)).slice(0, 4).map((r) => hydrateRecipe(db, r, user)),
      stories: famRecipes.filter((r) => String(r.story || '').trim().length > 0).slice(0, 4).map((r) => hydrateRecipe(db, r, user)),
    };
  }
  if (pathname === '/api/recipes/parse-text' && method === 'POST') {
    requireUser(db);
    return { parsed: parseRecipeText(body?.text || '') };
  }
  if (pathname === '/api/recipes/upload-image' && method === 'POST') {
    requireUser(db);
    const file = isFormData ? body.get('image') : null;
    if (!file) throw apiError('Please select an image file to upload.');
    const dataUrl = await fileToCompressedDataUrl(file);
    return { url: dataUrl, filename: file.name || 'uploaded.jpg', size: file.size || 0 };
  }
  if (pathname === '/api/recipes' && method === 'GET') {
    const user = requireUser(db);
    let list = db.recipes.filter((r) => r.family_id === user.family_id);
    const q = (params.get('q') || '').trim().toLowerCase();
    const cat = (params.get('category') || '').toLowerCase();
    const ing = (params.get('ingredient') || '').trim().toLowerCase();
    const tag = (params.get('tag') || '').toLowerCase();
    const source = params.get('source') || '';
    const maxTime = Number(params.get('maxTime') || 0);
    const favOnly = params.get('favorites') === '1';
    const sort = params.get('sort') || 'newest';

    if (cat && cat !== 'all') list = list.filter((r) => r.category_slug === cat);
    if (source === 'ocr' || source === 'manual') list = list.filter((r) => r.source_type === source);
    if (favOnly) list = list.filter((r) => db.favorites.some((f) => f.user_id === user.id && f.recipe_id === r.id));
    if (maxTime > 0) list = list.filter((r) => { const t = Number(r.prep_time_min || 0) + Number(r.cook_time_min || 0); return t > 0 && t <= maxTime; });
    if (ing) list = list.filter((r) => (r.ingredients || []).some((i) => i.name.toLowerCase().includes(ing)));
    if (tag) list = list.filter((r) => (r.tags || []).some((t) => t.toLowerCase() === tag));
    if (q) {
      list = list.filter((r) =>
        [r.title, r.description, r.tips, r.story, r.story_author, ...(r.tags || []), ...(r.ingredients || []).map((i) => `${i.name} ${i.notes}`), ...(r.steps || []).map((s) => s.instruction)]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    if (sort === 'oldest') list.sort((a, b) => a.id - b.id);
    else if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'quickest') list.sort((a, b) => (a.prep_time_min + a.cook_time_min || 9999) - (b.prep_time_min + b.cook_time_min || 9999));
    else if (sort === 'favorites') list.sort((a, b) => db.favorites.filter((f) => f.recipe_id === b.id).length - db.favorites.filter((f) => f.recipe_id === a.id).length);
    else list.sort((a, b) => b.id - a.id);

    const recipes = list.map((r) => hydrateRecipe(db, r, user));
    return { recipes, total: recipes.length };
  }
  if (pathname === '/api/recipes' && method === 'POST') {
    const user = requireUser(db);
    if (!String(body?.title || '').trim()) throw apiError('Recipe title is required.');
    const created = {
      id: db.nextRecipeId++, family_id: user.family_id, author_id: user.id, updated_by_id: user.id,
      title: String(body.title).trim(), description: String(body.description || ''),
      category_slug: body.category_slug || 'dinner', servings: Number(body.servings) || 4,
      prep_time_min: Number(body.prep_time_min) || 0, cook_time_min: Number(body.cook_time_min) || 0,
      difficulty: body.difficulty || 'Medium', tags: Array.isArray(body.tags) ? body.tags : [],
      tips: String(body.tips || ''), story: String(body.story || ''),
      story_author: String(body.story_author || ''), story_occasion: String(body.story_occasion || ''),
      origin_year: String(body.origin_year || ''),
      original_image_path: body.original_image_path || null, processed_image_path: body.processed_image_path || null,
      raw_ocr_text: String(body.raw_ocr_text || ''), ocr_confidence: body.ocr_confidence ?? null,
      ocr_engine: body.ocr_engine || null, source_type: body.source_type === 'ocr' ? 'ocr' : 'manual',
      ingredients: normalizeIngs(body.ingredients), steps: normalizeSteps(body.steps),
      created_at: nowIso(), updated_at: nowIso(),
    };
    db.recipes.push(created);
    saveDb(db);
    return { recipe: hydrateRecipe(db, created, user, true) };
  }

  const favMatch = pathname.match(/^\/api\/recipes\/(\d+)\/favorite$/);
  if (favMatch && method === 'POST') {
    const user = requireUser(db);
    const rid = Number(favMatch[1]);
    const idx = db.favorites.findIndex((f) => f.user_id === user.id && f.recipe_id === rid);
    let isFav;
    if (idx >= 0) { db.favorites.splice(idx, 1); isFav = false; }
    else { db.favorites.push({ user_id: user.id, recipe_id: rid }); isFav = true; }
    saveDb(db);
    return { is_favorite: isFav, favorite_count: db.favorites.filter((f) => f.recipe_id === rid).length };
  }

  const recipeMatch = pathname.match(/^\/api\/recipes\/(\d+)$/);
  if (recipeMatch) {
    const user = requireUser(db);
    const rid = Number(recipeMatch[1]);
    const r = db.recipes.find((item) => item.id === rid && item.family_id === user.family_id);
    if (!r) throw apiError('Recipe not found.', 404);
    if (method === 'GET') return { recipe: hydrateRecipe(db, r, user, true) };
    if (method === 'PUT') {
      if (user.role !== 'admin' && r.author_id !== user.id) throw apiError('Only the recipe creator or a family admin can edit this recipe.', 403);
      Object.assign(r, {
        title: String(body?.title ?? r.title).trim(),
        description: body?.description ?? r.description,
        category_slug: body?.category_slug ?? r.category_slug,
        servings: Number(body?.servings ?? r.servings) || 4,
        prep_time_min: Number(body?.prep_time_min ?? r.prep_time_min) || 0,
        cook_time_min: Number(body?.cook_time_min ?? r.cook_time_min) || 0,
        difficulty: body?.difficulty ?? r.difficulty,
        tags: Array.isArray(body?.tags) ? body.tags : r.tags,
        tips: body?.tips ?? r.tips,
        story: body?.story ?? r.story,
        story_author: body?.story_author ?? r.story_author,
        story_occasion: body?.story_occasion ?? r.story_occasion,
        origin_year: body?.origin_year ?? r.origin_year,
        original_image_path: body?.original_image_path === null ? null : (body?.original_image_path ?? r.original_image_path),
        processed_image_path: body?.processed_image_path === null ? null : (body?.processed_image_path ?? r.processed_image_path),
        ingredients: Array.isArray(body?.ingredients) ? normalizeIngs(body.ingredients) : r.ingredients,
        steps: Array.isArray(body?.steps) ? normalizeSteps(body.steps) : r.steps,
        updated_by_id: user.id,
        updated_at: nowIso(),
      });
      saveDb(db);
      return { recipe: hydrateRecipe(db, r, user, true) };
    }
    if (method === 'DELETE') {
      if (user.role !== 'admin' && r.author_id !== user.id) throw apiError('Only the recipe creator or a family admin can delete this recipe.', 403);
      db.recipes = db.recipes.filter((item) => item.id !== rid);
      db.favorites = db.favorites.filter((f) => f.recipe_id !== rid);
      db.shares = db.shares.filter((s) => s.recipe_id !== rid);
      saveDb(db);
      return { ok: true };
    }
  }

  // Shares
  if (pathname === '/api/shares' && method === 'GET') {
    const user = requireUser(db);
    const ridFilter = Number(params.get('recipe_id') || 0);
    const list = db.shares
      .filter((s) => {
        const r = db.recipes.find((rec) => rec.id === s.recipe_id);
        return r && r.family_id === user.family_id && (!ridFilter || s.recipe_id === ridFilter);
      })
      .map((s) => {
        const r = db.recipes.find((rec) => rec.id === s.recipe_id);
        const creator = db.users.find((u) => u.id === s.created_by_id);
        return { ...s, recipe_title: r?.title || 'Recipe', created_by_name: creator?.name || 'Member' };
      })
      .sort((a, b) => b.id - a.id);
    return { shares: list };
  }
  if (pathname === '/api/shares' && method === 'POST') {
    const user = requireUser(db);
    const rid = Number(body?.recipe_id);
    const r = db.recipes.find((rec) => rec.id === rid && rec.family_id === user.family_id);
    if (!r) throw apiError('Recipe not found.', 404);
    const days = Number(body?.expires_in_days || 0);
    const share = {
      id: db.nextShareId++, recipe_id: rid, created_by_id: user.id, token: randToken(),
      recipient_name: String(body?.recipient_name || ''), recipient_email: String(body?.recipient_email || ''),
      message: String(body?.message || ''),
      expires_at: days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null,
      revoked_at: null, view_count: 0, last_viewed_at: null, created_at: nowIso(),
    };
    db.shares.push(share);
    saveDb(db);
    return { share: { ...share, recipe_title: r.title, created_by_name: user.name } };
  }
  const revokeMatch = pathname.match(/^\/api\/shares\/(\d+)\/revoke$/);
  if (revokeMatch && method === 'POST') {
    const user = requireUser(db);
    const sid = Number(revokeMatch[1]);
    const s = db.shares.find((item) => item.id === sid);
    if (!s) throw apiError('Share link not found.', 404);
    if (user.role !== 'admin' && s.created_by_id !== user.id) throw apiError('Not authorized.', 403);
    s.revoked_at = nowIso();
    saveDb(db);
    return { share: s };
  }

  throw apiError(`Unhandled route: ${method} ${pathname}`, 404);
}
