// Two real browsers: a buyer messages a seller and the seller sees it without refreshing.
import { test, expect } from '@playwright/test';
import { registerUser, createListing, loginAs } from './helpers.js';

test('buyer and seller chat in real time', async ({ browser, request }) => {
  const seller = await registerUser(request, 'seller', 'Sam Seller');
  const buyer = await registerUser(request, 'buyer', 'Bea Buyer');
  const listing = await createListing(request, seller.token, { title: `Chat test lamp ${Date.now()}` });

  const sellerCtx = await browser.newContext();
  const sellerPage = await sellerCtx.newPage();
  await loginAs(sellerPage, seller);
  await sellerPage.goto('/messages');
  await expect(sellerPage.getByText('No conversations yet')).toBeVisible();

  const buyerCtx = await browser.newContext();
  const buyerPage = await buyerCtx.newPage();
  await loginAs(buyerPage, buyer);
  await buyerPage.goto(`/product/${listing.id}`);
  await buyerPage.getByRole('button', { name: /Chat with Sam Seller/ }).click();
  await expect(buyerPage).toHaveURL(/\/messages\?c=/);

  const text = `Is the lamp still available? ${Date.now()}`;
  await buyerPage.getByRole('textbox', { name: 'Message' }).fill(text);
  await buyerPage.getByRole('button', { name: 'Send' }).click();
  await expect(buyerPage.getByText(text)).toBeVisible();

  // Seller's open page updates live: conversation appears, then the message in the thread
  const convo = sellerPage.getByRole('button', { name: /Bea Buyer/ });
  await expect(convo).toBeVisible();
  await convo.click();
  await expect(sellerPage.getByText(text)).toBeVisible();

  const reply = `Yes, come by on Saturday ${Date.now()}`;
  await sellerPage.getByRole('textbox', { name: 'Message' }).fill(reply);
  await sellerPage.keyboard.press('Enter');
  await expect(buyerPage.getByText(reply)).toBeVisible();

  await sellerCtx.close();
  await buyerCtx.close();
});
