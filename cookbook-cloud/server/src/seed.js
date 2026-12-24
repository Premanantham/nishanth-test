import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, getUploadDir, initDb, plain, runInTransaction } from './db.js';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);

export function seedDemoData({ force = false } = {}) {
  const db = getDb();
  const existingFamilies = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM families`).get()?.cnt || 0);
  if (existingFamilies > 0 && !force) {
    return { seeded: false, reason: 'Database already contains data.' };
  }

  const existingRivera = plain(db.prepare(`SELECT id FROM families WHERE join_code = 'RIVE-1978'`).get());
  if (existingRivera) {
    return { seeded: false, reason: 'Demo family already seeded.' };
  }

  const uploadDir = getUploadDir();
  const hasImage = (name) => (fs.existsSync(path.join(uploadDir, name)) ? `/uploads/${name}` : null);

  runInTransaction(db, () => {
    const famRes = db
      .prepare(`INSERT INTO families (name, motto, origin, join_code) VALUES (?, ?, ?, ?)`)
      .run(
        'The Rivera Family Kitchen',
        'Every smudge of flour and marginalia note is a voice from our table.',
        'Oaxaca & Santa Fe — est. 1978',
        'RIVE-1978'
      );
    const familyId = Number(famRes.lastInsertRowid);

    const elenaRes = db
      .prepare(
        `INSERT INTO users (family_id, name, email, password_hash, role, family_role_title, bio, favorite_cuisine, avatar_color)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        familyId,
        'Elena Rivera',
        'elena@riverafamily.demo',
        hashPassword('Cookbook123!'),
        'admin',
        'Family Archivist',
        'Collecting Abuela’s handwritten index cards and Sunday dinner stories so the next generation never loses a pinch of cinnamon.',
        'Mexican Home Cooking & Rustic Baking',
        '#B84A32'
      );
    const elenaId = Number(elenaRes.lastInsertRowid);

    const mateoRes = db
      .prepare(
        `INSERT INTO users (family_id, name, email, password_hash, role, family_role_title, bio, favorite_cuisine, avatar_color)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        familyId,
        'Mateo Rivera',
        'mateo@riverafamily.demo',
        hashPassword('Cookbook123!'),
        'member',
        'Weekend Baker & Grill Master',
        'Scaling recipes for big backyard cookouts and learning sourdough from Aunt Sofia.',
        'Wood-Fired Mains & Artisan Breads',
        '#3E5C49'
      );
    const mateoId = Number(mateoRes.lastInsertRowid);

    const demoRecipes = [
      {
        author_id: elenaId,
        title: "Abuela's Cinnamon Buttermilk Pancakes",
        description: 'Fluffy griddle cakes perfumed with Ceylon cinnamon, vanilla, and browned butter — our Sunday morning ritual.',
        category_slug: 'breakfast',
        servings: 4,
        prep_time_min: 10,
        cook_time_min: 15,
        difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Kid-Friendly', 'Quick Meal'],
        tips: 'Let the batter rest 10 minutes before ladling so the flour hydrates and the baking powder activates. Wipe the cast-iron skillet lightly with browned butter between batches.',
        story: 'Abuela kept this card pinned inside the pantry door with a faded clothespin. Whenever cousins slept over, the smell of toasted cinnamon on the iron griddle woke everyone before 7 AM.',
        story_author: 'Abuela Carmen Rivera',
        story_occasion: 'Sunday Mornings',
        origin_year: '1978',
        original_image_path: hasImage('sample-cinnamon-pancakes.png'),
        processed_image_path: hasImage('sample-cinnamon-pancakes.png'),
        source_type: hasImage('sample-cinnamon-pancakes.png') ? 'ocr' : 'manual',
        ocr_confidence: hasImage('sample-cinnamon-pancakes.png') ? 94.2 : null,
        ocr_engine: hasImage('sample-cinnamon-pancakes.png') ? 'tesseract.js' : null,
        raw_ocr_text:
          "Abuela's Cinnamon Buttermilk Pancakes\nServes: 4\nPrep: 10 mins\nCook: 15 mins\n\nIngredients:\n1 1/2 cups all-purpose flour\n2 tbsp brown sugar\n1 tsp ground cinnamon\n1 tsp baking powder\n1/2 tsp baking soda\n1/4 tsp kosher salt\n1 1/4 cups buttermilk, room temperature\n1 large egg, beaten\n3 tbsp unsalted butter, melted\n1 tsp pure vanilla extract\n\nInstructions:\n1. Whisk flour, brown sugar, cinnamon, baking powder, baking soda, and salt in a large bowl.\n2. In a separate pitcher, whisk buttermilk, egg, melted butter, and vanilla until smooth.\n3. Pour wet ingredients into dry and fold gently until just combined; leave a few small lumps.\n4. Heat a lightly buttered griddle over medium heat and cook 1/4-cup scoops 2 minutes per side.\n\nTips:\nLet the batter rest 10 minutes before ladling so the pancakes rise tall and tender.\n\nStory:\nAbuela kept this card pinned inside the pantry door with a faded clothespin.",
        ingredients: [
          { qty: 1.5, text: '1 1/2', unit: 'cups', name: 'all-purpose flour', notes: '' },
          { qty: 2, text: '2', unit: 'tbsp', name: 'brown sugar', notes: 'lightly packed' },
          { qty: 1, text: '1', unit: 'tsp', name: 'ground cinnamon', notes: 'Ceylon preferred' },
          { qty: 1, text: '1', unit: 'tsp', name: 'baking powder', notes: '' },
          { qty: 0.5, text: '1/2', unit: 'tsp', name: 'baking soda', notes: '' },
          { qty: 0.25, text: '1/4', unit: 'tsp', name: 'kosher salt', notes: '' },
          { qty: 1.25, text: '1 1/4', unit: 'cups', name: 'buttermilk', notes: 'room temperature' },
          { qty: 1, text: '1', unit: 'large', name: 'egg', notes: 'lightly beaten' },
          { qty: 3, text: '3', unit: 'tbsp', name: 'unsalted butter', notes: 'melted and cooled' },
          { qty: 1, text: '1', unit: 'tsp', name: 'pure vanilla extract', notes: '' },
        ],
        steps: [
          { instruction: 'Whisk flour, brown sugar, cinnamon, baking powder, baking soda, and salt in a large mixing bowl.', timer: null },
          { instruction: 'In a separate pitcher, whisk buttermilk, egg, melted butter, and vanilla until smooth.', timer: null },
          { instruction: 'Pour the wet ingredients into the dry ingredients and fold gently with a spatula until just combined; a few small lumps keep them fluffy.', timer: null },
          { instruction: 'Rest the batter for 10 minutes while preheating a cast-iron griddle over medium heat.', timer: 10 },
          { instruction: 'Ladle 1/4-cup portions onto the lightly buttered griddle. Cook about 2 minutes until bubbles set, flip, and cook 90 seconds more until golden.', timer: 4 },
        ],
        favoriteFor: [elenaId, mateoId],
      },
      {
        author_id: elenaId,
        title: 'Roasted Tomato Basil Soup',
        description: 'Velvety sheet-pan roasted tomatoes blended with caramelized garlic, fresh sweet basil, and a splash of cream.',
        category_slug: 'soups',
        servings: 6,
        prep_time_min: 15,
        cook_time_min: 45,
        difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Gluten-Free', 'Make-Ahead'],
        tips: 'Add a tiny pinch of baking soda right before blending if late-season tomatoes taste overly sharp. Serve alongside toasted sourdough brushed with garlic.',
        story: 'Written on the back of a green recipe card during a rainy October in 1994 after the garden produced forty pounds of Roma tomatoes in a single week.',
        story_author: 'Tía Rosa',
        story_occasion: 'Autumn Harvest',
        origin_year: '1994',
        original_image_path: hasImage('sample-tomato-soup.png'),
        processed_image_path: hasImage('sample-tomato-soup.png'),
        source_type: hasImage('sample-tomato-soup.png') ? 'ocr' : 'manual',
        ocr_confidence: hasImage('sample-tomato-soup.png') ? 91.8 : null,
        ocr_engine: hasImage('sample-tomato-soup.png') ? 'tesseract.js' : null,
        raw_ocr_text:
          'Roasted Tomato Basil Soup\nServes: 6\nPrep: 15 mins\nCook: 45 mins\n\nIngredients:\n3 lbs ripe Roma tomatoes, halved\n1 large yellow onion, quartered\n6 cloves garlic, unpeeled\n3 tbsp olive oil\n2 cups vegetable broth\n1/2 cup fresh basil leaves\n1/3 cup heavy cream\n1 tsp sea salt\n\nInstructions:\n1. Preheat oven to 425 F and toss tomatoes, onion, and garlic with olive oil and salt.\n2. Roast 35 minutes until edges blister and caramelize.\n3. Squeeze roasted garlic from skins and simmer everything with broth for 10 minutes.\n4. Blend with fresh basil until velvety, then stir in cream.',
        ingredients: [
          { qty: 3, text: '3', unit: 'lbs', name: 'ripe Roma tomatoes', notes: 'halved lengthwise' },
          { qty: 1, text: '1', unit: 'large', name: 'yellow onion', notes: 'quartered' },
          { qty: 6, text: '6', unit: 'cloves', name: 'garlic', notes: 'unpeeled' },
          { qty: 3, text: '3', unit: 'tbsp', name: 'extra-virgin olive oil', notes: '' },
          { qty: 2, text: '2', unit: 'cups', name: 'vegetable broth', notes: 'low sodium' },
          { qty: 0.5, text: '1/2', unit: 'cup', name: 'fresh basil leaves', notes: 'loosely packed' },
          { qty: 0.33, text: '1/3', unit: 'cup', name: 'heavy cream', notes: 'or coconut milk for vegan' },
          { qty: 1, text: '1', unit: 'tsp', name: 'sea salt', notes: 'plus freshly cracked pepper' },
        ],
        steps: [
          { instruction: 'Preheat oven to 425°F (220°C). Arrange halved tomatoes, onion quarters, and unpeeled garlic cloves on a parchment-lined sheet pan.', timer: null },
          { instruction: 'Drizzle with olive oil, season with sea salt and black pepper, and roast until deeply caramelized and blistered.', timer: 35 },
          { instruction: 'Let cool briefly, squeeze the soft garlic from its skins, and transfer everything with pan juices into a soup pot.', timer: null },
          { instruction: 'Pour in vegetable broth and simmer gently for 10 minutes.', timer: 10 },
          { instruction: 'Add fresh basil leaves, blend until velvety smooth, stir in heavy cream, and taste for seasoning before serving.', timer: null },
        ],
        favoriteFor: [elenaId],
      },
      {
        author_id: mateoId,
        title: "Aunt Sofia's Lemon Olive Oil Cake",
        description: 'Bright, tender single-layer cake scented with Meyer lemon zest and fruity olive oil — even better the next morning.',
        category_slug: 'desserts',
        servings: 8,
        prep_time_min: 15,
        cook_time_min: 40,
        difficulty: 'Easy',
        tags: ['Heirloom', 'Vegetarian', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Rub the lemon zest directly into the sugar with your fingertips until fragrant before adding eggs. Dust with powdered sugar only once completely cool.',
        story: 'Aunt Sofia baked this for every graduation and Sunday afternoon cafecito. The original cream card still smells faintly of lemon oil.',
        story_author: 'Aunt Sofia Delgado',
        story_occasion: 'Sunday Cafecito',
        origin_year: '1986',
        original_image_path: hasImage('sample-lemon-cake.png'),
        processed_image_path: hasImage('sample-lemon-cake.png'),
        source_type: hasImage('sample-lemon-cake.png') ? 'ocr' : 'manual',
        ocr_confidence: hasImage('sample-lemon-cake.png') ? 93.5 : null,
        ocr_engine: hasImage('sample-lemon-cake.png') ? 'tesseract.js' : null,
        raw_ocr_text:
          "Aunt Sofia's Lemon Olive Oil Cake\nServes: 8\nPrep: 15 mins\nCook: 40 mins\n\nIngredients:\n2 cups all-purpose flour\n1 1/4 cups granulated sugar\n3 tbsp fresh lemon zest\n3 large eggs\n3/4 cup extra-virgin olive oil\n1/2 cup fresh lemon juice\n1 1/2 tsp baking powder\n1/2 tsp fine salt",
        ingredients: [
          { qty: 2, text: '2', unit: 'cups', name: 'all-purpose flour', notes: '' },
          { qty: 1.25, text: '1 1/4', unit: 'cups', name: 'granulated sugar', notes: '' },
          { qty: 3, text: '3', unit: 'tbsp', name: 'fresh lemon zest', notes: 'from about 3 lemons' },
          { qty: 3, text: '3', unit: 'large', name: 'eggs', notes: 'room temperature' },
          { qty: 0.75, text: '3/4', unit: 'cup', name: 'extra-virgin olive oil', notes: 'mild & fruity' },
          { qty: 0.5, text: '1/2', unit: 'cup', name: 'fresh lemon juice', notes: '' },
          { qty: 1.5, text: '1 1/2', unit: 'tsp', name: 'baking powder', notes: '' },
          { qty: 0.5, text: '1/2', unit: 'tsp', name: 'fine salt', notes: '' },
        ],
        steps: [
          { instruction: 'Preheat oven to 350°F (175°C). Grease a 9-inch springform or cake pan and line the bottom with parchment paper.', timer: null },
          { instruction: 'Rub the lemon zest into the sugar with your fingers until glossy and fragrant. Whisk in eggs one at a time until pale.', timer: null },
          { instruction: 'Stream in the olive oil and fresh lemon juice while whisking gently.', timer: null },
          { instruction: 'Fold in flour, baking powder, and salt until no dry streaks remain.', timer: null },
          { instruction: 'Bake 38–42 minutes until the top springs back and a toothpick exits clean. Cool completely before dusting with powdered sugar.', timer: 40 },
        ],
        favoriteFor: [elenaId, mateoId],
      },
      {
        author_id: elenaId,
        title: 'Smoky Green Chile Chicken Enchiladas',
        description: 'Layered corn tortillas baked with Hatch green chile cream sauce, shredded herb chicken, and sharp Monterey Jack.',
        category_slug: 'dinner',
        servings: 6,
        prep_time_min: 25,
        cook_time_min: 30,
        difficulty: 'Medium',
        tags: ['Heirloom', 'Gluten-Free', 'Spicy', 'Make-Ahead'],
        tips: 'Briefly pass each corn tortilla through warm skillet oil or broth before layering so the edges never crack or turn soggy in the oven.',
        story: 'Every September after the roasting drums lined the market in Santa Fe, we packed the freezer with green chiles so we could make this tray on cold winter evenings.',
        story_author: 'Elena Rivera',
        story_occasion: 'Friday Family Night',
        origin_year: '1989',
        source_type: 'manual',
        ingredients: [
          { qty: 3, text: '3', unit: 'cups', name: 'cooked shredded chicken', notes: 'rotisserie or poached' },
          { qty: 12, text: '12', unit: 'pieces', name: 'corn tortillas', notes: '' },
          { qty: 1.5, text: '1 1/2', unit: 'cups', name: 'roasted Hatch green chiles', notes: 'seeded and chopped' },
          { qty: 2, text: '2', unit: 'cups', name: 'chicken broth', notes: '' },
          { qty: 0.75, text: '3/4', unit: 'cup', name: 'Mexican crema', notes: 'or sour cream' },
          { qty: 2.5, text: '2 1/2', unit: 'cups', name: 'Monterey Jack cheese', notes: 'freshly grated' },
          { qty: 1, text: '1', unit: 'medium', name: 'white onion', notes: 'diced' },
          { qty: 1, text: '1', unit: 'tsp', name: 'ground cumin', notes: '' },
        ],
        steps: [
          { instruction: 'Sauté diced onion until translucent, then stir in green chiles, cumin, and chicken broth. Simmer 10 minutes.', timer: 10 },
          { instruction: 'Blend the sauce with Mexican crema until silky green and season with salt.', timer: null },
          { instruction: 'Spread a ladle of sauce in a 9×13 baking dish. Dip tortillas in sauce, fill with chicken and cheese, roll seam-side down.', timer: null },
          { instruction: 'Pour remaining sauce over top, scatter remaining cheese, and bake uncovered at 375°F until bubbling and golden.', timer: 30 },
        ],
        favoriteFor: [mateoId],
      },
      {
        author_id: mateoId,
        title: 'Warm Rosemary Sea Salt Focaccia',
        description: 'Crisp-bottomed, airy dimpled hearth bread soaked with golden olive oil, rosemary needles, and flaky salt.',
        category_slug: 'baking',
        servings: 8,
        prep_time_min: 20,
        cook_time_min: 25,
        difficulty: 'Medium',
        tags: ['Vegan', 'Vegetarian', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Overnight cold fermentation in the fridge builds complex sourdough-like flavor and huge airy bubbles with zero kneading.',
        story: 'Mateo adapted this during the winter of 2020 so we could drop warm foil-wrapped slabs on the grandparents’ porch every Friday.',
        story_author: 'Mateo Rivera',
        story_occasion: 'Friday Porch Drops',
        origin_year: '2020',
        source_type: 'manual',
        ingredients: [
          { qty: 4, text: '4', unit: 'cups', name: 'bread flour', notes: '' },
          { qty: 2, text: '2', unit: 'cups', name: 'warm water', notes: 'about 100°F' },
          { qty: 2, text: '2', unit: 'tsp', name: 'instant yeast', notes: '' },
          { qty: 2, text: '2', unit: 'tsp', name: 'fine sea salt', notes: '' },
          { qty: 0.25, text: '1/4', unit: 'cup', name: 'extra-virgin olive oil', notes: 'plus extra for pan' },
          { qty: 2, text: '2', unit: 'tbsp', name: 'fresh rosemary needles', notes: '' },
          { qty: 1, text: '1', unit: 'tsp', name: 'flaky sea salt', notes: 'Maldon preferred' },
        ],
        steps: [
          { instruction: 'Stir flour, salt, yeast, and warm water into a shaggy wet dough. Cover and refrigerate 12 to 24 hours.', timer: null },
          { instruction: 'Coat a 9×13 pan generously with olive oil, gently turn out the dough, and let rise until puffy.', timer: 90 },
          { instruction: 'Oil fingertips, press deep dimples all over the dough, scatter rosemary and flaky salt.', timer: null },
          { instruction: 'Bake on the lower-middle rack at 425°F for 22–26 minutes until deeply golden brown.', timer: 25 },
        ],
        favoriteFor: [],
      },
      {
        author_id: elenaId,
        title: 'Spiced Hibiscus & Orange Agua Fresca',
        description: 'Jewel-red chilled hibiscus infusion steeped with cinnamon bark, clove, and fresh Valencia orange peel.',
        category_slug: 'drinks',
        servings: 6,
        prep_time_min: 10,
        cook_time_min: 15,
        difficulty: 'Easy',
        tags: ['Heirloom', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Quick Meal'],
        tips: 'Strain out the hibiscus petals after 15 minutes so the drink stays bright and floral instead of overly tannic.',
        story: 'Served in a chipped glass pitcher at every backyard birthday party, always garnished with a thin wheel of orange and crushed ice.',
        story_author: 'Abuela Carmen Rivera',
        story_occasion: 'Summer Birthdays',
        origin_year: '1982',
        source_type: 'manual',
        ingredients: [
          { qty: 1, text: '1', unit: 'cup', name: 'dried hibiscus flowers', notes: 'jamaica' },
          { qty: 6, text: '6', unit: 'cups', name: 'cold water', notes: 'divided' },
          { qty: 0.5, text: '1/2', unit: 'cup', name: 'cane sugar', notes: 'adjust to taste' },
          { qty: 1, text: '1', unit: 'piece', name: 'Mexican cinnamon stick', notes: '' },
          { qty: 2, text: '2', unit: 'slices', name: 'fresh orange peel', notes: '' },
        ],
        steps: [
          { instruction: 'Bring 2 cups of water to a boil with the cinnamon stick and orange peel. Turn off heat and add hibiscus petals.', timer: 15 },
          { instruction: 'Steep covered for 15 minutes, then strain through a fine-mesh sieve into a pitcher.', timer: null },
          { instruction: 'Stir in cane sugar until dissolved, top with 4 cups cold water, and chill over ice.', timer: null },
        ],
        favoriteFor: [elenaId],
      },
      {
        author_id: mateoId,
        title: 'Charred Corn & Avocado Heirloom Salad',
        description: 'Crisp summer corn blistered in cast iron, tossed with lime, cotija, heirloom tomatoes, and creamy avocado.',
        category_slug: 'lunch',
        servings: 4,
        prep_time_min: 15,
        cook_time_min: 10,
        difficulty: 'Easy',
        tags: ['Vegetarian', 'Gluten-Free', 'Quick Meal', 'Kid-Friendly'],
        tips: 'Add the diced avocado last and fold with just two gentle turns so the edges stay crisp and emerald green.',
        story: 'Our go-to midday porch lunch whenever heirloom tomatoes ripen at the farmers market.',
        story_author: 'Mateo Rivera',
        story_occasion: 'Summer Lunches',
        origin_year: '2018',
        source_type: 'manual',
        ingredients: [
          { qty: 4, text: '4', unit: 'pieces', name: 'fresh sweet corn ears', notes: 'shucked' },
          { qty: 2, text: '2', unit: 'large', name: 'ripe avocados', notes: 'diced' },
          { qty: 1.5, text: '1 1/2', unit: 'cups', name: 'heirloom cherry tomatoes', notes: 'halved' },
          { qty: 0.5, text: '1/2', unit: 'cup', name: 'cotija cheese', notes: 'crumbled' },
          { qty: 0.25, text: '1/4', unit: 'cup', name: 'fresh cilantro', notes: 'chopped' },
          { qty: 3, text: '3', unit: 'tbsp', name: 'fresh lime juice', notes: '' },
          { qty: 2, text: '2', unit: 'tbsp', name: 'olive oil', notes: '' },
        ],
        steps: [
          { instruction: 'Char corn kernels in a dry cast-iron skillet over high heat until lightly blistered, about 6 minutes.', timer: 6 },
          { instruction: 'Cool briefly in a large bowl, then toss with cherry tomatoes, cilantro, olive oil, and lime juice.', timer: null },
          { instruction: 'Fold in avocado and crumbled cotija right before serving with flaky salt.', timer: null },
        ],
        favoriteFor: [],
      },
      {
        author_id: elenaId,
        title: 'Nochebuena Red Chile Pork Tamales',
        description: 'Pillowy whipped masa steamed in fragrant corn husks around slow-braised ancho and guajillo pork shoulder.',
        category_slug: 'holidays',
        servings: 12,
        prep_time_min: 90,
        cook_time_min: 120,
        difficulty: 'Heirloom',
        tags: ['Heirloom', 'Gluten-Free', 'Dairy-Free', 'Make-Ahead'],
        tips: 'Test your whipped masa by dropping a half-teaspoon into cool water — if it floats like a cloud, your tamales will steam tender and light.',
        story: 'Every December 23rd, three generations gather around the dining table with a stack of warm corn husks, music playing, and storytelling lasting past midnight.',
        story_author: 'Abuela Carmen Rivera',
        story_occasion: 'Christmas Eve (Nochebuena)',
        origin_year: '1972',
        source_type: 'manual',
        ingredients: [
          { qty: 3, text: '3', unit: 'lbs', name: 'pork shoulder', notes: 'cut into chunks' },
          { qty: 6, text: '6', unit: 'pieces', name: 'dried guajillo chiles', notes: 'stemmed & seeded' },
          { qty: 4, text: '4', unit: 'cups', name: 'masa harina', notes: 'for tamales' },
          { qty: 1, text: '1', unit: 'cup', name: 'lard or vegetable shortening', notes: 'softened' },
          { qty: 3, text: '3', unit: 'cups', name: 'warm pork broth', notes: '' },
          { qty: 24, text: '24', unit: 'pieces', name: 'dried corn husks', notes: 'soaked warm' },
        ],
        steps: [
          { instruction: 'Simmer pork shoulder with onion, garlic, and bay leaf until fork-tender. Shred and reserve the flavorful broth.', timer: 90 },
          { instruction: 'Toast and soak guajillo chiles, then blend with broth and garlic into a smooth red sauce and toss with shredded pork.', timer: null },
          { instruction: 'Whip softened lard until fluffy, then beat in masa harina, baking powder, salt, and warm broth until airy.', timer: null },
          { instruction: 'Spread masa onto soaked husks, spoon in chile pork, fold snugly, and steam upright for 75 minutes until husks peel cleanly away.', timer: 75 },
        ],
        favoriteFor: [elenaId, mateoId],
      },
    ];

    const insertRecipe = db.prepare(
      `INSERT INTO recipes (
        family_id, author_id, updated_by_id, title, description, category_slug,
        servings, prep_time_min, cook_time_min, difficulty, tags_json,
        tips, story, story_author, story_occasion, origin_year,
        original_image_path, processed_image_path, raw_ocr_text, ocr_confidence, ocr_engine, source_type, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    const insertIng = db.prepare(
      `INSERT INTO ingredients (recipe_id, sort_order, quantity, quantity_text, unit, name, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertStep = db.prepare(
      `INSERT INTO steps (recipe_id, step_number, instruction, timer_minutes) VALUES (?, ?, ?, ?)`
    );
    const insertFav = db.prepare(`INSERT OR IGNORE INTO favorites (user_id, recipe_id) VALUES (?, ?)`);

    let firstRecipeId = null;
    for (const r of demoRecipes) {
      const res = insertRecipe.run(
        familyId,
        r.author_id,
        r.author_id,
        r.title,
        r.description,
        r.category_slug,
        r.servings,
        r.prep_time_min,
        r.cook_time_min,
        r.difficulty,
        JSON.stringify(r.tags),
        r.tips,
        r.story,
        r.story_author,
        r.story_occasion,
        r.origin_year,
        r.original_image_path || null,
        r.processed_image_path || null,
        r.raw_ocr_text || '',
        r.ocr_confidence ?? null,
        r.ocr_engine || null,
        r.source_type || 'manual'
      );
      const rId = Number(res.lastInsertRowid);
      if (!firstRecipeId) firstRecipeId = rId;

      r.ingredients.forEach((ing, i) => {
        insertIng.run(rId, i + 1, ing.qty, ing.text, ing.unit, ing.name, ing.notes);
      });
      r.steps.forEach((st, i) => {
        insertStep.run(rId, i + 1, st.instruction, st.timer);
      });
      for (const uid of r.favoriteFor || []) {
        insertFav.run(uid, rId);
      }
    }

    if (firstRecipeId) {
      const shareToken = `demo-${crypto.randomBytes(6).toString('hex')}`;
      db.prepare(
        `INSERT INTO shares (recipe_id, created_by_id, token, recipient_name, recipient_email, message, view_count)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        firstRecipeId,
        elenaId,
        shareToken,
        'Aunt Clara & Cousins',
        'clara@example.com',
        'Here is Abuela’s original pancake card we promised to send before the weekend visit!',
        4
      );
    }
  });

  return { seeded: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  initDb();
  const result = seedDemoData({ force: process.argv.includes('--force') });
  console.log('Seed result:', result);
}
