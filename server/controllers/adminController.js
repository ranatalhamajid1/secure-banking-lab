const User = require('../models/User');
const Transaction = require('../models/Transaction');
const VirtualCard = require('../models/VirtualCard');
const AuditLog = require('../models/AuditLog');

// Helper for pagination
const getPagination = (req) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const skip = (page - 1) * limit;
    return { page, limit, skip };
};

// GET ALL USERS
exports.getUsers = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const total = await User.countDocuments();
        
        // Name the fields that may leave the server. A list of exclusions missed
        // refreshToken, transferPinHash and twoFactorSecretPending.
        const users = await User.find()
            .select('name email role accountBalance twoFactorEnabled createdAt')
            .skip(skip)
            .limit(limit);

        res.status(200).json({
            users,
            pagination: { total, page, limit, pages: Math.ceil(total / limit) }
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

// GET ALL TRANSACTIONS
exports.getTransactions = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const total = await Transaction.countDocuments();

        const transactions = await Transaction.find()
            .populate('sender', 'name email')
            .populate('receiver', 'name email')
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        res.status(200).json({
            transactions,
            pagination: { total, page, limit, pages: Math.ceil(total / limit) }
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

// GET ALL CARDS
exports.getCards = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const total = await VirtualCard.countDocuments();

        const cards = await VirtualCard.find()
            .select('-cvv -cardNumber')
            .populate('user', 'name email')
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        res.status(200).json({ 
            cards,
            pagination: { total, page, limit, pages: Math.ceil(total / limit) }
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};

// GET AUDIT LOGS
exports.getAuditLogs = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req);
        const total = await AuditLog.countDocuments();

        const logs = await AuditLog.find()
            .populate('user', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        res.status(200).json({ 
            logs,
            pagination: { total, page, limit, pages: Math.ceil(total / limit) }
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
};