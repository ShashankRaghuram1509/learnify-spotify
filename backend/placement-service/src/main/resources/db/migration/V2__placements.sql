-- Companies that hire Learnify students. Merges "companies" and "partner_companies" of the original app; a company with
-- mou_signed_on is a partner and appears on the public page.
CREATE TABLE companies (
    id            UUID PRIMARY KEY,
    name          VARCHAR(200) NOT NULL,
    description   TEXT,
    industry      VARCHAR(100),
    location      VARCHAR(200),
    website       VARCHAR(1000),
    logo_url      VARCHAR(1000),
    contact_email VARCHAR(320),
    mou_signed_on DATE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_companies_name ON companies (lower(name));

CREATE TABLE jobs (
    id               UUID PRIMARY KEY,
    company_id       UUID         NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    location         VARCHAR(200),
    employment_type  VARCHAR(20)  NOT NULL CHECK (employment_type IN ('full_time', 'part_time', 'internship', 'contract')),
    experience_level VARCHAR(20)  NOT NULL CHECK (experience_level IN ('entry', 'mid', 'senior')),
    salary_min       NUMERIC(12, 2) CHECK (salary_min >= 0),
    salary_max       NUMERIC(12, 2),
    skills           TEXT[]       NOT NULL DEFAULT '{}',
    apply_by         DATE,
    status           VARCHAR(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (salary_max IS NULL OR salary_min IS NULL OR salary_max >= salary_min)
);
CREATE INDEX ix_jobs_company ON jobs (company_id);
CREATE INDEX ix_jobs_status_created ON jobs (status, created_at DESC);

CREATE TABLE applications (
    id            UUID PRIMARY KEY,
    job_id        UUID        NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
    student_id    UUID        NOT NULL,
    student_name  VARCHAR(200),
    student_email VARCHAR(320),
    resume_key    VARCHAR(500),
    resume_link   VARCHAR(1000),
    cover_letter  TEXT,
    status        VARCHAR(20) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'shortlisted', 'selected', 'rejected', 'withdrawn')),
    response      TEXT,
    decided_at    TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (job_id, student_id)
);
CREATE INDEX ix_applications_student ON applications (student_id, created_at DESC);
CREATE INDEX ix_applications_status ON applications (status, created_at DESC);

CREATE TABLE recommendations (
    id               UUID PRIMARY KEY,
    application_id   UUID        NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    teacher_id       UUID        NOT NULL,
    teacher_name     VARCHAR(200),
    rating           INT         NOT NULL CHECK (rating BETWEEN 1 AND 5),
    technical_skills TEXT,
    soft_skills      TEXT,
    strengths        TEXT,
    improvements     TEXT,
    verdict          VARCHAR(30) NOT NULL CHECK (verdict IN ('highly_recommended', 'recommended', 'not_recommended')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (application_id, teacher_id)
);

-- Openings from other job boards that a student wants to keep.
CREATE TABLE saved_jobs (
    id          UUID PRIMARY KEY,
    student_id  UUID          NOT NULL,
    source      VARCHAR(20)   NOT NULL,
    external_id VARCHAR(300)  NOT NULL,
    title       VARCHAR(300)  NOT NULL,
    company     VARCHAR(300),
    location    VARCHAR(300),
    url         VARCHAR(2000) NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (student_id, source, external_id)
);
