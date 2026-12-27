CREATE OR REPLACE FUNCTION assert_transfer_balanced(
    p_transfer_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    total_debit NUMERIC;
    total_credit NUMERIC;
    entry_count BIGINT;
    current_status transfer_status;
BEGIN
    SELECT status
    INTO current_status
    FROM transfers
    WHERE id = p_transfer_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer does not exist'
            USING ERRCODE = '23503';
    END IF;

    -- Validate both POSTED and REVERSED transfers.
    IF current_status NOT IN ('POSTED', 'REVERSED') THEN
        RETURN;
    END IF;

    SELECT
        COUNT(*),
        COALESCE(
            SUM(amount) FILTER (WHERE direction = 'DEBIT'),
            0
        ),
        COALESCE(
            SUM(amount) FILTER (WHERE direction = 'CREDIT'),
            0
        )
    INTO
        entry_count,
        total_debit,
        total_credit
    FROM ledger_entries
    WHERE transfer_id = p_transfer_id;

    IF entry_count < 2 OR total_debit <> total_credit THEN
        RAISE EXCEPTION
            'Transfer % is not balanced', p_transfer_id
            USING ERRCODE = '23514';
    END IF;
END;
$$;