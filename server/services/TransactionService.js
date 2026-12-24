const mongoose = require('mongoose');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AuditLog = require('../models/AuditLog');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const logger = require('../utils/logger');

class TransactionService {
    static isValidAmount(amount) {
        return typeof amount === 'number'
            && Number.isFinite(amount)
            && amount > 0
            && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6; // whole cents only
    }
    
    static isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    static generateReceiptHash(data) {
        return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
    }

    static receiptHashFor(tx, sender, receiver) {
        return this.generateReceiptHash({
            reference: tx.reference,
            transactionId: tx._id,
            amount: tx.amount,
            senderEmail: sender.email,
            receiverEmail: receiver.email,
            createdAt: new Date(tx.createdAt).toISOString()
        });
    }

    static async transferMoney(userId, receiverEmail, amount, pin, requestId, ipAddress, userAgent) {
        const numericAmount = Number(amount);
        
        if (!this.isValidAmount(numericAmount)) {
            const error = new Error('Invalid transfer amount');
            error.statusCode = 400;
            throw error;
        }

        if (!this.isValidEmail(receiverEmail)) {
            const error = new Error('Invalid receiver email');
            error.statusCode = 400;
            throw error;
        }

        if (typeof pin !== 'string') {
            const error = new Error('Invalid Transfer PIN');
            error.statusCode = 400;
            throw error;
        }

        const receiverAddress = receiverEmail.toLowerCase().trim();

        // Idempotency check. Scoped to the sender: another user's request id must
        // never return their receipt or balance.
        const existingTx = await Transaction.findOne({ requestId, sender: userId }).populate('sender').populate('receiver');
        if (existingTx) {
            if (existingTx.amount !== numericAmount || existingTx.receiver.email !== receiverAddress) {
                const error = new Error('This request ID was already used for a different transfer');
                error.statusCode = 409;
                throw error;
            }
            if (existingTx.status === 'SUCCESS') {
                return {
                    receipt: {
                        reference: existingTx.reference,
                        transactionId: existingTx._id,
                        amount: existingTx.amount,
                        status: existingTx.status,
                        sender: { name: existingTx.sender.name, email: existingTx.sender.email },
                        receiver: { name: existingTx.receiver.name, email: existingTx.receiver.email },
                        senderBalanceAfter: existingTx.sender.accountBalance,
                        createdAt: existingTx.createdAt,
                        receiptHash: this.receiptHashFor(existingTx, existingTx.sender, existingTx.receiver),
                        receiptVersion: '1.0.0',
                        generatedBy: 'SecureBank Core Ledger'
                    }
                };
            }
            const error = new Error('A previous transfer attempt with this ID failed or is processing');
            error.statusCode = 400;
            throw error;
        }

        const [sender, receiver] = await Promise.all([
            User.findById(userId),
            User.findOne({ email: receiverAddress })
        ]);

        if (!sender || !receiver) {
            const error = new Error('Sender or receiver not found');
            error.statusCode = 404;
            throw error;
        }

        if (sender._id.equals(receiver._id)) {
            const error = new Error('Cannot transfer to yourself');
            error.statusCode = 400;
            throw error;
        }

        if (!sender.transferPinHash) {
            const error = new Error('Please set up a Transfer PIN');
            error.statusCode = 400;
            throw error;
        }

        const isPinValid = await bcrypt.compare(pin, sender.transferPinHash);
        if (!isPinValid) {
            const error = new Error('Invalid Transfer PIN');
            error.statusCode = 400;
            throw error;
        }

        if (sender.accountBalance < numericAmount) {
            const error = new Error('Insufficient balance');
            error.statusCode = 400;
            throw error;
        }

        const year = new Date().getFullYear();
        const randomStr = crypto.randomBytes(3).toString('hex').toUpperCase();
        const reference = `SB-${year}-${randomStr}`;
        const transactionId = new mongoose.Types.ObjectId();

        let transaction;
        try {
            [transaction] = await Transaction.create([{
                _id: transactionId,
                sender: sender._id,
                receiver: receiver._id,
                amount: numericAmount,
                reference,
                status: 'PROCESSING',
                moneyDebited: false,
                requestId
            }]);
        } catch (err) {
            if (err.code === 11000) {
                const error = new Error('Duplicate request detected');
                error.statusCode = 429;
                throw error;
            }
            throw err;
        }

        const session = await mongoose.startSession();
        let finalSenderBalance;
        try {
            await session.withTransaction(async () => {
                const updatedSender = await User.findOneAndUpdate(
                    { _id: sender._id, accountBalance: { $gte: numericAmount } },
                    { $inc: { accountBalance: -numericAmount } },
                    { session, new: true }
                );

                if (!updatedSender) {
                    throw new Error('Insufficient balance or concurrent conflict');
                }
                finalSenderBalance = updatedSender.accountBalance;

                const updatedReceiver = await User.findOneAndUpdate(
                    { _id: receiver._id },
                    { $inc: { accountBalance: numericAmount } },
                    { session, new: true }
                );
                
                if (!updatedReceiver) throw new Error('Receiver update failed');

                await Transaction.updateOne(
                    { _id: transactionId },
                    { $set: { moneyDebited: true, status: 'SUCCESS' } },
                    { session }
                );
            }, { maxCommitTimeMS: 10000 });
        } catch (err) {
            // Only if it never committed: a lost reply must not turn a finished transfer into a failed one
            await Transaction.updateOne(
                { _id: transactionId, status: 'PROCESSING' },
                { $set: { status: 'FAILED' } }
            ).catch((e) => logger.error('Could not mark transfer as failed', { reference, error: e.message }));

            const error = new Error(err.message || 'Transfer failed');
            error.statusCode = 400;
            throw error;
        } finally {
            await session.endSession();
        }

        // The money has moved. From here nothing may report the transfer as failed.
        transaction.moneyDebited = true;
        transaction.status = 'SUCCESS';

        await AuditLog.create({
            user: sender._id,
            action: 'TRANSFER_SUCCESS',
            ipAddress,
            device: userAgent,
            details: { transactionId, amount: numericAmount, receiver: receiver.email, reference }
        }).catch((e) => logger.error('Transfer completed but audit entry was not written', { reference, error: e.message }));

        return {
            receipt: {
                reference: transaction.reference,
                transactionId: transaction._id,
                amount: transaction.amount,
                status: transaction.status,
                sender: { name: sender.name, email: sender.email },
                receiver: { name: receiver.name, email: receiver.email },
                senderBalanceAfter: finalSenderBalance,
                createdAt: transaction.createdAt,
                receiptHash: this.receiptHashFor(transaction, sender, receiver),
                receiptVersion: '1.0.0',
                generatedBy: 'SecureBank Core Ledger'
            }
        };
    }

    static async getMyTransactions(userId) {
        const transactions = await Transaction.find({
            $or: [
                { sender: userId },
                { receiver: userId }
            ]
        })
            .populate('sender', 'name email')
            .populate('receiver', 'name email')
            .sort({ createdAt: -1 });

        // Give the browser the same fingerprint the receipt showed at transfer time
        return transactions.map((tx) => {
            const plain = typeof tx.toObject === 'function' ? tx.toObject() : { ...tx };
            if (plain.status === 'SUCCESS' && plain.sender && plain.receiver) {
                plain.receiptHash = this.receiptHashFor(plain, plain.sender, plain.receiver);
            }
            return plain;
        });
    }
}

module.exports = TransactionService;
