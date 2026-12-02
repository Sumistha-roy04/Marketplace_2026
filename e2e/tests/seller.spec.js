// Seller dashboard: listings with views, mark as sold, and it disappears from public browsing.
import { test, expect } from '@playwright/test';
import { registerUser, createListing, loginAs, API } from './helpers.js';

test('a seller sees views and can mark a listing as sold', async ({ page, request }) => {
  const seller = await registerUser(request, 'dash');
  const title = `Dashboard test chair ${Date.now()}`;
  const listing = await createListing(request, seller.token, { title, category: 'Furniture' });

  // Someone else opens the listing twice
  await request.get(`${API}/products/${listing.id}`);
  await request.get(`${API}/products/${listing.id}`);

  await loginAs(page, seller);
  await page.goto('/my-ads');
  const row = page.getByRole('listitem').filter({ hasText: title });
  await expect(row).toBeVisible();
  await expect(row.getByText('2 views')).toBeVisible();

  await row.getByRole('button', { name: 'Mark sold' }).click();
  await expect(row.getByText('sold', { exact: true })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Relist' })).toBeVisible();

  const search = await request.get(`${API}/products?search=${encodeURIComponent(title)}`);
  expect((await search.json()).total).toBe(0);
});
