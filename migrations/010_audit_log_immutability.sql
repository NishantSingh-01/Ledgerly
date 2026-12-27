-- Prevent modification and deletion of audit records.
CREATE OR REPLACE FUNCTION prevent_audit_log_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'Audit logs are immutable. UPDATE and DELETE are not allowed.'
        USING ERRCODE = '23514';

    RETURN NULL;
END;
$$;


-- Prevent UPDATE.
CREATE TRIGGER prevent_audit_log_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_log_modification();


-- Prevent DELETE.
CREATE TRIGGER prevent_audit_log_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_log_modification();


-- Prevent TRUNCATE.
CREATE TRIGGER prevent_audit_log_truncate
BEFORE TRUNCATE ON audit_logs
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_audit_log_modification();