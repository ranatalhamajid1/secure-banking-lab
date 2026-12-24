const PASSWORD = 'LocalOnly123';

/** Signs in one of the accounts that server/scripts/dev-memory.js creates. */
async function signIn(page, name) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(`${name}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(name === 'admin' ? '**/admin' : '**/dashboard');
}

module.exports = { signIn, PASSWORD };
