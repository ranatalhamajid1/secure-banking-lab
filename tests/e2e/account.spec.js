// @ts-check
const { test, expect } = require('@playwright/test');
const { signIn } = require('./helpers');

/** Whole journeys through the real API. */

test('open an account, set a PIN and send money', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Name').fill('Hina Raza');
  await page.getByLabel('Email address').fill(`hina${Date.now()}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('OnlyForThisTest1');
  await page.getByRole('button', { name: 'Open account' }).click();

  await page.getByLabel(/PIN/).first().fill('2468');
  await page.getByRole('button', { name: /PIN/ }).click();
  await page.waitForURL('**/dashboard');
  await expect(page.locator('.balance-note')).toContainText('$1,000.00');

  await page.getByLabel('Their email address').fill('bilal@example.test');
  await page.getByLabel('Amount').fill('19.99');
  await page.getByRole('button', { name: 'Review transfer' }).click();
  await page.getByLabel('Transfer PIN').fill('2468');
  await page.getByRole('button', { name: 'Send money' }).click();

  await expect(page.getByRole('heading', { name: 'Money sent' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Receipt' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print receipt' })).toBeVisible();
  await expect(page.locator('.balance-note')).toContainText('$980.01');
});

test('a wrong PIN moves nothing and says so', async ({ page }) => {
  await signIn(page, 'ayesha');
  const before = await page.locator('.balance-note .value').innerText();
  await page.getByLabel('Their email address').fill('bilal@example.test');
  await page.getByLabel('Amount').fill('5');
  await page.getByRole('button', { name: 'Review transfer' }).click();
  await page.getByLabel('Transfer PIN').fill('0000');
  await page.getByRole('button', { name: 'Send money' }).click();
  await expect(page.getByRole('alert')).toContainText('PIN');
  expect(await page.locator('.balance-note .value').innerText()).toBe(before);
});

test('a receipt in the history shows its fingerprint', async ({ page }) => {
  await signIn(page, 'ayesha');
  await page.goto('/transactions');
  await page.locator('.ledger-row').first().click();
  await expect(page.locator('.receipt')).toContainText(/[0-9a-f]{64}/);
});

test('an admin can read the records and turn the page control', async ({ page }) => {
  await signIn(page, 'admin');
  await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible();
  await page.getByRole('button', { name: 'Accounts', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Bilal Ahmed' })).toBeVisible();
  await expect(page.getByText(/Page 1 of \d+/)).toBeVisible();
});

test('a customer who opens /admin is sent away', async ({ page }) => {
  await signIn(page, 'bilal');
  await page.goto('/admin');
  await expect(page).not.toHaveURL(/admin/);
});

for (const path of ['/dashboard', '/transactions', '/cards', '/security', '/profile', '/admin']) {
  test(`${path} asks a visitor to log in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  });
}
