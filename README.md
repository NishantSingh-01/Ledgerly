# Ledgerly

A double-entry financial ledger backend built with Node.js, TypeScript, Express 5, PostgreSQL, and Redis.

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL 16 (`pg`)
- **Cache / Queue Infrastructure:** Redis 7 (`ioredis`)
- **Validation:** Zod
- **Authentication:** JWT (`jsonwebtoken`) + password hashing (`bcryptjs`)

## Features & Roadmap

### Implemented
- **Authentication & User Management** (`/api/v1/auth`)
  - User registration with `bcryptjs` password hashing
  - User login issuing JWT access tokens
  - JWT authentication middleware (`Bearer <token>`)
  - Get current authenticated user (`/me`)
- **Account Management** (`/api/v1/account`)
  - Create user accounts
  - List user accounts
  - Fetch account details by ID
  - Query account balance
- **Double-Entry Ledger & Transfers** (`/api/v1/transfer`)
  - Create transfers
  - List transfers
  - Fetch transfer by ID
  - Reverse posted transfers
- **Database Integrity Guards** (`migrations/003_ledger_integrity.sql`)
  - Append-only `ledger_entries` (triggers block `UPDATE` and `DELETE`)
  - Deferred constraint triggers asserting every `POSTED` transfer has balanced debits and credits (`COUNT(*) >= 2` and `SUM(DEBIT) = SUM(CREDIT)`)
  - Internal system accounts (`SYSTEM`, `FEES`, `SUSPENSE`) seeded per currency
  - Integer-based monetary amounts stored as `BIGINT`

### Planned
- Idempotency key handling
- Extended transaction state machine
- Transactional outbox
- Background job processing (BullMQ)
- Risk engine
- Reconciliation

## Project Structure

```text
migrations/
  001_schema.sql              # Users, accounts, transfers, ledger_entries, enums, indexes
  002_internal_accounts.sql   # Unique internal account index and SYSTEM/FEES/SUSPENSE seed
  003_ledger_integrity.sql    # Immutability and balanced-transfer constraint triggers
src/
  app.ts                      # Express app setup and route mounting
  index.ts                    # Server entrypoint
  config/                     # Env loader, PostgreSQL pool, Redis client, logger
  infrastructure/
    migrate.ts                # Advisory-locked SQL migration runner
  middleware/
    auth.middleware.ts        # Bearer JWT verification
    error.middleware.ts       # Centralized ApiError handler
  module/
    auth/                     # Registration, login, and /me
    account/                  # Account CRUD and balance lookup
    transfers/                # Transfer creation, listing, lookup, and reversal
  types/
    express.d.ts              # Express Request augmentation (userId)
  utils/
    app-error.ts              # ApiError class
docker-compose.yml            # Local PostgreSQL and Redis services
```

## API Endpoints

### Auth (`/api/v1/auth`)
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | No | Register a new user |
| `POST` | `/api/v1/auth/login` | No | Authenticate and receive a JWT access token |
| `GET` | `/api/v1/auth/me` | Yes | Get current authenticated user |

### Accounts (`/api/v1/account`)
All routes require `Authorization: Bearer <token>`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/account` | Create an account |
| `GET` | `/api/v1/account` | List authenticated user's accounts |
| `GET` | `/api/v1/account/:id` | Get a specific account |
| `GET` | `/api/v1/account/:id/balance` | Get account balance |

### Transfers (`/api/v1/transfer`)
All routes require `Authorization: Bearer <token>`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/v1/transfer` | Create a transfer |
| `GET` | `/api/v1/transfer` | List transfers |
| `POST` | `/api/v1/transfer/:id` | Get transfer details by ID |
| `POST` | `/api/v1/transfer/:id/reverse` | Reverse a transfer |

## Environment Variables

Create a `.env` file in the project root with the following variable names (do not commit `.env` to version control):

| Variable | Description |
| --- | --- |
| `PORT` | HTTP server port |
| `NODE_ENV` | Runtime environment (`development`, `production`, etc.) |
| `CORS_ORIGIN` | Allowed CORS origin |
| `DATABASE_URL` | PostgreSQL connection string used by the application |
| `MIGRATION_DATABASE_URL` | PostgreSQL connection string used by the migration runner |
| `REDIS_URL` | Redis connection string |
| `JWT_ACCESS_SECRET` | Secret key used to sign and verify JWT access tokens |
| `JWT_ACCESS_EXPIRES_IN` | JWT access token expiration duration (e.g., `15m`) |

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start PostgreSQL and Redis**
   ```bash
   docker compose up -d
   ```

3. **Run database migrations**
   ```bash
   npm run migrate
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `tsx watch src/index.ts` | Start dev server with file watching |
| `npm run build` | `tsc` | Compile TypeScript to `dist/` |
| `npm start` | `node dist/index.js` | Run compiled production build |
| `npm run migrate` | `tsx src/infrastructure/migrate.ts` | Apply pending SQL migrations |

## License

ISC
