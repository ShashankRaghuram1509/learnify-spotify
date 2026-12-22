CREATE TABLE categories (
    id          UUID PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_categories_name ON categories (lower(name));

CREATE TABLE courses (
    id            UUID PRIMARY KEY,
    title         VARCHAR(200)   NOT NULL,
    description   TEXT,
    thumbnail_url TEXT,
    video_url     TEXT,
    is_premium    BOOLEAN        NOT NULL DEFAULT FALSE,
    price         NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    teacher_id    UUID           NOT NULL,
    teacher_name  VARCHAR(200),
    tags          TEXT[]         NOT NULL DEFAULT '{}',
    published     BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ    NOT NULL DEFAULT now()
);
CREATE INDEX ix_courses_teacher ON courses (teacher_id);
CREATE INDEX ix_courses_published_created ON courses (published, created_at DESC);

CREATE TABLE course_categories (
    course_id   UUID NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
    PRIMARY KEY (course_id, category_id)
);
CREATE INDEX ix_course_categories_category ON course_categories (category_id);

CREATE TABLE modules (
    id         UUID PRIMARY KEY,
    course_id  UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    position   INT          NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_modules_course ON modules (course_id, position);

CREATE TABLE lessons (
    id               UUID PRIMARY KEY,
    module_id        UUID         NOT NULL REFERENCES modules (id) ON DELETE CASCADE,
    title            VARCHAR(200) NOT NULL,
    content_type     VARCHAR(20)  NOT NULL CHECK (content_type IN ('video', 'text', 'pdf', 'link')),
    content_url      TEXT,
    content_text     TEXT,
    duration_minutes INT CHECK (duration_minutes >= 0),
    position         INT          NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_lessons_module ON lessons (module_id, position);

CREATE TABLE course_resources (
    id            UUID PRIMARY KEY,
    course_id     UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    title         VARCHAR(200) NOT NULL,
    description   TEXT,
    resource_type VARCHAR(30)  NOT NULL,
    url           TEXT,
    file_key      TEXT,
    position      INT          NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (url IS NOT NULL OR file_key IS NOT NULL)
);
CREATE INDEX ix_course_resources_course ON course_resources (course_id, position);

CREATE TABLE reviews (
    id         UUID PRIMARY KEY,
    course_id  UUID        NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    user_id    UUID        NOT NULL,
    user_name  VARCHAR(200),
    rating     INT         NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (course_id, user_id)
);
