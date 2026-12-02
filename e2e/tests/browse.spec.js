// Browsing works on desktop and phone: seeded listings, infinite scroll, search, product page.
import { test, expect } from '@playwright/test';

test('home page loads listings and fetches more on scroll', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('.product-card');
  await expect(cards.first()).toBeVisible();
  await expect(page.getByText(/\d+ listings/)).toBeVisible();
  await expect(cards).toHaveCount(12);

  // Scrolling to the bottom loads the next page from the server
  await page.locator('.product-card').last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 4000);
  await expect.poll(() => cards.count()).toBeGreaterThan(12);
});

test('category page filters by condition on the server', async ({ page }) => {
  await page.goto('/category/All%20Ads');
  await expect(page.getByText(/\d+ ads found/)).toBeVisible();
  const before = Number((await page.getByText(/\d+ ads found/).textContent()).match(/\d+/)[0]);

  await page.getByRole('button', { name: 'Like New' }).click();
  await expect.poll(async () => Number((await page.getByText(/\d+ ads found/).textContent()).match(/\d+/)[0])).toBeLessThan(before);
});

test('search finds a seeded listing and opens it', async ({ page }) => {
  await page.goto('/search?q=Royal%20Enfield');
  await expect(page.getByText(/Search results for "Royal Enfield"/)).toBeVisible();
  const card = page.locator('.product-card').filter({ hasText: 'Royal Enfield' }).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'View Product' }).click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.getByRole('heading', { name: /Royal Enfield/ }).first()).toBeVisible();
});
