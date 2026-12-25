import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import { admin, API, call, eventually, inHours, newCourse, newTeacher, refused, register, withPlan } from './lib.mjs';

let root, teacher, basic, premium;
before(async () => {
  root = await admin();
  teacher = await newTeacher(root);
  const course = await newCourse(teacher);
  [basic, premium] = await Promise.all([register('Basic Student'), register('Premium Student')]);
  await Promise.all([basic, premium].map((s) => s.post('/api/enrollments', { courseId: course.id })));
  await withPlan(premium, 'Premium');
});

function connect(session) {
  return new Promise((resolve, reject) => {
    // With an Origin, as browsers send it: the gateway checks that too.
    const socket = new WebSocket(`${API.replace('http', 'ws')}/api/realtime`, { headers: { Origin: 'http://localhost:19006' } });
    const signals = [];
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token: session.token }));
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'ready') resolve({ signals, close: () => socket.close() });
      else signals.push(data);
    };
    socket.onerror = () => reject(new Error('WebSocket failed'));
    socket.onclose = (event) => reject(new Error(`WebSocket closed ${event.code}`));
  });
}

test('chat needs a Premium plan, arrives live, and counts as unread until opened', async () => {
  const locked = await basic.post('/api/chat/conversations', { userId: teacher.id });
  assert.equal(locked.canSend, false);
  await refused(402, basic.post(`/api/chat/conversations/${locked.id}/messages`, { body: 'Hi' }));
  await refused(403, premium.post('/api/chat/conversations', { userId: basic.id }));
  const contacts = await premium.get('/api/chat/contacts');
  assert.ok(contacts.some((c) => c.userId === teacher.id));

  const live = await connect(teacher);
  const conversation = await premium.post('/api/chat/conversations', { userId: teacher.id });
  const clientId = crypto.randomUUID();
  const send = () => premium.post(`/api/chat/conversations/${conversation.id}/messages`, { body: 'Hello teacher', clientId });
  const [one, two] = [await send(), await send()];
  assert.equal(one.id, two.id, 'a retried message must not be stored twice');
  await eventually(() => live.signals.some((s) => s.type === 'message'), 'No live signal');
  live.close();

  assert.equal((await teacher.get('/api/notifications/unread')).messages, 1);
  const page = await teacher.get(`/api/chat/conversations/${conversation.id}/messages`);
  assert.equal(page.messages[0].body, 'Hello teacher');
  await teacher.post(`/api/chat/conversations/${conversation.id}/read`);
  assert.equal((await teacher.get('/api/notifications/unread')).messages, 0);
  await refused(404, basic.get(`/api/chat/conversations/${conversation.id}/messages`));
});

test('a teacher can write first, and then the student may answer without a plan', async () => {
  const conversation = await teacher.post('/api/chat/conversations', { userId: basic.id });
  await teacher.post(`/api/chat/conversations/${conversation.id}/messages`, { body: 'How is it going?' });
  const seen = await basic.get(`/api/chat/conversations/${conversation.id}`);
  assert.equal(seen.canSend, true);
  await basic.post(`/api/chat/conversations/${conversation.id}/messages`, { body: 'Well, thanks' });
});

test('the live connection refuses a bad token', async () => {
  await assert.rejects(connect({ token: 'nonsense' }), /4401/);
});

test('live sessions: request, confirm, move, cancel', async () => {
  await refused(402, basic.post('/api/live-sessions/requests', { teacherId: teacher.id, topic: 'Help', startsAt: inHours(5) }));
  await refused(400, premium.post('/api/live-sessions/requests', { teacherId: teacher.id, topic: 'Help', startsAt: inHours(-1) }));
  const asked = await premium.post('/api/live-sessions/requests', { teacherId: teacher.id, topic: 'Help with loops', startsAt: inHours(5) });
  assert.equal(asked.status, 'requested');
  await refused(403, premium.put(`/api/live-sessions/${asked.id}`, { startsAt: inHours(6), durationMinutes: 30 }));
  const confirmed = await teacher.put(`/api/live-sessions/${asked.id}`, { startsAt: inHours(6), durationMinutes: 30 });
  assert.equal(confirmed.status, 'scheduled');
  assert.match(confirmed.meetingUrl, /^https:\/\//);
  assert.ok((await premium.get('/api/live-sessions')).some((s) => s.id === asked.id));
  const cancelled = await premium.post(`/api/live-sessions/${asked.id}/cancel`, { reason: 'Exam that day' });
  assert.equal(cancelled.status, 'cancelled');
  await refused(404, basic.get(`/api/live-sessions/${asked.id}`));
});

test('notifications: preferences and mark as read', async () => {
  const page = await eventually(async () => {
    const p = await premium.get('/api/notifications');
    return p.content.length ? p : null;
  }, 'No notifications');
  await premium.post(`/api/notifications/${page.content[0].id}/read`);
  await premium.post('/api/notifications/read-all');
  assert.equal((await premium.get('/api/notifications/unread')).notifications, 0);
  await premium.put('/api/notifications/preferences', { email: false, push: true });
  assert.deepEqual(await premium.get('/api/notifications/preferences'), { email: false, push: true });
});

test('contact form reaches the admins', async () => {
  const message = `Question ${Date.now()}`;
  await call('POST', '/api/contact', { body: { name: 'Visitor', email: 'visitor@learnify.test', subject: 'Hello', message } });
  await refused(403, basic.get('/api/admin/contact'));
  const inbox = await root.get('/api/admin/contact?openOnly=true');
  const mine = inbox.content.find((m) => m.message === message);
  assert.ok(mine);
  await root.put(`/api/admin/contact/${mine.id}/handled`, { handled: true });
  assert.ok(!(await root.get('/api/admin/contact?openOnly=true')).content.some((m) => m.id === mine.id));
});
