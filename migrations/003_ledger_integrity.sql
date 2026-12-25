-- Prevent Modification
CREATE OR REPLACE FUNCTION prevent_ledger_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'Ledger entries cannot be updated or deleted';

    RETURN NULL;
END;
$$;

CREATE TRIGGER immutable_ledger_entries
BEFORE UPDATE OR DELETE
ON ledger_entries
FOR EACH ROW
EXECUTE FUNCTION prevent_ledger_modification();

-- Ensure Balance Transfer
CREATE OR REPLACE FUNCTION assert_transfer_balanced(
    p_transfer_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    total_debit BIGINT;
    total_credit BIGINT;
    entry_count BIGINT;
    current_status transfer_status;
BEGIN

    SELECT status
    INTO current_status
    FROM transfers
    WHERE id = p_transfer_id;

    IF current_status <> 'POSTED' THEN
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

--  check whethwe  inserted entry is balanced or not 
CREATE OR REPLACE FUNCTION check_ledger_entry_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM assert_transfer_balanced(NEW.transfer_id);
    RETURN NULL;
END;
$$;


CREATE CONSTRAINT TRIGGER ledger_balance_check
AFTER INSERT ON ledger_entries
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION check_ledger_entry_balance();


-- check posted transfer status
CREATE OR REPLACE FUNCTION check_posted_transfer_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'POSTED'
       AND OLD.status IS DISTINCT FROM NEW.status THEN

        PERFORM assert_transfer_balanced(NEW.id);

    END IF;

    RETURN NULL;
END;
$$;


CREATE CONSTRAINT TRIGGER transfer_balance_check
AFTER UPDATE ON transfers
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION check_posted_transfer_balance();