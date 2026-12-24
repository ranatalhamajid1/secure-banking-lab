/**
 * Token type tests.
 *
 * The login flow issues three kinds of JWT, all signed with the same secret:
 * access, refresh and the temporary token used between password and 2FA code.
 * Only an access token may open a protected route.
 *
 * Runs the real routes, middleware and AuthService over HTTP. Only the database
 * models are replaced, so no MongoDB is needed: `npm test` in /server.
 */
process.env.JWT_SECRET = 'test_only_secret';
process.env.NODE_ENV = 'test';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { authenticator } = require('otplib');

const User = require('../models/User');
const Device = require('../models/Device');
const AuditLog = require('../models/AuditLog');

const USER_ID = '507f1f77bcf86cd799439011';
const EMAIL = 'student@example.test';
const PASSWORD = 'CorrectHorse1!';
const SECRET = authenticator.generateSecret();

let user;
let server;
let base;

// Stand-ins for the database
User.findOne = async ({ email }) => (email === user.email ? user : null);
User.findById = (id) => (String(id) === user._id ? user : null);
User.findByIdAndUpdate = async (id, changes) => Object.assign(user, changes);
Device.findOne = async () => null;
Device.create = async () => ({});
AuditLog.create = async () => ({});

before(async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', require('../routes/authRoutes'));
    app.use('/api/security', require('../routes/securityRoutes'));
    app.use('/api/transactions', require('../routes/transactionRoutes'));
    app.use(require('../middleware/errorMiddleware').errorHandler);

    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => server.close());

beforeEach(async () => {
    user = {
        _id: USER_ID,
        name: 'Student',
        email: EMAIL,
        role: 'user',
        password: await bcrypt.hash(PASSWORD, 4),
        accountBalance: 1000,
        twoFactorEnabled: true,
        twoFactorSecret: SECRET,
        refreshToken: null,
        save: async () => {},
        select: () => user,
    };
});

const call = (method, path, { body, cookie } = {}) =>
    fetch(base + path, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });

const cookiesFrom = (res) =>
    Object.fromEntries(
        res.headers.getSetCookie().map((c) => {
            const [pair] = c.split(';');
            const i = pair.indexOf('=');
            return [pair.slice(0, i), pair.slice(i + 1)];
        })
    );

const findKey = (value, key) => {
    if (!value || typeof value !== 'object') return undefined;
    if (key in value) return value[key];
    return Object.values(value).map((v) => findKey(v, key)).find((v) => v !== undefined);
};

const passwordStep = async () => {
    const res = await call('POST', '/auth/login', { body: { email: EMAIL, password: PASSWORD } });
    assert.equal(res.status, 200);
    return { res, tempToken: findKey(await res.json(), 'tempToken') };
};

const fullLogin = async () => {
    const { tempToken } = await passwordStep();
    const res = await call('POST', '/auth/2fa/verify', {
        body: { tempToken, code: authenticator.generate(SECRET) },
    });
    assert.equal(res.status, 200);
    return cookiesFrom(res);
};

test('password step alone sets no login cookies', async () => {
    const { res, tempToken } = await passwordStep();
    assert.ok(tempToken);
    assert.deepEqual(cookiesFrom(res), {});
});

test('temporary 2FA token cannot open protected routes', async () => {
    const { tempToken } = await passwordStep();
    const cookie = `token=${tempToken}`;

    assert.equal((await call('GET', '/auth/me', { cookie })).status, 401);
    assert.equal((await call('POST', '/auth/2fa/setup', { cookie })).status, 401);
    assert.equal(
        (await call('POST', '/security/set-pin', { cookie, body: { pin: '1234' } })).status,
        401
    );
    assert.equal(
        (await call('POST', '/transactions/transfer', { cookie, body: {} })).status,
        401
    );
    assert.equal(user.transferPinHash, undefined);
});

test('temporary 2FA token cannot be exchanged for a session', async () => {
    const { tempToken } = await passwordStep();
    const res = await call('POST', '/auth/refresh', { cookie: `refreshToken=${tempToken}` });
    assert.equal(res.status, 401);
});

test('refresh token cannot be used as an access token', async () => {
    const { refreshToken } = await fullLogin();
    const res = await call('GET', '/auth/me', { cookie: `token=${refreshToken}` });
    assert.equal(res.status, 401);
});

test('access token cannot be used for the 2FA step', async () => {
    const { token } = await fullLogin();
    const res = await call('POST', '/auth/2fa/verify', {
        body: { tempToken: token, code: authenticator.generate(SECRET) },
    });
    assert.equal(res.status, 401);
});

test('a signed token with no type is rejected', async () => {
    const token = jwt.sign({ id: USER_ID, role: 'admin' }, process.env.JWT_SECRET);
    assert.equal((await call('GET', '/auth/me', { cookie: `token=${token}` })).status, 401);
});

test('wrong 2FA code is rejected', async () => {
    const { tempToken } = await passwordStep();
    const good = authenticator.generate(SECRET);
    const bad = good[0] === '0' ? `1${good.slice(1)}` : `0${good.slice(1)}`;
    const res = await call('POST', '/auth/2fa/verify', { body: { tempToken, code: bad } });
    assert.equal(res.status, 401);
});

test('password plus correct 2FA code logs in', async () => {
    const { token } = await fullLogin();
    const res = await call('GET', '/auth/me', { cookie: `token=${token}` });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).user.email, EMAIL);
});

test('login without 2FA enabled still works', async () => {
    user.twoFactorEnabled = false;
    const { res } = await passwordStep();
    const { token } = cookiesFrom(res);
    assert.equal((await call('GET', '/auth/me', { cookie: `token=${token}` })).status, 200);
});

test('refresh still gives a working session', async () => {
    const { refreshToken } = await fullLogin();
    const res = await call('POST', '/auth/refresh', { cookie: `refreshToken=${refreshToken}` });
    assert.equal(res.status, 200);
    const { token } = cookiesFrom(res);
    assert.equal((await call('GET', '/auth/me', { cookie: `token=${token}` })).status, 200);
});

test('session issued before this change can still refresh', async () => {
    const oldToken = jwt.sign({ id: USER_ID }, process.env.JWT_SECRET, { expiresIn: '7d' });
    user.refreshToken = oldToken;
    const res = await call('POST', '/auth/refresh', { cookie: `refreshToken=${oldToken}` });
    assert.equal(res.status, 200);
    const { token } = cookiesFrom(res);
    assert.equal((await call('GET', '/auth/me', { cookie: `token=${token}` })).status, 200);
});
