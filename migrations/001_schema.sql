
CREATE TABLE IF NOT EXISTS users (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(255) NOT NULL,
  password   VARCHAR(255),
  role       VARCHAR(20) NOT NULL DEFAULT 'user'
             CHECK (role IN ('user', 'reviewer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


DO $$ BEGIN
    CREATE TYPE account_type AS ENUM (
        'USER',
        'MERCHANT',
        'SYSTEM',
        'FEES',
        'SUSPENSE'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;



CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID REFERENCES users(id),

    account_type account_type NOT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_account_owner CHECK (
        (account_type IN ('USER', 'MERCHANT') AND user_id IS NOT NULL)
        OR
        (account_type IN ('SYSTEM', 'FEES', 'SUSPENSE') AND user_id IS NULL)
    )
);


-- =====================================
-- 4. TRANSFER STATUS
-- =====================================

DO $$ BEGIN
    CREATE TYPE transfer_status AS ENUM (
        'PENDING',
        'POSTED',
        'FAILED',
        'REVERSED'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;


-- =====================================
-- 5. TRANSFERS
-- =====================================

CREATE TABLE IF NOT EXISTS transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    from_account UUID NOT NULL REFERENCES accounts(id),

    to_account UUID NOT NULL REFERENCES accounts(id),

    amount BIGINT NOT NULL CHECK (amount > 0),

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    status transfer_status NOT NULL DEFAULT 'PENDING',

    reversal_of_transfer_id UUID UNIQUE REFERENCES transfers(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT different_accounts CHECK (
        from_account <> to_account
    )
);


-- =====================================
-- 6. LEDGER ENTRY DIRECTION
-- =====================================

DO $$ BEGIN
    CREATE TYPE ledger_direction AS ENUM (
        'DEBIT',
        'CREDIT'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;


-- =====================================
-- 7. LEDGER ENTRIES
-- =====================================

CREATE TABLE IF NOT EXISTS ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    transfer_id UUID NOT NULL REFERENCES transfers(id),

    account_id UUID NOT NULL REFERENCES accounts(id),

    direction ledger_direction NOT NULL,

    amount BIGINT NOT NULL CHECK (amount > 0),

    sequence_number SMALLINT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_transfer_sequence
        UNIQUE (transfer_id, sequence_number)
);


-- =====================================
-- 8. INDEXES
-- =====================================

CREATE INDEX IF NOT EXISTS idx_accounts_user_id
ON accounts(user_id);

CREATE INDEX IF NOT EXISTS idx_transfers_from_account
ON transfers(from_account);

CREATE INDEX IF NOT EXISTS idx_transfers_to_account
ON transfers(to_account);

CREATE INDEX IF NOT EXISTS idx_transfers_status
ON transfers(status);

CREATE INDEX IF NOT EXISTS idx_ledger_account_id
ON ledger_entries(account_id);

CREATE INDEX IF NOT EXISTS idx_ledger_transfer_id
ON ledger_entries(transfer_id);