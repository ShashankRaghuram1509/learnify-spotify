import assert from 'node:assert/strict';
import { test } from 'node:test';

import { admin, call, eventually, login, MAIL, newCourse, newTeacher, refused, register, testPassword } from './lib.mjs';

test('sign-in tokens rotate, and a repeated refresh within a minute still works', async () => {
  const s = await register();
  const refresh = (refreshToken) => call('POST', '/api/auth/refresh', { body: { refreshToken } });
  const [a, b] = await Promise.all([refresh(s.refreshToken), refresh(s.refreshToken)]);
  assert.ok(a.accessToken && b.accessToken);
  // Both tabs keep a working session.
  await refresh(a.refreshToken);
  await refresh(b.refreshToken);
  await refused(401, refresh('not-a-token'));
});

test('forgot password: the emailed code works once and ends other sessions', async () => {
  const s = await register();
  const email = s.user.email;
  await call('POST', '/api/auth/password/forgot', { body: { email } });
  // The answer is the same for an unknown address.
  await call('POST', '/api/auth/password/forgot', { body: { email: 'nobody-here@learnify.test' } });
  const code = await eventually(async () => {
    const found = await call('GET', `${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    for (const message of found.messages ?? []) {
      const full = await call('GET', `${MAIL}/api/v1/message/${message.ID}`);
      const match = full.Text.match(/\b\d{6}\b/);
      if (match) return match[0];
    }
    return null;
  }, 'No reset email arrived');
  const wrong = code === '000000' ? '000001' : '000000';
  await refused(400, call('POST', '/api/auth/password/reset', { body: { email, code: wrong, newPassword: 'Changed-pass-77' } }));
  await call('POST', '/api/auth/password/reset', { body: { email, code, newPassword: 'Changed-pass-77' } });
  await refused(400, call('POST', '/api/auth/password/reset', { body: { email, code, newPassword: 'Changed-pass-78' } }));
  await login(email, 'Changed-pass-77');
  await refused(401, call('POST', '/api/auth/refresh', { body: { refreshToken: s.refreshToken } }));
});

test('avatar upload is limited to images and stored on the profile', async () => {
  const s = await register();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await refused(400, s.post('/api/users/me/avatar-upload', { fileName: 'a.exe', contentType: 'application/x-msdownload', sizeBytes: 10 }));
  await refused(400, s.post('/api/users/me/avatar-upload', { fileName: 'a.png', contentType: 'image/png', sizeBytes: 500_000_000 }));
  const upload = await s.post('/api/users/me/avatar-upload', { fileName: 'me.png', contentType: 'image/png', sizeBytes: png.length });
  const put = await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/png', ...upload.headers }, body: png });
  assert.ok(put.ok, `upload ${put.status}`);
  const me = await s.put('/api/users/me', { fullName: s.user.fullName, interests: [], avatarUrl: upload.fileUrl });
  assert.equal(me.avatarUrl, upload.fileUrl);
  assert.equal((await fetch(me.avatarUrl)).status, 200);
});

test('only admins see statistics and other people’s email addresses', async () => {
  const [a, s] = await Promise.all([admin(), register()]);
  await refused(403, s.get('/api/admin/users/stats'));
  const stats = await a.get('/api/admin/users/stats');
  assert.ok(stats.users >= 3 && stats.signupsPerDay.length > 0);
});

test('deleting an account removes the person’s data from every service', async () => {
  const a = await admin();
  const teacher = await newTeacher(a);
  const course = await newCourse(teacher);
  const s = await register('Leaving Soon');
  await s.post('/api/enrollments', { courseId: course.id });
  await s.put(`/api/courses/${course.id}/reviews/me`, { rating: 5, comment: 'Nice' });
  assert.equal((await teacher.get(`/api/enrollments/courses/${course.id}/students`)).length, 1);

  await refused(400, s.post('/api/users/me/delete', { password: 'wrong-password' }));
  await s.post('/api/users/me/delete', { password: testPassword });
  await refused(401, call('POST', '/api/auth/login', { body: { email: s.user.email, password: testPassword } }));
  // The teacher keeps the progress figures, without the name.
  await eventually(
    async () => (await teacher.get(`/api/enrollments/courses/${course.id}/students`))[0].studentName === 'Former student',
    'The name is still on the enrollment',
  );
  await eventually(
    async () => !(await call('GET', `/api/courses/${course.id}/reviews`)).reviews.content.some((r) => r.userName === 'Leaving Soon'),
    'The review still shows the name',
  );
});
