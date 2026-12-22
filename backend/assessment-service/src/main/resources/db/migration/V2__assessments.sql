CREATE TABLE assignments (
    id                    UUID PRIMARY KEY,
    course_id             UUID         NOT NULL,
    course_title          VARCHAR(200),
    teacher_id            UUID         NOT NULL,
    title                 VARCHAR(200) NOT NULL,
    description           TEXT,
    type                  VARCHAR(20)  NOT NULL CHECK (type IN ('assignment', 'test')),
    due_date              TIMESTAMPTZ,
    total_marks           INT          NOT NULL CHECK (total_marks > 0),
    duration_minutes      INT CHECK (duration_minutes > 0),
    attachment_url        TEXT,
    allow_late_submission BOOLEAN      NOT NULL DEFAULT FALSE,
    proctoring_enabled    BOOLEAN      NOT NULL DEFAULT FALSE,
    max_attempts          INT CHECK (max_attempts > 0),
    published             BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_assignments_course ON assignments (course_id, due_date);
CREATE INDEX ix_assignments_teacher ON assignments (teacher_id, created_at DESC);

CREATE TABLE submissions (
    id              UUID PRIMARY KEY,
    assignment_id   UUID        NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
    student_id      UUID        NOT NULL,
    student_name    VARCHAR(200),
    attempt_number  INT         NOT NULL DEFAULT 1,
    status          VARCHAR(20) NOT NULL CHECK (status IN ('in_progress', 'submitted', 'graded')),
    content         TEXT,
    file_key        TEXT,
    link_url        TEXT,
    started_at      TIMESTAMPTZ,
    submitted_at    TIMESTAMPTZ,
    deadline_at     TIMESTAMPTZ,
    late            BOOLEAN     NOT NULL DEFAULT FALSE,
    violation_count INT         NOT NULL DEFAULT 0,
    marks_obtained  INT CHECK (marks_obtained >= 0),
    feedback        TEXT,
    graded_by       UUID,
    graded_at       TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (assignment_id, student_id, attempt_number)
);
CREATE INDEX ix_submissions_student ON submissions (student_id, assignment_id);
CREATE INDEX ix_submissions_in_progress ON submissions (deadline_at) WHERE status = 'in_progress';

CREATE TABLE proctoring_events (
    id            UUID PRIMARY KEY,
    submission_id UUID        NOT NULL REFERENCES submissions (id) ON DELETE CASCADE,
    event_type    VARCHAR(30) NOT NULL,
    details       TEXT,
    occurred_at   TIMESTAMPTZ NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_proctoring_events_submission ON proctoring_events (submission_id, occurred_at);

CREATE TABLE test_blocks (
    id              UUID PRIMARY KEY,
    student_id      UUID        NOT NULL,
    assignment_id   UUID        NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
    violation_count INT         NOT NULL DEFAULT 0,
    failed_attempts INT         NOT NULL DEFAULT 0,
    blocked_until   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (student_id, assignment_id)
);
