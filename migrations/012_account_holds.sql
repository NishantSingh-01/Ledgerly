CREATE TYPE account_hold_status AS ENUM (
    'ACTIVE',
    'CAPTURED',
    'RELEASED'
);

CREATE TABLE account_holds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    transfer_id UUID NOT NULL UNIQUE REFERENCES transfers(id),

    account_id UUID NOT NULL REFERENCES accounts(id),

    amount BIGINT NOT NULL CHECK (amount > 0),

    status account_hold_status NOT NULL DEFAULT 'ACTIVE',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    resolved_at TIMESTAMPTZ,

    CONSTRAINT valid_hold_resolution CHECK (
        (
            status = 'ACTIVE'
            AND resolved_at IS NULL
        )
        OR
        (
            status IN ('CAPTURED', 'RELEASED')
            AND resolved_at IS NOT NULL
        )
    )
);

CREATE INDEX idx_account_holds_active
ON account_holds(account_id)
WHERE status = 'ACTIVE';