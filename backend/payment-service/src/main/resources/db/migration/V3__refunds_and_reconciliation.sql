ALTER TABLE payments DROP CONSTRAINT payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('created', 'completed', 'failed', 'refunded'));

-- Whose course was sold, for the teacher's earnings page.
ALTER TABLE payments ADD COLUMN teacher_id UUID;
-- A second payment for a course the buyer already owns. It gives nothing and has to be refunded.
ALTER TABLE payments ADD COLUMN duplicate BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE payments ADD COLUMN refunded_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN last_checked_at TIMESTAMPTZ;

UPDATE payments p SET duplicate = TRUE
WHERE status = 'completed' AND course_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM payments o WHERE o.user_id = p.user_id AND o.course_id = p.course_id AND o.status = 'completed'
      AND (o.completed_at, o.id) < (p.completed_at, p.id));
DROP INDEX ix_payments_user_course_completed;
CREATE UNIQUE INDEX ux_payments_course_owned ON payments (user_id, course_id) WHERE status = 'completed' AND NOT duplicate;
CREATE INDEX ix_payments_teacher ON payments (teacher_id, completed_at) WHERE teacher_id IS NOT NULL;
CREATE INDEX ix_payments_unconfirmed ON payments (created_at) WHERE status IN ('created', 'failed');
