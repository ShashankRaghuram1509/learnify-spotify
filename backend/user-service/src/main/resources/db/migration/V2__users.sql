-- Accounts, roles and refresh tokens. Replaces Supabase auth.users, public.profiles and public.user_roles.

CREATE TABLE users (
    id                      UUID PRIMARY KEY,
    email                   VARCHAR(320) NOT NULL,
    password_hash           VARCHAR(100) NOT NULL,
    full_name               VARCHAR(200),
    phone                   VARCHAR(40),
    avatar_url              TEXT,
    college                 VARCHAR(200),
    address                 TEXT,
    experience_level        VARCHAR(40),
    interests               TEXT[]       NOT NULL DEFAULT '{}',
    linkedin_url            TEXT,
    resume_url              TEXT,
    resume_text             TEXT,
    subscription_tier       VARCHAR(40),
    subscription_expires_at TIMESTAMPTZ,
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_users_email ON users (lower(email));

CREATE TABLE user_roles (
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role       VARCHAR(20) NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role)
);

CREATE INDEX ix_user_roles_role ON user_roles (role);

CREATE TABLE refresh_tokens (
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_refresh_tokens_user ON refresh_tokens (user_id);
