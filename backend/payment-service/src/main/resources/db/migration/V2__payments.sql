CREATE TABLE payments (
    id                  UUID PRIMARY KEY,
    user_id             UUID           NOT NULL,
    user_name           VARCHAR(200),
    user_email          VARCHAR(320),
    course_id           UUID,
    course_title        VARCHAR(200),
    plan_name           VARCHAR(40),
    amount              NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency            VARCHAR(3)     NOT NULL,
    status              VARCHAR(20)    NOT NULL CHECK (status IN ('created', 'completed', 'failed')),
    provider            VARCHAR(20)    NOT NULL,
    provider_order_id   VARCHAR(100),
    provider_payment_id VARCHAR(100),
    return_url          TEXT,
    failure_reason      TEXT,
    completed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CHECK ((course_id IS NULL) <> (plan_name IS NULL))
);
CREATE UNIQUE INDEX ux_payments_provider_order ON payments (provider, provider_order_id);
CREATE INDEX ix_payments_user ON payments (user_id, created_at DESC);
CREATE INDEX ix_payments_user_course_completed ON payments (user_id, course_id) WHERE status = 'completed';
CREATE INDEX ix_payments_status_created ON payments (status, created_at DESC);
