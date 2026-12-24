/**
 * Transfers, PIN changes and what the admin API lets out.
 * Real routes and services over HTTP; the database is tests/helpers/memoryDb.js.
 */
process.env.JWT_SECRET = 'test_only_secret';
process.env.ENCRYPTION_KEY = '0'.repeat(64);
process.env.NODE_ENV = 'test';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const express = require('express');
const cookieParser = require('cookie-parser');

const db = require('./helpers/memoryDb');
db.install();

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AuditLog = require('../models/AuditLog');

const PASSWORD = 'CorrectHorse1!';
let server; let base; let ali; let sara; let mallory; let admin;

before(async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    // The controllers are mounted without the rate limiters, which have their own test
    const { protect } = require('../middleware/authMiddleware');
    const tx = require('../controllers/transactionController');
    const security = require('../controllers/securityController');
    app.post('/api/transactions/transfer', protect, tx.transferMoney);
    app.get('/api/transactions/history', protect, tx.getMyTransactions);
    app.post('/api/security/set-pin', protect, security.setTransferPin);
    app.use('/api/admin', require('../routes/adminRoutes'));
    app.use('/api/cards', require('../routes/cardRoutes'));
    app.use(require('../middleware/errorMiddleware').errorHandler);
    await new Promise((ok) => { server = app.listen(0, '127.0.0.1', ok); });
    base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

beforeEach(async () => {
    db.reset();
    db.install();
    const password = await bcrypt.hash(PASSWORD, 4);
    const transferPinHash = await bcrypt.hash('1234', 4);
    const person = (name, extra) => User.create({
        name, email: `${name.toLowerCase()}@example.test`, password, transferPinHash, ...extra,
    });
    ali = await person('Ali');
    sara = await person('Sara');
    mallory = await person('Mallory', { accountBalance: 5 });
    admin = await person('Admin', { role: 'admin', refreshToken: 'live-session', twoFactorSecretPending: 'PENDING' });
});

const as = (user) => ({
    Cookie: `token=${jwt.sign({ id: user._id, role: user.role, type: 'access' }, process.env.JWT_SECRET)}`,
});
const call = async (user, method, path, body) => {
    const res = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...as(user) },
        body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
};
const pay = (user, extra = {}) => call(user, 'POST', '/transactions/transfer', {
    receiverEmail: sara.email, amount: 100, pin: '1234', requestId: 'req-1', ...extra,
});

test('a transfer moves the money once and returns a receipt', async () => {
    const { status, body } = await pay(ali);
    assert.equal(status, 200);
    assert.equal(ali.accountBalance, 900);
    assert.equal(sara.accountBalance, 1100);
    assert.equal(body.data.receipt.status, 'SUCCESS');
    assert.match(body.data.receipt.receiptHash, /^[0-9a-f]{64}$/);
});

test('sending the same request twice pays once and returns the same receipt', async () => {
    const first = await pay(ali);
    const second = await pay(ali);
    assert.equal(second.status, 200);
    assert.equal(second.body.data.receipt.receiptHash, first.body.data.receipt.receiptHash);
    assert.equal(ali.accountBalance, 900);
});

test('reusing a request id for another amount is refused', async () => {
    await pay(ali);
    assert.equal((await pay(ali, { amount: 250 })).status, 409);
    assert.equal(ali.accountBalance, 900);
});

test("another user's request id does not reveal their receipt", async () => {
    await pay(ali);
    const { status, body } = await pay(mallory, { amount: 1 });
    assert.equal(status, 429);
    assert.ok(!JSON.stringify(body).includes('ali@example.test'));
});

test('a failed audit entry does not turn a finished transfer into a failed one', async () => {
    AuditLog.create = async () => { throw new Error('audit store down'); };
    const { status, body } = await pay(ali);
    assert.equal(status, 200);
    assert.equal(body.data.receipt.status, 'SUCCESS');
    assert.equal(db.rows.get(Transaction)[0].status, 'SUCCESS');
});

test('if the credit fails the debit is undone and the record says failed', async () => {
    const update = User.findOneAndUpdate;
    User.findOneAndUpdate = async (f, u) => (u.$inc.accountBalance > 0 ? null : update(f, u));
    const { status } = await pay(ali);
    assert.equal(status, 400);
    assert.equal(ali.accountBalance, 1000);
    assert.equal(db.rows.get(Transaction)[0].status, 'FAILED');
});

test('amounts must be positive whole cents within the balance', async () => {
    for (const amount of [0, -5, 0.001, 10.999, 'abc', 1000.01]) {
        assert.equal((await pay(ali, { amount, requestId: `r${amount}` })).status, 400, String(amount));
    }
    assert.equal((await pay(ali, { amount: 19.99, requestId: 'ok' })).status, 200);
});

test('history carries the same fingerprint as the receipt', async () => {
    const { body } = await pay(ali);
    const history = await call(sara, 'GET', '/transactions/history');
    assert.equal(history.body.data.transactions[0].receiptHash, body.data.receipt.receiptHash);
});

test('changing an existing PIN needs the account password', async () => {
    const set = (extra) => call(ali, 'POST', '/security/set-pin', { pin: '9999', ...extra });
    assert.equal((await set()).status, 403);
    assert.equal((await set({ currentPassword: 'wrong' })).status, 403);
    assert.ok(await bcrypt.compare('1234', ali.transferPinHash));
    assert.equal((await set({ currentPassword: PASSWORD })).status, 200);
    assert.ok(await bcrypt.compare('9999', ali.transferPinHash));
});

test('a first PIN needs no password but must be four digits', async () => {
    ali.transferPinHash = null;
    assert.equal((await call(ali, 'POST', '/security/set-pin', { pin: '12a4' })).status, 400);
    assert.equal((await call(ali, 'POST', '/security/set-pin', { pin: '4321' })).status, 200);
});

test('the admin user list holds no hashes, secrets or session tokens', async () => {
    const { status, body } = await call(admin, 'GET', '/admin/users');
    assert.equal(status, 200);
    assert.deepEqual(
        [...new Set(body.users.flatMap(Object.keys))].sort(),
        ['_id', 'accountBalance', 'createdAt', 'email', 'name', 'role', 'twoFactorEnabled']
    );
    assert.equal((await call(ali, 'GET', '/admin/users')).status, 403);
});

test('card switches accept only known settings', async () => {
    const card = (await call(ali, 'POST', '/cards/create')).body.data.card;
    const { status, body } = await call(ali, 'PATCH', `/cards/${card._id}/permissions`, {
        permissions: { atmWithdrawals: true, status: 'cancelled' },
    });
    assert.equal(status, 200);
    assert.equal(body.data.permissions.atmWithdrawals, true);
    assert.equal(body.data.permissions.onlinePayments, true);
    assert.equal((await call(mallory, 'PATCH', `/cards/${card._id}/freeze`)).status, 404);
});
