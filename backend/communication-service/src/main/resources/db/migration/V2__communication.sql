-- What this service knows about a user, learned from events and from the access tokens it sees.
CREATE TABLE recipients (
    id            UUID PRIMARY KEY,
    email         VARCHAR(320),
    full_name     VARCHAR(200),
    email_enabled BOOLEAN     NOT NULL DEFAULT TRUE,
    push_enabled  BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
    id         UUID PRIMARY KEY,
    user_id    UUID         NOT NULL,
    type       VARCHAR(40)  NOT NULL,
    title      VARCHAR(200) NOT NULL,
    body       TEXT,
    link       VARCHAR(500),
    read_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_notifications_user ON notifications (user_id, created_at DESC);
CREATE INDEX ix_notifications_unread ON notifications (user_id) WHERE read_at IS NULL;

CREATE TABLE push_devices (
    id         UUID PRIMARY KEY,
    user_id    UUID         NOT NULL,
    token      VARCHAR(200) NOT NULL UNIQUE,
    platform   VARCHAR(20)  NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_push_devices_user ON push_devices (user_id);

-- Outgoing email and push messages, retried with backoff until sent.
CREATE TABLE deliveries (
    id              UUID PRIMARY KEY,
    channel         VARCHAR(10)  NOT NULL CHECK (channel IN ('email', 'push')),
    target          VARCHAR(320) NOT NULL,
    target_name     VARCHAR(200),
    subject         VARCHAR(300) NOT NULL,
    body_text       TEXT         NOT NULL,
    link            VARCHAR(1000),
    status          VARCHAR(10)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
    attempts        INT          NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ,
    last_error      VARCHAR(500),
    sent_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_deliveries_due ON deliveries (next_attempt_at) WHERE status = 'pending';

CREATE TABLE conversations (
    id                   UUID PRIMARY KEY,
    student_id           UUID        NOT NULL,
    student_name         VARCHAR(200),
    teacher_id           UUID        NOT NULL,
    teacher_name         VARCHAR(200),
    last_message_at      TIMESTAMPTZ,
    last_message_preview VARCHAR(200),
    last_sender_id       UUID,
    teacher_wrote        BOOLEAN     NOT NULL DEFAULT FALSE,
    student_read_at      TIMESTAMPTZ,
    teacher_read_at      TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (student_id, teacher_id),
    CHECK (student_id <> teacher_id)
);
CREATE INDEX ix_conversations_teacher ON conversations (teacher_id, last_message_at DESC);

CREATE TABLE chat_messages (
    id              UUID PRIMARY KEY,
    conversation_id UUID        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    sender_id       UUID        NOT NULL,
    body            TEXT        NOT NULL,
    client_id       UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- A retried send carries the same client id, so it is stored once.
    UNIQUE (conversation_id, client_id)
);
CREATE INDEX ix_chat_messages_conversation ON chat_messages (conversation_id, created_at DESC);

CREATE TABLE live_sessions (
    id               UUID PRIMARY KEY,
    teacher_id       UUID         NOT NULL,
    teacher_name     VARCHAR(200),
    student_id       UUID         NOT NULL,
    student_name     VARCHAR(200),
    course_id        UUID,
    course_title     VARCHAR(200),
    topic            VARCHAR(200) NOT NULL,
    starts_at        TIMESTAMPTZ  NOT NULL,
    duration_minutes INT          NOT NULL CHECK (duration_minutes BETWEEN 10 AND 240),
    meeting_url      VARCHAR(1000),
    status           VARCHAR(20)  NOT NULL DEFAULT 'scheduled'
                     CHECK (status IN ('requested', 'scheduled', 'completed', 'cancelled')),
    cancel_reason    VARCHAR(500),
    reminded_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (status <> 'scheduled' OR meeting_url IS NOT NULL)
);
CREATE INDEX ix_live_sessions_student ON live_sessions (student_id, starts_at);
CREATE INDEX ix_live_sessions_teacher ON live_sessions (teacher_id, starts_at);
CREATE INDEX ix_live_sessions_scheduled ON live_sessions (starts_at) WHERE status = 'scheduled';

CREATE TABLE contact_messages (
    id         UUID PRIMARY KEY,
    name       VARCHAR(200)  NOT NULL,
    email      VARCHAR(320)  NOT NULL,
    subject    VARCHAR(200)  NOT NULL,
    message    TEXT          NOT NULL,
    handled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_contact_messages_created ON contact_messages (created_at DESC);
