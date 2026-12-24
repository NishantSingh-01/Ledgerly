CREATE UNIQUE INDEX IF NOT EXISTS
    unique_internal_account_per_currency
ON accounts (account_type, currency)
WHERE user_id IS NULL;


INSERT INTO accounts (account_type, currency)
VALUES
    ('SYSTEM', 'INR'),
    ('FEES', 'INR'),
    ('SUSPENSE', 'INR')
ON CONFLICT (account_type, currency)
WHERE user_id IS NULL
DO NOTHING;