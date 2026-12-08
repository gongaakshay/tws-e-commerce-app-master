const { test, expect } = require('@playwright/test');

test('15 - Complete checkout UI flow', async ({ page }) => {
  const registration = await page.request.post(
    '/api/auth/register', {
      data: {
        name: 'EasyShop QA',
        email: `easyshop-qa-${Date.now()}@example.com`,
        password: 'EasyShop-QA-Test@123'
      }
    }
  );

  expect(registration.ok()).toBeTruthy();

  await page.goto('/products/0000000026');

  await page.getByRole('button', {
    name: /^add to cart$/i
  }).first().click();

  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('cartItems') || '[]').length
  )).toBe(1);

  await page.goto('/checkout');
  await expect(page.locator('.order-summery')).toBeVisible();

  async function fillAddress(type) {
    const form = page.locator(`[data-form-type="${type}"]`);

    await form.locator('[name="title"]').fill('QA Test User');
    await form.locator('[name="phone"]').fill('0000000000');
    await form.locator('[name="country"]').fill('India');
    await form.locator('[name="city"]').fill('Test City');
    await form.locator('[name="state"]').fill('Test State');
    await form.locator('[name="zip"]').fill('500001');
    await form.locator('[name="streetAddress"]').fill('123 Test Street');

    await form.getByRole('button', {
      name: 'Save', exact: true
    }).click();
  }

  await fillAddress('billing');

  await page.getByRole('button', {
    name: 'shipping', exact: true
  }).click();

  await fillAddress('shipping');

  await page.getByText('Cash on Delivery', {
    exact: true
  }).click();

  const [response] = await Promise.all([
    page.waitForResponse(r =>
      new URL(r.url()).pathname === '/api/orders' &&
      r.request().method() === 'POST'
    ),
    page.getByRole('button', {
      name: 'Place Order', exact: true
    }).click()
  ]);

  expect(response.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/checkout\/success/);

  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('cartItems') || '[]').length
  )).toBe(0);

  console.log('Complete checkout UI: PASS');
});

test('16 - UI sorting and preset price filter', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');

  await page.getByRole('combobox')
    .filter({ hasText: 'Sort by' }).first().click();

  await page.getByRole('option', {
    name: 'Price (Low to High)', exact: true
  }).click();

  await expect(page).toHaveURL(/sort=price/);

  expect(
    new URL(page.url()).searchParams.get('order')
  ).toBe('asc');

  await page.getByRole('button', {
    name: 'Price', exact: true
  }).click();

  await page.getByText('$200 & Above', {
    exact: true
  }).click();

  await expect(page).toHaveURL(/minPrice=200/);

  await expect(
    page.locator('a[href^="/products/"]').first()
  ).toBeVisible();

  console.log('Sorting and price filter controls: PASS');
});

test('17 - Custom price range validation', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');

  const alerts = [];

  page.on('dialog', async dialog => {
    alerts.push(dialog.message());
    await dialog.dismiss();
  });

  await page.getByRole('button', {
    name: 'Price', exact: true
  }).click();

  await page.getByPlaceholder('$Min').fill('200');
  await page.getByPlaceholder('$Max').fill('1500');

  await page.getByText('Go', { exact: true }).click();

  await expect(page).toHaveURL(/minPrice=200/);

  expect(
    new URL(page.url()).searchParams.get('maxPrice')
  ).toBe('1500');

  expect(alerts).toEqual([]);

  console.log('Custom numeric price range: PASS');
});
