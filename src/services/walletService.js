import { getDb } from '../db/database.js';

/**
 * Get wallet for user (by user id).
 */
export function getWalletByUserId(userId) {
  const db = getDb();
  return db.prepare(
    'SELECT id, user_id, balance_cents, currency, created_at, updated_at FROM wallets WHERE user_id = ?'
  ).get(userId);
}

/**
 * Get balance in cents.
 */
export function getBalance(userId) {
  const wallet = getWalletByUserId(userId);
  return wallet ? wallet.balance_cents : null;
}

/**
 * Record a transaction and update balance.
 */
function recordTransaction(walletId, type, amountCents, balanceAfterCents, reference = null) {
  const db = getDb();
  db.prepare(
    'INSERT INTO transactions (wallet_id, type, amount_cents, balance_after_cents, reference) VALUES (?, ?, ?, ?, ?)'
  ).run(walletId, type, amountCents, balanceAfterCents, reference);
}

/**
 * Deposit into user's wallet. amountCents must be positive.
 */
export function deposit(userId, amountCents, reference = null) {
  if (amountCents <= 0) throw new Error('Amount must be positive');
  const db = getDb();
  const wallet = getWalletByUserId(userId);
  if (!wallet) throw new Error('Wallet not found');
  const newBalance = wallet.balance_cents + amountCents;
  db.prepare('UPDATE wallets SET balance_cents = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(newBalance, wallet.id);
  recordTransaction(wallet.id, 'deposit', amountCents, newBalance, reference);
  return { balance_cents: newBalance };
}

/**
 * Withdraw from user's wallet.
 */
export function withdraw(userId, amountCents, reference = null) {
  if (amountCents <= 0) throw new Error('Amount must be positive');
  const wallet = getWalletByUserId(userId);
  if (!wallet) throw new Error('Wallet not found');
  if (wallet.balance_cents < amountCents) throw new Error('Insufficient balance');
  const db = getDb();
  const newBalance = wallet.balance_cents - amountCents;
  db.prepare('UPDATE wallets SET balance_cents = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(newBalance, wallet.id);
  recordTransaction(wallet.id, 'withdrawal', -amountCents, newBalance, reference);
  return { balance_cents: newBalance };
}

/**
 * Transfer from one user to another (by recipient email).
 */
export function transfer(senderUserId, recipientEmail, amountCents, reference = null) {
  if (amountCents <= 0) throw new Error('Amount must be positive');
  const db = getDb();
  const senderWallet = getWalletByUserId(senderUserId);
  if (!senderWallet) throw new Error('Wallet not found');
  if (senderWallet.balance_cents < amountCents) throw new Error('Insufficient balance');
  const recipient = db.prepare('SELECT id FROM users WHERE email = ?')
    .get(recipientEmail.toLowerCase().trim());
  if (!recipient) throw new Error('Recipient not found');
  const recipientWallet = getWalletByUserId(recipient.id);
  if (!recipientWallet) throw new Error('Recipient wallet not found');
  if (senderUserId === recipient.id) throw new Error('Cannot transfer to yourself');

  const senderNewBalance = senderWallet.balance_cents - amountCents;
  const recipientNewBalance = recipientWallet.balance_cents + amountCents;
  const ref = reference || `transfer to ${recipientEmail}`;

  db.transaction(() => {
    db.prepare('UPDATE wallets SET balance_cents = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(senderNewBalance, senderWallet.id);
    db.prepare('UPDATE wallets SET balance_cents = ?, updated_at = datetime(\'now\') WHERE id = ?')
      .run(recipientNewBalance, recipientWallet.id);
    recordTransaction(senderWallet.id, 'transfer_out', -amountCents, senderNewBalance, ref);
    recordTransaction(recipientWallet.id, 'transfer_in', amountCents, recipientNewBalance, ref);
  })();

  return { balance_cents: senderNewBalance };
}

/**
 * Get transaction history for user's wallet.
 */
export function getTransactionHistory(userId, limit = 50) {
  const wallet = getWalletByUserId(userId);
  if (!wallet) return [];
  const db = getDb();
  return db.prepare(
    'SELECT id, type, amount_cents, balance_after_cents, reference, created_at FROM transactions WHERE wallet_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(wallet.id, limit);
}
