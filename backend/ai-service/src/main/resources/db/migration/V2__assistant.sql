CREATE TABLE conversations (
    id           UUID PRIMARY KEY,
    user_id      UUID         NOT NULL,
    title        VARCHAR(120) NOT NULL,
    course_id    UUID,
    lesson_id    UUID,
    lesson_title VARCHAR(200),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK ((course_id IS NULL) = (lesson_id IS NULL))
);
CREATE INDEX ix_conversations_user ON conversations (user_id, updated_at DESC);

CREATE TABLE messages (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id UUID        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    role            VARCHAR(10) NOT NULL CHECK (role IN ('user', 'assistant')),
    content         TEXT        NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_messages_conversation ON messages (conversation_id, id DESC);

-- Questions and tokens per user and Indian day: the daily limit, and the numbers behind the AI bill.
CREATE TABLE ai_usage (
    user_id       UUID   NOT NULL,
    day           DATE   NOT NULL,
    questions     INT    NOT NULL DEFAULT 0,
    input_tokens  BIGINT NOT NULL DEFAULT 0,
    output_tokens BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);
