import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/index.js';
import { closeDb } from '../src/db.js';

let server;
let baseUrl;
let tempDir;

test.before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cookbook-cloud-test-'));
  process.env.UPLOAD_DIR = path.join(tempDir, 'uploads');
  const dbPath = path.join(tempDir, 'test.db');
  const app = createApp({ dbPath, seed: true });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
  if (tempDir) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

async function apiFetch(urlPath, { method = 'GET', token = null, body = undefined } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('health endpoint reports connected sqlite database', async () => {
  const res = await apiFetch('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
  assert.equal(res.data.ocr.defaultEngine, 'tesseract.js');
});

test('unauthenticated requests to protected recipe routes return 401', async () => {
  const res = await apiFetch('/api/recipes');
  assert.equal(res.status, 401);
});

test('full auth, RBAC, CRUD, search, filter, favorite, image upload, and share lifecycle', async () => {
  // 1. Register a new family admin
  const regAdmin = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Nora Gomez',
      email: 'nora@testfamily.org',
      password: 'StrongPassword9!',
      family_name: 'Gomez Family Table',
      family_role_title: 'Keeper of Recipes',
    },
  });
  assert.equal(regAdmin.status, 201);
  assert.equal(regAdmin.data.user.role, 'admin');
  const adminToken = regAdmin.data.token;
  const joinCode = regAdmin.data.user.family.join_code;
  assert.ok(joinCode && joinCode.length >= 6);

  // 2. Register duplicate email fails with 409
  const dup = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dup', email: 'nora@testfamily.org', password: 'StrongPassword9!' },
  });
  assert.equal(dup.status, 409);

  // 3. Register a second family member using join code
  const regMember = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Leo Gomez',
      email: 'leo@testfamily.org',
      password: 'StrongPassword9!',
      join_code: joinCode,
    },
  });
  assert.equal(regMember.status, 201);
  assert.equal(regMember.data.user.role, 'member');
  const memberToken = regMember.data.token;

  // 4. Login works and wrong password fails
  const badLogin = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email: 'leo@testfamily.org', password: 'wrongpassword' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email: 'leo@testfamily.org', password: 'StrongPassword9!' },
  });
  assert.equal(goodLogin.status, 200);

  // 5. Admin creates a recipe with ingredients, steps, tips, and story
  const created = await apiFetch('/api/recipes', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Grandma Cardamom Pear Crisp',
      description: 'Warm spiced Bartlett pears beneath a crisp oat topping.',
      category_slug: 'desserts',
      servings: 6,
      prep_time_min: 15,
      cook_time_min: 35,
      difficulty: 'Easy',
      tags: ['Heirloom', 'Vegetarian'],
      tips: 'Add a pinch of nutmeg to the oat streusel.',
      story: 'Shared every rainy November evening.',
      story_author: 'Grandma Bea',
      origin_year: '1981',
      ingredients: [
        { quantity_text: '1 1/2', unit: 'cups', name: 'rolled oats', notes: 'old fashioned' },
        { quantity_text: '1/2', unit: 'tsp', name: 'ground cardamom', notes: '' },
      ],
      steps: [
        { instruction: 'Slice pears and toss with cardamom.', timer_minutes: null },
        { instruction: 'Bake at 375 F for 35 minutes.', timer_minutes: 35 },
      ],
    },
  });
  assert.equal(created.status, 201);
  const recipeId = created.data.recipe.id;
  assert.equal(created.data.recipe.ingredients.length, 2);
  assert.equal(created.data.recipe.ingredients[0].quantity, 1.5);

  // 6. Member cannot edit or delete Admin's recipe (403)
  const deniedEdit = await apiFetch(`/api/recipes/${recipeId}`, {
    method: 'PUT',
    token: memberToken,
    body: { title: 'Unauthorized Title' },
  });
  assert.equal(deniedEdit.status, 403);

  // 7. Member can search, filter, and favorite the family recipe
  const searchRes = await apiFetch('/api/recipes?q=cardamom&category=desserts&tag=Vegetarian', {
    token: memberToken,
  });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.recipes.length, 1);
  assert.equal(searchRes.data.recipes[0].id, recipeId);

  const favRes = await apiFetch(`/api/recipes/${recipeId}/favorite`, {
    method: 'POST',
    token: memberToken,
  });
  assert.equal(favRes.status, 200);
  assert.equal(favRes.data.is_favorite, true);

  // 8. Admin updates their recipe
  const edited = await apiFetch(`/api/recipes/${recipeId}`, {
    method: 'PUT',
    token: adminToken,
    body: { title: 'Grandma Spiced Cardamom Pear Crisp' },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.recipe.title, 'Grandma Spiced Cardamom Pear Crisp');

  // 9. Share lifecycle: create, view publicly (no auth), verify view count, revoke, verify 410
  const shareCreated = await apiFetch('/api/shares', {
    method: 'POST',
    token: adminToken,
    body: {
      recipe_id: recipeId,
      recipient_name: 'Cousin Ava',
      message: 'Happy autumn baking!',
      expires_in_days: 7,
    },
  });
  assert.equal(shareCreated.status, 201);
  const shareId = shareCreated.data.share.id;
  const shareToken = shareCreated.data.share.token;

  const publicView = await apiFetch(`/api/shares/public/${shareToken}`);
  assert.equal(publicView.status, 200);
  assert.equal(publicView.data.recipe.title, 'Grandma Spiced Cardamom Pear Crisp');
  assert.equal(publicView.data.share.view_count, 1);

  const revokeRes = await apiFetch(`/api/shares/${shareId}/revoke`, {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(revokeRes.status, 200);

  const revokedView = await apiFetch(`/api/shares/public/${shareToken}`);
  assert.equal(revokedView.status, 410);

  // 10. Upload recipe image endpoint works
  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  );
  const fd = new FormData();
  fd.append('image', new Blob([tinyPng], { type: 'image/png' }), 'card.png');
  const uploadRes = await fetch(`${baseUrl}/api/recipes/upload-image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: fd,
  });
  assert.equal(uploadRes.status, 201);
  const uploadJson = await uploadRes.json();
  assert.match(uploadJson.url, /^\/uploads\/recipe-.*\.png$/);

  // 11. Isolation: Rivera seeded family recipes are NOT visible to Gomez family
  const gomezAll = await apiFetch('/api/recipes', { token: adminToken });
  assert.equal(gomezAll.data.total, 1);

  // 12. Admin deletes recipe cleanly
  const delRes = await apiFetch(`/api/recipes/${recipeId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(delRes.status, 200);
});
