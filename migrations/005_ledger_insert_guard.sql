CREATE OR REPLACE FUNCTION prevent_ledger_insert_after_posting()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    current_status transfer_status;
BEGIN
    SELECT status
    INTO current_status
    FROM transfers
    WHERE id = NEW.transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer does not exist'
            USING ERRCODE = '23503';
    END IF;

    IF current_status <> 'PENDING' THEN
        RAISE EXCEPTION
            'Cannot insert ledger entries into a transfer that is not PENDING'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_ledger_insert_after_posting_trigger
BEFORE INSERT ON ledger_entries
FOR EACH ROW
EXECUTE FUNCTION prevent_ledger_insert_after_posting();