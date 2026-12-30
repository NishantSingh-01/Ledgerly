# Ledgerly

A double-entry financial ledger backend built with Node.js, TypeScript, Express 5, PostgreSQL, and Redis.

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL 16 (`pg`)
- **Cache / Queue Infrastructure:** Redis 7 (`ioredis`)
- **Validation:** Zod
- **Authentication:** JWT (`jsonwebtoken`) + password hashing (`bcryptjs`)

## System Flow

```mermaid
flowchart TD
    A["Client Request (Bearer JWT)"] --> B["Auth Middleware"]
    B --> C["Zod Request Validation"]
    C --> D["Idempotency Key Check"]
    D -->|Existing Key| E["Return Cached Response"]
    D -->|New Key| F["Risk Engine Assessment"]
    F -->|"ALLOW / REVIEW"| G["PostgreSQL Transaction"]
    F -->|"HOLD"| N["Create Account Hold\n(Pending Review)"]
    G --> H["Lock Accounts & Check Balance"]
    H --> I["Create Transfer & Double-Entry Ledger Rows"]
    I --> J["DB Integrity Triggers\n(Immutability + Balanced Debits/Credits + State Machine)"]
    J --> K["Write Immutable Audit Log"]
    K --> L["Commit & Store Idempotency Response"]
    L --> M["Return JSON Response"]
```

## Risk Review Flow

```mermaid
flowchart LR
    A["Risk Engine\nDecision: HOLD"] --> B["Account Hold Created\nTransfer: PENDING"]
    B --> C["Admin Fetches Queue\nGET /pending"]
    C --> D{"Admin Decision"}
    D -->|Approve| E["POST /:transferId/approve\nPost Transfer & Release Hold"]
    D -->|Reject| F["POST /:transferId/reject\nFail Transfer & Release Hold"]
    E --> G["Audit Log Recorded"]
    F --> G
```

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
  - Create transfers with idempotency key support
  - List transfers
  - Fetch transfer details by ID
  - Reverse posted transfers
- **Risk Assessment & Admin Review** (`src/module/risk`)
  - Rule-based risk engine & assessment persistence (`risk_assessments`)
  - Admin review routes guarded by `authMiddleware` and `adminMiddleware` (`GET /pending`, `POST /:transferId/approve`, `POST /:transferId/reject`)
- **Account Holds** (`src/module/account-hold`)
  - Hold placement repository backed by `account_holds` for flagged/pending transfers
- **Audit Logging** (`/api/v1/audit`)
  - Immutable append-only audit logs (`audit_logs`)
  - Query audit logs
- **Database Integrity & State Machine Guards** (`migrations/`)
  - Append-only `ledger_entries` and `audit_logs` (triggers block `UPDATE` and `DELETE`)
  - Deferred constraint triggers enforcing balanced debits and credits on every `POSTED` / `REVERSED` transfer
  - Ledger insert guard, transfer state machine, and reversal guard triggers
  - Idempotency keys table (`idempotency_keys`)
  - Internal system accounts (`SYSTEM`, `FEES`, `SUSPENSE`) seeded per currency
  - Integer-based monetary amounts stored as `BIGINT`

### Planned
- Transactional outbox
- Background job processing (BullMQ)
- Automated reconciliation

## Project Structure

```text
migrations/
  001_schema.sql                   # Users, accounts, transfers, ledger_entries, enums, indexes
  002_internal_accounts.sql        # Unique internal account index & SYSTEM/FEES/SUSPENSE seed
  003_ledger_integrity.sql         # Ledger immutability & balanced-transfer constraint triggers
  004_idempotency_keys.sql         # Idempotency keys table
  005_ledger_insert_guard.sql      # Guard against invalid ledger entry inserts
  006_transfer_state_mach.sql      # Transfer status transition state machine trigger
  007_transfer_reversal_guard.sql  # Guard rules for transfer reversals
  008_reversed_transfer_balance.sql # Balance assertion for reversed transfers
  009_audit_logs.sql               # Audit logs table
  010_audit_log_immutability.sql   # Append-only trigger for audit logs
  011_risk_assessments.sql         # Risk assessments table
  012_account_holds.sql            # Account holds table
src/
  app.ts                           # Express app setup and route mounting
  index.ts                         # Server entrypoint
  config/                          # Env loader, PostgreSQL pool, Redis client, logger
  infrastructure/
    migrate.ts                     # Advisory-locked SQL migration runner
  middleware/
    admin.middleware.ts            # Admin role authorization guard
    auth.middleware.ts             # Bearer JWT verification
    error.middleware.ts            # Centralized ApiError handler
  module/
    auth/                          # Registration, login, and /me
    account/                       # Account CRUD and balance lookup
    account-hold/                  # Account hold persistence
    transfers/                     # Transfers, idempotency, and reversal
    audit/                         # Audit logging and listing
    risk/                          # Risk engine, rules, assessments, and admin review routes
  types/
    express.d.ts                   # Express Request augmentation (userId)
  utils/
    app-error.ts                   # ApiError class
docker-compose.yml                 # Local PostgreSQL and Redis services
.dockerignore                      # Docker build context exclusions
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

### Audit (`/api/v1/audit`)
All routes require `Authorization: Bearer <token>`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/audit` | List audit logs |

### Risk Review (`src/module/risk/risk.routes.ts`)
All routes require `Authorization: Bearer <token>` and admin role (`adminMiddleware`). Note: mount in `src/app.ts` to expose (e.g., `/api/v1/risk`).

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/pending` | List pending transfers awaiting risk review |
| `POST` | `/:transferId/approve` | Approve a held transfer |
| `POST` | `/:transferId/reject` | Reject a held transfer |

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
