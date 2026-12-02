// Shared helpers: create users and listings straight through the API, and log a page in.
import { expect } from '@playwright/test';

export const API = process.env.E2E_API_URL || 'http://localhost:2000/api';

let counter = 0;
export const uniqueEmail = (label) => `${label}.${Date.now()}.${counter++}@example.com`;

export async function registerUser(request, label, name = `E2E ${label}`) {
  const email = uniqueEmail(label);
  const res = await request.post(`${API}/users/register`, {
    data: { name, email, password: 'e2e-password-1', phone: '+919876543210' },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const body = await res.json();
  return { email, password: 'e2e-password-1', token: body.token, user: body.user };
}

export async function createListing(request, token, fields = {}) {
  const res = await request.post(`${API}/products`, {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      title: fields.title || `E2E listing ${Date.now()}`,
      description: 'Created by the end-to-end tests.',
      price: String(fields.price ?? 2500),
      category: fields.category || 'Electronics',
      location: 'Pune',
      condition: 'Good',
      stock: '1',
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).product;
}

// Same as logging in through the form, without repeating it in every test
export async function loginAs(page, account) {
  await page.goto('/');
  await page.evaluate(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }, account);
}
