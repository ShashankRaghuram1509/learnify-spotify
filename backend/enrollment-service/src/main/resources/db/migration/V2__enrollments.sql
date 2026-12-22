CREATE TABLE enrollments (
    id                    UUID PRIMARY KEY,
    student_id            UUID         NOT NULL,
    student_name          VARCHAR(200),
    course_id             UUID         NOT NULL,
    course_title          VARCHAR(200) NOT NULL,
    teacher_name          VARCHAR(200),
    progress              INT          NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    test_progress_bonus   INT          NOT NULL DEFAULT 0 CHECK (test_progress_bonus >= 0),
    video_minutes_watched INT          NOT NULL DEFAULT 0 CHECK (video_minutes_watched >= 0),
    source                VARCHAR(20)  NOT NULL CHECK (source IN ('free', 'subscription', 'purchase', 'admin')),
    completed_at          TIMESTAMPTZ,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (student_id, course_id)
);
CREATE INDEX ix_enrollments_course ON enrollments (course_id);

CREATE TABLE lesson_progress (
    id            UUID PRIMARY KEY,
    enrollment_id UUID        NOT NULL REFERENCES enrollments (id) ON DELETE CASCADE,
    lesson_id     UUID        NOT NULL,
    completed_at  TIMESTAMPTZ NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, lesson_id)
);

CREATE TABLE test_bonus_awards (
    id            UUID PRIMARY KEY,
    enrollment_id UUID        NOT NULL REFERENCES enrollments (id) ON DELETE CASCADE,
    assignment_id UUID        NOT NULL,
    submission_id UUID        NOT NULL,
    bonus         INT         NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, assignment_id)
);

CREATE TABLE certificates (
    id                 UUID PRIMARY KEY,
    enrollment_id      UUID         NOT NULL UNIQUE REFERENCES enrollments (id) ON DELETE CASCADE,
    certificate_number VARCHAR(40)  NOT NULL UNIQUE,
    student_id         UUID         NOT NULL,
    student_name       VARCHAR(200) NOT NULL,
    course_id          UUID         NOT NULL,
    course_title       VARCHAR(200) NOT NULL,
    teacher_name       VARCHAR(200),
    issued_at          TIMESTAMPTZ  NOT NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_certificates_student ON certificates (student_id);
