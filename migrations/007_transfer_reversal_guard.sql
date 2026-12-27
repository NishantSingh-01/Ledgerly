CREATE OR REPLACE FUNCTION prevent_reversal_of_reversal()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    original_record RECORD;
BEGIN
    IF NEW.reversal_of_transfer_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT *
    INTO original_record
    FROM transfers
    WHERE id = NEW.reversal_of_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Original transfer does not exist'
            USING ERRCODE = '23503';
    END IF;

    -- A reversal cannot reference another reversal.
    IF original_record.reversal_of_transfer_id IS NOT NULL THEN
        RAISE EXCEPTION
            'A reversal transfer cannot itself be reversed'
            USING ERRCODE = '23514';
    END IF;

    -- Validate reversed account direction.
    IF NEW.from_account <> original_record.to_account
       OR NEW.to_account <> original_record.from_account THEN

        RAISE EXCEPTION
            'Refund accounts must be opposite to original transfer accounts'
            USING ERRCODE = '23514';
    END IF;

    -- Validate amount.
    IF NEW.amount <> original_record.amount THEN
        RAISE EXCEPTION
            'Refund amount must match original transfer amount'
            USING ERRCODE = '23514';
    END IF;

    -- Validate currency.
    IF NEW.currency <> original_record.currency THEN
        RAISE EXCEPTION
            'Refund currency must match original transfer currency'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_reversal_of_reversal_trigger
BEFORE INSERT OR UPDATE OF reversal_of_transfer_id
ON transfers
FOR EACH ROW
EXECUTE FUNCTION prevent_reversal_of_reversal();