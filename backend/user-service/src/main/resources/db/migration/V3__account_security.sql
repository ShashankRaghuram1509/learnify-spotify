-- True when the token was replaced by a refresh (not by signing out). Such a token is accepted once more for a short
-- time, because a phone can lose the response, and two browser tabs can refresh at the same moment.
ALTER TABLE refresh_tokens ADD COLUMN rotated BOOLEAN NOT NULL DEFAULT FALSE;

-- Failed sign-ins per email address, whether or not the address has an account.
CREATE TABLE login_attempts (
    email_hash   VARCHAR(64) PRIMARY KEY,
    failures     INT         NOT NULL DEFAULT 0,
    window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_until TIMESTAMPTZ
);

-- The current password reset code of an account.
CREATE TABLE password_resets (
    user_id      UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    code_hash    VARCHAR(64),
    expires_at   TIMESTAMPTZ NOT NULL,
    attempts     INT         NOT NULL DEFAULT 0,
    last_sent_at TIMESTAMPTZ NOT NULL,
    sent_count   INT         NOT NULL DEFAULT 1,
    window_start TIMESTAMPTZ NOT NULL
);

ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;
CREATE INDEX ix_users_created ON users (created_at);
