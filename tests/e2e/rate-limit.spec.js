// @ts-check
const { test, expect } = require('@playwright/test');

test('login attempts from one address run out', async ({ request }) => {
  let status = 0;
  for (let i = 0; i < 55 && status !== 429; i++) {
    const res = await request.post('http://127.0.0.1:5000/api/auth/login', {
      data: { email: `guess${i}@example.test`, password: 'wrong-password' },
    });
    status = res.status();
  }
  expect(status).toBe(429);
});
