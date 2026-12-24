// @ts-check
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { signIn } = require('./helpers');

/** What a visitor sees, in both themes, and whether everyone can use it. */

const serious = async (page) => {
  // Let entrance motion finish so contrast is measured on the final colours
  await page.waitForTimeout(1200);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations
    .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
};

for (const colorScheme of /** @type {const} */ (['light', 'dark'])) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });
    for (const path of ['/', '/login', '/register']) {
      test(`${path} is accessible and does not scroll sideways`, async ({ page }) => {
        await page.goto(path);
        expect(await serious(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
    }
    test('signed-in pages are accessible', async ({ page }) => {
      await signIn(page, 'ayesha');
      for (const path of ['/dashboard', '/transactions', '/cards', '/security', '/profile']) {
        await page.goto(path);
        expect(await serious(page), path).toEqual([]);
      }
    });
  });
}

test('every attack on the landing page is refused by the server', async ({ page }) => {
  await page.goto('/');
  const attacks = page.locator('.attacks button');
  for (let i = 0; i < await attacks.count(); i++) {
    await attacks.nth(i).click();
    await expect(page.locator('.stamp')).toContainText(/Refused\s*status 4\d\d/);
    await expect(attacks.nth(i)).toContainText('Try it');
  }
});

test('changing the amount changes the receipt fingerprint', async ({ page }) => {
  await page.goto('/');
  const print = page.locator('.lab .receipt');
  await expect(print).toContainText(/[0-9a-f]{64}/);
  const before = await print.innerText();
  await page.getByLabel(/Amount on the receipt/).press('ArrowRight');
  await expect(print).toContainText('$251.00');
  expect(await print.innerText()).not.toBe(before);
});

test('the theme choice survives a reload', async ({ page }) => {
  await page.goto('/login');
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const first = await theme();
  await page.getByRole('button', { name: /Switch to the/ }).click();
  await expect.poll(theme).not.toBe(first);
  const second = await theme();
  await page.reload();
  expect(await theme()).toBe(second);
});

test('a wrong password and a broken server both explain themselves', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email address').fill('nobody@example.test');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('status').first()).toContainText('do not match');

  await page.route('**/api/auth/login', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Internal Server Error"}' }));
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('status').first()).toBeVisible();
});
