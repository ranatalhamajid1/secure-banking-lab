/**
 * The same money rules against a real MongoDB replica set, where the
 * transaction and the conditional debit are MongoDB's own.
 * Runs only when TEST_MONGO_URI is set. It empties that database first.
 */
process.env.JWT_SECRET ||= 'test_only_secret';
process.env.ENCRYPTION_KEY ||= '0'.repeat(64);

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const service = require('../services/TransactionService');

const uri = process.env.TEST_MONGO_URI;
const skip = uri ? false : 'TEST_MONGO_URI is not set';
let ali; let sara;

const pay = (requestId, amount) => service.transferMoney(
    ali._id, sara.email, amount, '1234', requestId, '127.0.0.1', 'test'
);
const balance = async (user) => (await User.findById(user._id)).accountBalance;

before(async () => {
    if (skip) return;
    await mongoose.connect(uri);
    assert.match(mongoose.connection.name, /test/, 'the database name must contain "test"');
    await Promise.all([User.init(), Transaction.init()]);
}, { skip });
after(() => mongoose.disconnect());

beforeEach(async () => {
    if (skip) return;
    await Promise.all([User.deleteMany({}), Transaction.deleteMany({})]);
    const transferPinHash = await bcrypt.hash('1234', 4);
    [ali, sara] = await User.create(['ali', 'sara'].map((name) => ({
        name, email: `${name}@example.test`, password: 'unused', transferPinHash,
    })));
});

test('two transfers racing for the same balance cannot both win', { skip }, async () => {
    const results = await Promise.allSettled([pay('a', 800), pay('b', 800)]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(await balance(ali), 200);
    assert.equal(await balance(sara), 1800);
});

test('ten copies of one request pay once', { skip }, async () => {
    await Promise.allSettled(Array.from({ length: 10 }, () => pay('same', 50)));
    assert.equal(await balance(ali), 950);
    assert.equal(await balance(sara), 1050);
    assert.equal(await Transaction.countDocuments({ status: 'SUCCESS' }), 1);
});

test('if the receiver vanishes midway the debit is rolled back', { skip }, async () => {
    const update = User.findOneAndUpdate;
    User.findOneAndUpdate = function patched(f, u, o) {
        return u.$inc?.accountBalance > 0 ? Promise.resolve(null) : update.call(User, f, u, o);
    };
    try {
        await assert.rejects(pay('c', 100));
    } finally {
        User.findOneAndUpdate = update;
    }
    assert.equal(await balance(ali), 1000);
});
