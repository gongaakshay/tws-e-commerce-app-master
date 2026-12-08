const { test, expect } = require('@playwright/test');

test('10 - Cart sidebar product navigation', async ({ page }) => {
  await page.goto('/products/0000000026');

  await page.getByRole('button', {
    name: /^add to cart$/i
  }).first().click();

  await page.getByText('Items 1', { exact: true }).click();

  const sidebar = page.locator('.card-sidebar');
  await expect(sidebar).toBeVisible();

  const product = sidebar.locator(
    'a[href="/products/0000000026"]'
  );

  await expect(product).toBeVisible();

  await page.goto('/shops/gadgets/laptops');
  await page.getByText('Items 1', { exact: true }).click();

  await product.click();

  await expect(page).toHaveURL(/\/products\/0000000026$/);
  await expect(sidebar).toBeHidden();
  await expect(page.locator('body')).toContainText('Macbook Pro M1');
});

test('11 - Guest checkout redirects to login', async ({ page }) => {
  await page.goto('/products/0000000026');

  await page.getByRole('button', {
    name: /^add to cart$/i
  }).first().click();

  await page.getByText('Items 1', { exact: true }).click();

  await page.getByRole('button', {
    name: /login to checkout/i
  }).click();

  await expect(page).toHaveURL(/\/login\?/);

  expect(
    new URL(page.url()).searchParams.get('redirect')
  ).toBe('/checkout');
});

test('12 - Color filtering API', async ({ request }) => {
  const response = await request.get(
    '/api/products?shop_category=clothing&limit=100'
  );

  expect(response.ok()).toBeTruthy();

  const { products } = await response.json();
  const sample = products.find(p => p.colors?.length);

  expect(sample).toBeTruthy();

  const color = sample.colors[0].toLowerCase();

  const filtered = await request.get('/api/products', {
    params: { shop_category: 'clothing', color }
  });

  expect(filtered.ok()).toBeTruthy();

  const data = await filtered.json();

  expect(data.products.length).toBeGreaterThan(0);

  expect(data.products.every(p =>
    p.colors.some(c => c.toLowerCase() === color)
  )).toBe(true);

  console.log('Color filtering: PASS');
});

test('13 - Mobile product navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/shops/gadgets/laptops');

  await expect(
    page.locator('a[href^="/products/"]').first()
  ).toBeVisible();

  await page.locator('a[href^="/products/"]').first().click();

  await expect(page).toHaveURL(/\/products\//);

  await expect(page.getByRole('button', {
    name: /^add to cart$/i
  }).first()).toBeVisible();

  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > window.innerWidth
  );

  expect(overflow).toBe(false);
});

test('14 - Order creation and total consistency', async ({ request }) => {
  const email = `easyshop-qa-${Date.now()}@example.com`;

  const registration = await request.post('/api/auth/register', {
    data: {
      name: 'EasyShop QA',
      email,
      password: 'EasyShop-QA-Test@123'
    }
  });

  expect(registration.ok()).toBeTruthy();

  const { token } = await registration.json();
  const headers = { Authorization: `Bearer ${token}` };

  const response = await request.get(
    '/api/singleProduct/0000000026'
  );

  expect(response.ok()).toBeTruthy();
  const product = await response.json();

  const address = {
    title: 'QA Test User',
    fullName: 'QA Test User',
    streetAddress: '123 Test Street',
    address: '123 Test Street',
    city: 'Hyderabad',
    zip: '500001',
    postalCode: '500001',
    country: 'India'
  };

  const order = await request.post('/api/orders', {
    headers,
    data: {
      shippingAddress: address,
      billingAddress: address,
      paymentMethod: 'cash on delivery',
      items: [{
        productId: product._id,
        quantity: 2,
        price: 1
      }],
      total: 1
    }
  });

  expect(order.ok()).toBeTruthy();

  const data = await order.json();

  console.log('Order creation: PASS');
  console.log('Expected total:', product.price * 2 + 20);
  console.log('Saved total:', data.order.total);

  // Confirm server uses catalog prices.
  expect(data.order.items[0].price).toBe(product.price);

  const history = await request.get('/api/orders', { headers });
  expect(history.ok()).toBeTruthy();

  const orders = await history.json();

  expect(orders.orders.some(
    o => o._id === data.order._id
  )).toBe(true);

  console.log('Order history: PASS');

  // UI includes $10 shipping and $10 tax.
  expect(data.order.total).toBeCloseTo(product.price * 2 + 20, 2);
});
