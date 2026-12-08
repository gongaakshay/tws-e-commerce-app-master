const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => {
    console.log('BROWSER ERROR:', error.message);
  });
});

async function getCart(page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem('cartItems') || '[]')
  );
}

test('01 - Homepage loads', async ({ page }) => {
  const response = await page.goto('/');
  expect(response.status()).toBe(200);
  await expect(page.locator('body')).toBeVisible();
  await expect(page).not.toHaveURL(/Select%20Shop/);
});

test('02 - Product API returns unique IDs', async ({ request }) => {
  const response = await request.get('/api/products?limit=20');
  expect(response.ok()).toBeTruthy();

  const { products } = await response.json();

  expect(products.length).toBeGreaterThan(1);

  const ids = products.map(p => p._id);

  for (const id of ids) {
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  }

  expect(new Set(ids).size).toBe(ids.length);
});

test('03 - Category navigation and product listing', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');

  await expect(
    page.locator('a[href^="/products/"]').first()
  ).toBeVisible({ timeout: 15000 });

  await expect(page).not.toHaveURL(/Select%20Shop/);
});

test('04 - Product details open correctly', async ({ page, request }) => {
  await page.goto('/shops/gadgets/laptops');

  const link = page.locator('a[href^="/products/"]').first();
  await expect(link).toBeVisible();

  const href = await link.getAttribute('href');
  const id = href.split('/').pop();

  expect(id).not.toBe('undefined');

  const response = await request.get('/api/singleProduct/' + id);
  expect(response.ok()).toBeTruthy();

  const product = await response.json();

  await link.click();
  await expect(page).toHaveURL(/\/products\//);
  await expect(page.locator('body')).toContainText(product.title);
});

test('05 - Add two different products to cart', async ({ page }) => {
  await page.goto('/shops/gadgets/laptops');

  const links = page.locator('a[href^="/products/"]');
  await expect(links.first()).toBeVisible();

  const paths = [...new Set(
    await links.evaluateAll(elements =>
      elements.map(el => el.getAttribute('href'))
    )
  )];

  expect(paths.length).toBeGreaterThanOrEqual(2);

  for (const path of paths.slice(0, 2)) {
    await page.goto(path);

    const button = page.getByRole('button', {
      name: /^add to cart$/i
    }).first();

    await button.click();

    const id = path.split('/').pop();

    await expect.poll(async () => {
      const cart = await getCart(page);
      return cart.some(item => item._id === id);
    }).toBe(true);
  }

  const cart = await getCart(page);

  expect(cart.length).toBe(2);
  expect(cart[0]._id).not.toBe(cart[1]._id);

  console.log('CART:', cart.map(item => ({
    id: item._id,
    title: item.title,
    quantity: item.amount
  })));

  await page.reload();

  await expect.poll(async () =>
    (await getCart(page)).length
  ).toBe(2);
});

test('06 - Independent quantities, persistence and removal', async ({ page }) => {
  const category = '/shops/gadgets/laptops';

  await page.goto(category);

  const links = page.locator('a[href^="/products/"]');
  await expect(links.first()).toBeVisible();

  const paths = [...new Set(
    await links.evaluateAll(elements =>
      elements.map(el => el.getAttribute('href'))
    )
  )];

  expect(paths.length).toBeGreaterThanOrEqual(2);

  const [first, second] = paths;
  const id1 = first.split('/').pop();
  const id2 = second.split('/').pop();

  for (const path of [first, second]) {
    await page.goto(path);
    await page.getByRole('button', {
      name: /^add to cart$/i
    }).first().click();

    await expect.poll(async () =>
      (await getCart(page)).some(
        item => item._id === path.split('/').pop()
      )
    ).toBe(true);
  }

  async function quantity(id) {
    const cart = await getCart(page);
    return cart.find(item => item._id === id)?.amount || 0;
  }

  await expect.poll(() => quantity(id1)).toBe(1);
  await expect.poll(() => quantity(id2)).toBe(1);

  await page.goto(category);

  const card = page.locator(`a[href="${first}"]`).first()
    .locator('xpath=ancestor::*[.//button[normalize-space(.)="+"] and .//button[normalize-space(.)="-"]][1]');

  const plus = card.getByRole('button', {
    name: '+', exact: true
  });

  const minus = card.getByRole('button', {
    name: '-', exact: true
  });

  // Increase only the first product.
  await plus.click();
  await plus.click();

  await expect.poll(() => quantity(id1)).toBe(3);
  expect(await quantity(id2)).toBe(1);

  // Decrease and verify persistence.
  await minus.click();
  await expect.poll(() => quantity(id1)).toBe(2);

  await page.reload();

  await expect.poll(() => quantity(id1)).toBe(2);
  expect(await quantity(id2)).toBe(1);

  await expect(card.getByText('2', {
    exact: true
  }).first()).toBeVisible();

  // Remove first product completely.
  await minus.click();
  await expect.poll(() => quantity(id1)).toBe(1);

  await minus.click();
  await expect.poll(() => quantity(id1)).toBe(0);

  expect(await quantity(id2)).toBe(1);
  expect((await getCart(page)).length).toBe(1);
});

test('07 - Search, sorting, filtering and pagination', async ({ request }) => {

  async function fetchProducts(params) {
    const response = await request.get('/api/products', { params });
    expect(response.ok()).toBeTruthy();
    return response.json();
  }

  // Search
  const search = await fetchProducts({ search: 'Macbook' });
  expect(search.products.length).toBeGreaterThan(0);
  console.log('Search: PASS');

  // Sorting
  const sorted = await fetchProducts({
    sort: 'price:asc',
    limit: 20
  });

  expect(sorted.products.length).toBeGreaterThan(1);

  const prices = sorted.products.map(p => p.price);
  expect(prices).toEqual([...prices].sort((a,b) => a-b));
  console.log('Price sorting: PASS');

  // Price filtering
  const filtered = await fetchProducts({
    minPrice: 50,
    maxPrice: 200
  });

  expect(filtered.products.length).toBeGreaterThan(0);
  expect(filtered.products.every(
    p => p.price >= 50 && p.price <= 200
  )).toBe(true);

  console.log('Price filtering: PASS');

  // Category filtering
  const category = await fetchProducts({
    shop_category: 'gadgets',
    categories: 'cameras'
  });

  expect(category.products.length).toBeGreaterThan(0);
  expect(category.products.every(
    p => p.shop_category === 'gadgets' &&
         p.categories.includes('cameras')
  )).toBe(true);

  console.log('Category filtering: PASS');

  // Pagination
  const first = await fetchProducts({
    page: 1, limit: 10, sort: 'title:asc'
  });

  const second = await fetchProducts({
    page: 2, limit: 10, sort: 'title:asc'
  });

  expect(first.products.length).toBe(10);
  expect(second.products.length).toBe(10);

  const firstIds = first.products.map(p => p._id);

  expect(second.products.every(
    p => !firstIds.includes(p._id)
  )).toBe(true);

  console.log('Pagination: PASS');
});
