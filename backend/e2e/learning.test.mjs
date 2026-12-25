import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import { admin, call, eventually, newCourse, newTeacher, pay, refused, register, withPlan } from './lib.mjs';

let root, teacher, course;
before(async () => {
  root = await admin();
  teacher = await newTeacher(root);
  course = await newCourse(teacher);
});

test('finishing every lesson gives a certificate that anyone can verify', async () => {
  const s = await register('Certified Student');
  await s.post('/api/enrollments', { courseId: course.id });
  let detail;
  for (const lesson of course.lessons) detail = await s.post(`/api/enrollments/me/courses/${course.id}/lessons/${lesson.id}/complete`);
  assert.equal(detail.enrollment.combinedProgress, 100);
  const number = detail.enrollment.certificateNumber;
  assert.match(number, /^LRN-\d{4}-/);
  const check = await call('GET', `/api/certificates/verify/${number}`);
  assert.equal(check.valid, true);
  const pdf = await s.get(`/api/certificates/${detail.enrollment.certificateId}/pdf`);
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
});

test('admin feedback goes to the course’s teacher only', async () => {
  const given = await root.post(`/api/courses/${course.id}/feedback`, { feedbackText: 'Add more examples', rating: 4 });
  assert.ok((await teacher.get('/api/courses/feedback')).content.some((f) => f.id === given.id));
  const other = await newTeacher(root, 'Other Teacher');
  assert.ok(!(await other.get('/api/courses/feedback')).content.some((f) => f.id === given.id));
  await refused(403, teacher.post(`/api/courses/${course.id}/feedback`, { feedbackText: 'Self praise' }));
  await root.del(`/api/courses/feedback/${given.id}`);
});

test('platform statistics are for admins', async () => {
  assert.ok((await root.get('/api/courses/platform-stats')).courses > 0);
  assert.ok((await root.get('/api/enrollments/platform-stats?days=30')).enrollments >= 0);
  await refused(403, teacher.get('/api/enrollments/platform-stats?days=30'));
});

test('the AI assistant needs a Premium plan and keeps each student’s conversations private', async () => {
  const [basic, premium] = await Promise.all([register(), register()]);
  await refused(402, basic.post('/api/ai/chat', { message: 'Hello' }));
  await withPlan(premium, 'Premium');
  await premium.post('/api/enrollments', { courseId: course.id });
  const status = await premium.get('/api/ai/status');
  assert.equal(status.available, true);
  const reply = await premium.post('/api/ai/chat', { message: 'Explain this lesson', courseId: course.id, lessonId: course.lessons[0].id });
  assert.ok(reply.answer.content.length > 0);
  await premium.post('/api/ai/chat', { conversationId: reply.conversation.id, message: 'And then?' });
  const saved = await premium.get(`/api/ai/conversations/${reply.conversation.id}`);
  assert.equal(saved.messages.length, 4);
  assert.equal((await premium.get('/api/ai/status')).usedToday, status.usedToday + 2);
  await refused(404, basic.get(`/api/ai/conversations/${reply.conversation.id}`));
  await premium.del(`/api/ai/conversations/${reply.conversation.id}`);
  await refused(404, premium.get(`/api/ai/conversations/${reply.conversation.id}`));
});

test('a plan opens premium courses, and a refunded plan closes them again', async () => {
  const paid = await newCourse(teacher, { premium: true, price: 799 });
  const s = await register();
  await refused(402, s.post('/api/enrollments', { courseId: paid.id }));
  const payment = await pay(s, { planName: 'Lite' });
  await eventually(async () => (await s.get('/api/users/me')).subscription.active, 'The plan did not start');
  await eventually(() => s.post('/api/enrollments', { courseId: paid.id }).then(() => true, () => false), 'Could not enroll with the plan');
  await s.get(`/api/courses/${paid.id}/content`);
  await root.post(`/api/admin/payments/${payment.id}/refund`);
  await eventually(async () => {
    try {
      await s.get(`/api/courses/${paid.id}/content`);
      return false;
    } catch (error) {
      return error.status === 402;
    }
  }, 'The course stayed open after the refund');
});
