import argon2 from 'argon2';
import { getDb } from '../db/database.js';
import { config } from '../config.js';

const argon2Options = {
  type: argon2.argon2id,
  memoryCost: config.argon2.memoryCost,
  timeCost: config.argon2.timeCost,
};

/**
 * Hash a plain password with Argon2id.
 */
export async function hashPassword(plainPassword) {
  return argon2.hash(plainPassword, argon2Options);
}

/**
 * Verify a plain password against an Argon2 hash.
 */
export async function verifyPassword(hash, plainPassword) {
  return argon2.verify(hash, plainPassword);
}

/**
 * Register a new user. Password is hashed with Argon2.
 */
export async function register(email, password) {
  const db = getDb();
  const passwordHash = await hashPassword(password);
  const normalizedEmail = email.toLowerCase().trim();
  const stmt = db.prepare(
    'INSERT INTO users (email, password_hash) VALUES (?, ?)'
  );
  const result = stmt.run(normalizedEmail, passwordHash);
  let userId = result.lastInsertRowid;
  if (userId == null || userId === undefined) {
    const row = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    userId = row?.id;
  }
  if (!userId) throw new Error('Failed to create user');
  db.prepare(
    'INSERT INTO wallets (user_id, balance_cents) VALUES (?, 0)'
  ).run(userId);
  return { id: userId, email: normalizedEmail };
}

/**
 * Find user by email.
 */
export function findByEmail(email) {
  const db = getDb();
  return db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?')
    .get(email.toLowerCase().trim());
}

/**
 * Authenticate user: verify password and return user (without password hash).
 */
export async function login(email, password) {
  const user = findByEmail(email);
  if (!user) return null;
  const valid = await verifyPassword(user.password_hash, password);
  if (!valid) return null;
  return { id: user.id, email: user.email };
}
