// Logging in through the form, and a cart that follows the account to another browser.
import { test, expect } from '@playwright/test';
import { registerUser } from './helpers.js';

test('a user can log in with the form', async ({ page, request }) => {
  const account = await registerUser(request, 'login');
  await page.goto('/login');
  await page.getByPlaceholder('name@example.com').fill(account.email);
  await page.getByPlaceholder('Enter your password').fill(account.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => Boolean(localStorage.getItem('token')))).toBe(true);
});

test('the cart is saved to the account and shows up in a new browser', async ({ browser, request }) => {
  const account = await registerUser(request, 'cart');

  // First browser: log in and add an item
  const first = await browser.newContext();
  const page = await first.newPage();
  await page.goto('/login');
  await page.getByPlaceholder('name@example.com').fill(account.email);
  await page.getByPlaceholder('Enter your password').fill(account.password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  const card = page.locator('.product-card').first();
  const title = (await card.locator('.product-card__title').textContent()).trim();
  await card.getByRole('button', { name: 'View Product' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Add to Cart' }).first().click();

  // Wait until the debounced save reaches the server
  await expect
    .poll(async () => {
      const res = await request.get(`${process.env.E2E_API_URL || 'http://localhost:2000/api'}/users/cart`, {
        headers: { Authorization: `Bearer ${account.token}` },
      });
      return (await res.json()).items.length;
    })
    .toBe(1);
  await first.close();

  // Second browser, empty storage: the cart comes back after logging in
  const second = await browser.newContext();
  const page2 = await second.newPage();
  await page2.goto('/login');
  await page2.getByPlaceholder('name@example.com').fill(account.email);
  await page2.getByPlaceholder('Enter your password').fill(account.password);
  await page2.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page2).toHaveURL(/\/$/);
  await expect
    .poll(() => page2.evaluate(() => JSON.parse(localStorage.getItem('marketplace_cart_items') || '[]').map((i) => i.title)))
    .toContain(title);
  await second.close();
});
