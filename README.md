# E-Wallet System (Node.js + Argon2)

A simple e-wallet REST API built with Node.js. User authentication uses **Argon2id** for password hashing.

## Features

- **Auth**: Register and login with email/password; passwords hashed with Argon2id
- **Wallet**: Balance, deposit, withdraw, transfer between users, transaction history
- **Storage**: SQLite (file-based, no extra server)

## Setup

```bash
npm install
```

To start with a clean database, delete `data/ewallet.sqlite` (if it exists) before running.

Optional: create a `.env` file:

```env
PORT=3000
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
DB_PATH=./data/ewallet.db
```

## Run

```bash
npm start
# or with auto-reload
npm run dev
```

Server runs at `http://localhost:3000`.

## API

### Auth (no token)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | `{ "email", "password" }` | Register (password min 8 chars) |
| POST | `/api/auth/login` | `{ "email", "password" }` | Login, returns JWT |

### Wallet (require `Authorization: Bearer <token>`)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| GET | `/api/wallet/balance` | - | Get balance (cents + formatted) |
| POST | `/api/wallet/deposit` | `{ "amount_cents", "reference?" }` | Deposit |
| POST | `/api/wallet/withdraw` | `{ "amount_cents", "reference?" }` | Withdraw |
| POST | `/api/wallet/transfer` | `{ "to_email", "amount_cents", "reference?" }` | Transfer to another user |
| GET | `/api/wallet/transactions` | `?limit=50` | Transaction history |

Amounts are in **cents** (e.g. `1000` = 10.00 USD).

## Example

```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'

# Login (use token from response)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'

# Get balance
curl http://localhost:3000/api/wallet/balance \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Deposit 25.00
curl -X POST http://localhost:3000/api/wallet/deposit \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount_cents":2500,"reference":"initial"}'
```

## Argon2

Passwords are hashed with **Argon2id** (default in `src/config.js`: 64 MiB memory, 3 time cost). Configure in `src/config.js` or via env if you add support.

## License

MIT
