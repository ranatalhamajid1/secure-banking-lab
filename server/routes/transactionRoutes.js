const express = require('express');

const router = express.Router();


const { protect } = require('../middleware/authMiddleware');
const { transferLimiter } = require('../middleware/rateLimiter');

const {
    transferMoney,
    getMyTransactions
} = require('../controllers/transactionController');

// transfer

router.post('/transfer', protect, transferLimiter, transferMoney);

router.get(
    '/history',
    protect,
    getMyTransactions
);

module.exports = router;