/**
 * Runs the real API with an in-memory database, so the site can be opened
 * without installing MongoDB. Everything is lost when it stops.
 *
 *   npm run dev:memory     (then `npm run dev` in /client)
 */
if (process.env.RENDER || process.env.MONGO_URI) {
    console.error('dev:memory is for local use only. Unset MONGO_URI to run it.');
    process.exit(1);
}
process.env.JWT_SECRET ||= 'local_only_secret';
process.env.ENCRYPTION_KEY ||= '0'.repeat(64);
// The browser tests load pages far faster than a person does
process.env.API_RATE_LIMIT ||= '2000';

const bcrypt = require('bcrypt');
const memoryDb = require('../tests/helpers/memoryDb');
memoryDb.install();

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AuditLog = require('../models/AuditLog');
const app = require('../app');

const PASSWORD = 'LocalOnly123';

async function seed() {
    const password = await bcrypt.hash(PASSWORD, 10);
    const transferPinHash = await bcrypt.hash('1234', 10);
    const [ayesha, bilal, admin] = await User.create([
        { name: 'Ayesha Khan', email: 'ayesha@example.test', password, transferPinHash, accountBalance: 1842.5 },
        { name: 'Bilal Ahmed', email: 'bilal@example.test', password, transferPinHash, accountBalance: 640 },
        { name: 'Sana Admin', email: 'admin@example.test', password, role: 'admin' },
    ]);
    const day = 86400000;
    const history = [
        [bilal, ayesha, 420, 96], [ayesha, bilal, 65.5, 71], [bilal, ayesha, 310, 44],
        [ayesha, bilal, 120, 33], [ayesha, bilal, 18.75, 12], [bilal, ayesha, 95, 4], [ayesha, bilal, 40, 1],
    ];
    for (const [i, [from, to, amount, daysAgo]] of history.entries()) {
        await Transaction.create({
            sender: from._id, receiver: to._id, amount, status: 'SUCCESS', moneyDebited: true,
            reference: `SB-2026-${(0xa31f40 + i * 7919).toString(16).toUpperCase()}`,
            createdAt: new Date(Date.now() - daysAgo * day),
        });
    }
    await AuditLog.create({ user: bilal._id, action: 'LOGIN_FAILED', ipAddress: '203.0.113.24', device: 'curl/8.4' });
    await AuditLog.create({ user: admin._id, action: 'LOGIN_SUCCESS', ipAddress: '127.0.0.1', device: 'Chrome' });
}

seed().then(() => {
    const port = process.env.PORT || 5000;
    app.listen(port, '127.0.0.1', () => {
        console.log(`In-memory API on http://localhost:${port}`);
        console.log(`Sign in as ayesha@example.test, bilal@example.test or admin@example.test, password ${PASSWORD}, PIN 1234`);
    });
});
