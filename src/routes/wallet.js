import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as walletService from '../services/walletService.js';

export const walletRouter = Router();

walletRouter.use(authenticate);

walletRouter.get('/balance', (req, res) => {
  try {
    const balance = walletService.getBalance(req.user.id);
    if (balance === null) {
      return res.status(404).json({ error: 'Wallet not found' });
    }
    const wallet = walletService.getWalletByUserId(req.user.id);
    return res.json({
      balance_cents: balance,
      currency: wallet.currency,
      balance_formatted: (balance / 100).toFixed(2),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

walletRouter.post('/deposit', (req, res) => {
  try {
    const amountCents = Math.round(Number(req.body.amount_cents) || 0);
    const reference = req.body.reference || null;
    const result = walletService.deposit(req.user.id, amountCents, reference);
    return res.json(result);
  } catch (err) {
    if (err.message === 'Amount must be positive' || err.message === 'Wallet not found') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message });
  }
});

walletRouter.post('/withdraw', (req, res) => {
  try {
    const amountCents = Math.round(Number(req.body.amount_cents) || 0);
    const reference = req.body.reference || null;
    const result = walletService.withdraw(req.user.id, amountCents, reference);
    return res.json(result);
  } catch (err) {
    if (err.message === 'Amount must be positive' || err.message === 'Wallet not found') {
      return res.status(400).json({ error: err.message });
    }
    if (err.message === 'Insufficient balance') {
      return res.status(422).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message });
  }
});

walletRouter.post('/transfer', (req, res) => {
  try {
    const { to_email, amount_cents, reference } = req.body;
    const amountCents = Math.round(Number(amount_cents) || 0);
    if (!to_email) {
      return res.status(400).json({ error: 'to_email is required' });
    }
    const result = walletService.transfer(req.user.id, to_email, amountCents, reference);
    return res.json(result);
  } catch (err) {
    if (err.message === 'Amount must be positive' || err.message === 'Wallet not found') {
      return res.status(400).json({ error: err.message });
    }
    if (err.message === 'Insufficient balance') {
      return res.status(422).json({ error: err.message });
    }
    if (err.message === 'Recipient not found' || err.message === 'Cannot transfer to yourself') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message });
  }
});

walletRouter.get('/transactions', (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const transactions = walletService.getTransactionHistory(req.user.id, limit);
    return res.json({ transactions });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});
