const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const visitorAddress = require('../middleware/visitorAddress');

test('each visitor behind Cloudflare has their own rate limit', async () => {
    const app = express();
    app.use(visitorAddress);
    app.use(rateLimit({ windowMs: 60000, max: 2, validate: false }));
    app.get('/', (req, res) => res.json({ ip: req.ip }));
    const server = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const get = (headers) => fetch(`http://127.0.0.1:${server.address().port}/`, { headers });
    try {
        const first = { 'cf-connecting-ip': '203.0.113.1' };
        assert.equal((await (await get(first)).json()).ip, '203.0.113.1');
        await get(first);
        assert.equal((await get({ ...first, 'x-forwarded-for': '198.51.100.1' })).status, 429);
        assert.equal((await get({ 'cf-connecting-ip': '203.0.113.2' })).status, 200);
        assert.notEqual((await (await get({ 'cf-connecting-ip': 'nonsense' })).json()).ip, 'nonsense');
    } finally {
        server.close();
    }
});
