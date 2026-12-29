CREATE TYPE risk_decision AS ENUM (
    'ALLOW',
    'REVIEW',
    'BLOCK'
);
CREATE TYPE risk_review_status AS ENUM (  --by admin review decide
    'PENDING',
    'APPROVED',
    'REJECTED'
);

CREATE TABLE risk_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    transfer_id UUID NOT NULL UNIQUE REFERENCES transfers(id),
       
    risk_score SMALLINT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    
    decision risk_decision NOT NULL,

    risk_factors JSONB NOT NULL DEFAULT '[]'::jsonb,

    review_status risk_review_status,

    reviewed_by UUID REFERENCES users(id),

    reviewed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_review_status CHECK (
        (
            decision = 'REVIEW'
            AND review_status IN ('PENDING', 'APPROVED', 'REJECTED')
        )
        OR
        (
            decision IN ('ALLOW', 'BLOCK')
            AND review_status IS NULL
        )
    ),

    CONSTRAINT valid_review_metadata CHECK (
        (
            review_status IN ('APPROVED', 'REJECTED')
            AND reviewed_by IS NOT NULL
            AND reviewed_at IS NOT NULL
        )
        OR
        (
            review_status IS NULL OR review_status = 'PENDING'
        )
    )
);


CREATE INDEX idx_risk_assessments_pending
ON risk_assessments(created_at ASC)
WHERE review_status = 'PENDING';

CREATE INDEX idx_risk_assessments_decision
ON risk_assessments(decision);