const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => {
    console.log('BROWSER ERROR:', error.message);
  });
});

test('08 - Independent wishlist items and persistence', async ({ page }) => {

  async function wishlistIds() {
    return page.evaluate(() =>
      JSON.parse(localStorage.getItem('wishlists') || '[]')
        .map(item => item._id)
    );
  }

  const ids = ['0000000026', '0000000027'];

  for (const id of ids) {
    await page.goto('/products/' + id);

    const heart = page.locator(
      'div.cursor-pointer.border-primary.min-h-10.min-w-10'
    ).first();

    await expect(heart).toBeVisible();
    await heart.click();

    await expect.poll(wishlistIds).toContain(id);
  }

  expect((await wishlistIds()).sort()).toEqual([...ids].sort());
  console.log('Multiple wishlist items: PASS');

  await page.reload();

  expect((await wishlistIds()).sort()).toEqual([...ids].sort());
  console.log('Wishlist persistence: PASS');

  await page.locator(
    'div.cursor-pointer.border-primary.min-h-10.min-w-10'
  ).first().click();

  await expect.poll(wishlistIds).toEqual([ids[0]]);
  console.log('Independent wishlist removal: PASS');
});

test('09 - Registration, logout API and UI login', async ({ page }) => {

  const email = `easyshop-qa-${Date.now()}@example.com`;
  const password = 'EasyShop-QA-Test@123';

  await page.goto('/register');

  const registerForm = page.locator('form').filter({
    has: page.locator('input[type="password"]')
  }).first();

  await registerForm.locator(
    'input[name="name"], input[placeholder*="name" i]'
  ).first().fill('EasyShop QA');

  await registerForm.locator(
    'input[type="email"], input[name="email"]'
  ).first().fill(email);

  const passwords = registerForm.locator('input[type="password"]');

  for (const input of await passwords.all()) {
    await input.fill(password);
  }

  const [registration] = await Promise.all([
    page.waitForResponse(r =>
      new URL(r.url()).pathname === '/api/auth/register' &&
      r.request().method() === 'POST'
    ),
    registerForm.locator('button[type="submit"]').first().click()
  ]);

  expect(registration.ok()).toBeTruthy();

  await expect.poll(async () =>
    (await page.context().cookies()).some(c => c.name === 'token')
  ).toBe(true);

  console.log('UI registration: PASS');

  // Logout through the API.
  const logout = await page.request.post('/api/auth/logout');
  expect(logout.ok()).toBeTruthy();

  await expect.poll(async () =>
    (await page.context().cookies()).some(c => c.name === 'token')
  ).toBe(false);

  console.log('Logout API: PASS');

  await page.goto('/login');

  const loginForm = page.locator('form').filter({
    has: page.locator('input[type="password"]')
  }).first();

  await loginForm.locator(
    'input[type="email"], input[name="email"]'
  ).first().fill(email);

  await loginForm.locator('input[type="password"]')
    .first().fill(password);

  const [login] = await Promise.all([
    page.waitForResponse(r =>
      new URL(r.url()).pathname === '/api/auth/login' &&
      r.request().method() === 'POST'
    ),
    loginForm.locator('button[type="submit"]').first().click()
  ]);

  expect(login.ok()).toBeTruthy();

  const data = await login.json();
  expect(data.user.email).toBe(email);

  await expect.poll(async () =>
    (await page.context().cookies()).some(c => c.name === 'token')
  ).toBe(true);

  console.log('UI login: PASS');
});
