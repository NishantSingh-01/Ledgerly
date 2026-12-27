CREATE OR REPLACE FUNCTION enforce_transfer_state_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Allow updates that do not change the status.
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- PENDING -> POSTED or FAILED
    IF OLD.status = 'PENDING'
       AND NEW.status IN ('POSTED', 'FAILED') THEN
        RETURN NEW;
    END IF;

    -- POSTED -> REVERSED
    IF OLD.status = 'POSTED'
       AND NEW.status = 'REVERSED' THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION
        'Invalid transfer state transition: % -> %',
        OLD.status,
        NEW.status
        USING ERRCODE = '23514';

END;
$$;

CREATE TRIGGER enforce_transfer_state_transition_trigger
BEFORE UPDATE OF status ON transfers
FOR EACH ROW
EXECUTE FUNCTION enforce_transfer_state_transition();