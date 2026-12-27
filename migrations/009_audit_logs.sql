CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID REFERENCES users(id),

    action VARCHAR(100) NOT NULL,

    entity_type VARCHAR(100) NOT NULL,

    entity_id UUID,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    ip_address INET,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Find audit events performed by a user.
CREATE INDEX idx_audit_logs_user_id
ON audit_logs(user_id);

-- Find the history of a particular resource.
CREATE INDEX idx_audit_logs_entity
ON audit_logs(entity_type, entity_id);

-- Retrieve recent audit events.
CREATE INDEX idx_audit_logs_created_at
ON audit_logs(created_at DESC);