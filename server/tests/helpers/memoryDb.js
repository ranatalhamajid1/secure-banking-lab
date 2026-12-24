/**
 * Stands in for MongoDB so the real routes, middleware and services can run
 * without a database: used by the unit tests and by `npm run dev:memory`.
 *
 * It covers the queries this app makes, nothing more. A transaction is
 * emulated by restoring a snapshot when the callback throws, so it proves the
 * order of the service's steps, not MongoDB's own isolation.
 */
const mongoose = require('mongoose');
const User = require('../../models/User');
const Transaction = require('../../models/Transaction');
const VirtualCard = require('../../models/VirtualCard');
const AuditLog = require('../../models/AuditLog');
const Device = require('../../models/Device');

const MODELS = [User, Transaction, VirtualCard, AuditLog, Device];
const REFS = { user: User, sender: User, receiver: User };
const rows = new Map(MODELS.map((m) => [m, []]));

const same = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);
const isId = (v) => v instanceof mongoose.Types.ObjectId;

const matches = (row, filter = {}) => Object.entries(filter).every(([key, want]) => {
    if (key === '$or') return want.some((f) => matches(row, f));
    const have = row.get(key);
    if (want && typeof want === 'object' && !isId(want) && '$gte' in want) return have >= want.$gte;
    return isId(have) || isId(want) ? same(have, want) : have === want;
});

class Query {
    constructor(model, filter, single) {
        Object.assign(this, { model, filter, single, fields: null, refs: [], from: 0, max: Infinity, order: null });
    }
    select(f) { this.fields = f; return this; }
    populate(path, fields) { this.refs.push([path, fields]); return this; }
    sort(s) {
        this.order = typeof s === 'string'
            ? [s.replace('-', ''), s.startsWith('-') ? -1 : 1]
            : Object.entries(s)[0];
        return this;
    }
    skip(n) { this.from = n; return this; }
    limit(n) { this.max = n; return this; }

    shape(row) {
        if (!this.fields && !this.refs.length) return row;
        const out = row.toObject();
        for (const [path, fields] of this.refs) {
            const doc = rows.get(REFS[path]).find((r) => same(r, out[path]));
            const full = doc?.toObject();
            out[path] = full && fields
                ? Object.fromEntries(['_id', ...fields.split(' ')].map((k) => [k, full[k]]))
                : full;
        }
        if (this.fields) {
            const list = this.fields.split(' ');
            if (list[0].startsWith('-')) list.forEach((k) => delete out[k.slice(1)]);
            else return Object.fromEntries(['_id', ...list].map((k) => [k, out[k]]));
        }
        return out;
    }

    run() {
        let found = rows.get(this.model).filter((r) => matches(r, this.filter));
        if (this.order) {
            const [key, dir] = this.order;
            found = [...found].sort((a, b) => (a.get(key) > b.get(key) ? 1 : -1) * dir);
        }
        found = found.slice(this.from, this.from + this.max).map((r) => this.shape(r));
        return this.single ? found[0] ?? null : found;
    }
    then(ok, fail) { return Promise.resolve().then(() => this.run()).then(ok, fail); }
}

function applyUpdate(row, update) {
    for (const [k, v] of Object.entries(update.$inc || {})) row.set(k, row.get(k) + v);
    const set = update.$set || Object.fromEntries(Object.entries(update).filter(([k]) => !k.startsWith('$')));
    row.set(set);
    return row;
}

function insert(model, data) {
    const row = data instanceof model ? data : new model(data);
    if (!row.get('createdAt')) row.set('createdAt', new Date());
    if (model === Transaction && row.requestId
        && rows.get(model).some((r) => r.requestId === row.requestId)) {
        throw Object.assign(new Error('duplicate key'), { code: 11000 });
    }
    rows.get(model).push(row);
    return row;
}

function install() {
    for (const model of MODELS) {
        model.find = (f) => new Query(model, f, false);
        model.findOne = (f) => new Query(model, f, true);
        model.findById = (id) => new Query(model, { _id: new mongoose.Types.ObjectId(String(id)) }, true);
        model.countDocuments = async () => rows.get(model).length;
        model.aggregate = async () => [{
            total: rows.get(model).filter((r) => r.status === 'SUCCESS').reduce((n, r) => n + r.amount, 0),
        }];
        model.create = async (data) => (Array.isArray(data) ? data.map((d) => insert(model, d)) : insert(model, data));
        model.findOneAndUpdate = async (f, u) => {
            const row = rows.get(model).find((r) => matches(r, f));
            return row ? applyUpdate(row, u) : null;
        };
        model.findByIdAndUpdate = (id, u) => model.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(String(id)) }, u);
        model.updateOne = async (f, u) => ({ matchedCount: (await model.findOneAndUpdate(f, u)) ? 1 : 0 });
        model.deleteOne = async (f) => rows.set(model, rows.get(model).filter((r) => !matches(r, f)));
        model.prototype.save = async function save() {
            await this.validate();
            if (!rows.get(model).includes(this)) insert(model, this);
            return this;
        };
        model.prototype.deleteOne = async function remove() {
            rows.set(model, rows.get(model).filter((r) => r !== this));
        };
    }

    mongoose.startSession = async () => ({
        withTransaction: async (work) => {
            const before = MODELS.map((m) => [m, rows.get(m).map((r) => [r, r.toObject()])]);
            try {
                await work();
            } catch (err) {
                for (const [m, saved] of before) {
                    rows.set(m, saved.map(([r, data]) => { r.set(data); return r; }));
                }
                throw err;
            }
        },
        endSession: async () => {},
    });
}

const reset = () => MODELS.forEach((m) => rows.set(m, []));

module.exports = { install, reset, rows };
