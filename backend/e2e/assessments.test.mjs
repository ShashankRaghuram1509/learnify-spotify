import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import { admin, eventually, inHours, newCourse, newTeacher, refused, register } from './lib.mjs';

let teacher, student, course;
const make = (changes) =>
  teacher.post('/api/assignments', {
    courseId: course.id,
    title: 'Paper',
    description: 'Secret question: what is 6 x 7?',
    type: 'test',
    totalMarks: 10,
    durationMinutes: 30,
    allowLateSubmission: false,
    proctoringEnabled: true,
    maxAttempts: 5,
    published: true,
    ...changes,
  });

before(async () => {
  teacher = await newTeacher(await admin());
  course = await newCourse(teacher);
  student = await register();
  await student.post('/api/enrollments', { courseId: course.id });
});

test('a test’s questions stay hidden until the student starts it', async () => {
  const paper = await make({ attachmentUrl: 'https://forms.example.com/x' });
  const locked = await student.get(`/api/assignments/${paper.id}`);
  assert.equal(locked.contentLocked, true);
  assert.equal(locked.description, null);
  assert.equal(locked.attachmentLink, null);
  const listed = await student.get('/api/assignments/me');
  assert.ok(!JSON.stringify(listed).includes('Secret question'));
  await student.post(`/api/assignments/${paper.id}/attempts`);
  const open = await student.get(`/api/assignments/${paper.id}`);
  assert.equal(open.contentLocked, false);
  assert.match(open.description, /Secret question/);
});

test('drafts are kept, resumed, and blank answers can be handed in', async () => {
  const paper = await make();
  const attempt = await student.post(`/api/assignments/${paper.id}/attempts`);
  await student.put(`/api/submissions/${attempt.id}/draft`, { content: 'Half an answer', linkUrl: 'not a link yet' });
  const resumed = await student.post(`/api/assignments/${paper.id}/attempts`);
  assert.equal(resumed.id, attempt.id);
  assert.equal(resumed.content, 'Half an answer');
  await student.post(`/api/submissions/${attempt.id}/submit`, { content: '', linkUrl: '' });
  await refused(409, student.put(`/api/submissions/${attempt.id}/draft`, { content: 'too late' }));
});

test('three attempts failed by proctoring block the test until the teacher lifts it', async () => {
  const paper = await make();
  for (let n = 0; n < 3; n++) {
    const attempt = await student.post(`/api/assignments/${paper.id}/attempts`);
    let result;
    for (let i = 0; i < 10; i++) {
      result = await student.post(`/api/submissions/${attempt.id}/proctoring-events`, { eventType: 'tab_switch' });
    }
    assert.equal(result.violationCount, 10);
    await student.post(`/api/submissions/${attempt.id}/submit`, { content: 'x' });
  }
  await refused(403, student.post(`/api/assignments/${paper.id}/attempts`));
  const rows = await teacher.get('/api/assignments/teaching/performance');
  assert.ok(rows.find((r) => r.studentId === student.id).blockedUntil);
  await teacher.del(`/api/assignments/${paper.id}/blocks/${student.id}`);
  await student.post(`/api/assignments/${paper.id}/attempts`);
});

test('grades are whole marks, reach the student, and count in the statistics', async () => {
  const task = await make({ type: 'assignment', durationMinutes: null, proctoringEnabled: false, maxAttempts: null, dueDate: inHours(24) });
  const answer = await student.post(`/api/assignments/${task.id}/submit`, { content: '42' });
  await refused(400, teacher.put(`/api/submissions/${answer.id}/grade`, { marksObtained: 7.5 }));
  await refused(400, teacher.put(`/api/submissions/${answer.id}/grade`, { marksObtained: 11 }));
  await teacher.put(`/api/submissions/${answer.id}/grade`, { marksObtained: 8, feedback: 'Good' });
  const mine = await student.get('/api/assignments/me/performance');
  assert.ok(mine.grades.some((g) => g.assignmentId === task.id && g.marks === 8));
  await eventually(async () => {
    const page = await student.get('/api/notifications');
    return page.content.some((n) => JSON.stringify(n).includes(`/assignment/${task.id}`));
  }, 'No notification about the grade');
  const a = await admin();
  assert.ok((await a.get('/api/assignments/platform-stats')).submissions > 0);
  await refused(403, student.get('/api/assignments/platform-stats'));
});

test('uploads must be allowed types and sizes', async () => {
  const task = await make({ type: 'assignment', durationMinutes: null, proctoringEnabled: false, maxAttempts: null });
  const ask = (sizeBytes) =>
    student.post('/api/assignments/uploads', { fileName: 'a.pdf', contentType: 'application/pdf', kind: 'answer', assignmentId: task.id, sizeBytes });
  await refused(400, ask(60 * 1024 * 1024));
  const upload = await ask(4);
  assert.ok((await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf', ...upload.headers }, body: '%PDF' })).ok);
  const sent = await student.post(`/api/assignments/${task.id}/submit`, { content: '', fileKey: upload.key });
  assert.equal(sent.hasFile, true);
  const { url } = await student.get(`/api/submissions/${sent.id}/file`);
  assert.equal(await (await fetch(url)).text(), '%PDF');
});

test('another student cannot see or change the attempt', async () => {
  const paper = await make();
  const attempt = await student.post(`/api/assignments/${paper.id}/attempts`);
  const stranger = await register();
  await refused(404, stranger.put(`/api/submissions/${attempt.id}/draft`, { content: 'x' }));
  await assert.rejects(stranger.get(`/api/assignments/${paper.id}`));
});
