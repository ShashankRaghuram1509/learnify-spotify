-- Advice from admins to a course's teacher (admin_course_feedback in the original app).
CREATE TABLE course_feedback (
    id                      UUID PRIMARY KEY,
    course_id               UUID        NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    review_id               UUID REFERENCES reviews (id) ON DELETE SET NULL,
    admin_id                UUID        NOT NULL,
    admin_name              VARCHAR(200),
    rating                  INT CHECK (rating BETWEEN 1 AND 5),
    feedback_text           TEXT        NOT NULL,
    improvement_suggestions TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_course_feedback_course ON course_feedback (course_id, created_at DESC);
