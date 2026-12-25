import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import { admin, call, eventually, newCourse, newTeacher, refused, register, withPlan } from './lib.mjs';

let root, teacher, student, free, company, job;
before(async () => {
  root = await admin();
  teacher = await newTeacher(root);
  const course = await newCourse(teacher);
  [student, free] = await Promise.all([register('Placed Student'), register()]);
  await student.post('/api/enrollments', { courseId: course.id });
  await withPlan(student, 'Lite');
  company = await root.post('/api/admin/placements/companies', {
    name: `Acme ${Date.now()}`, industry: 'Software', location: 'Bengaluru', website: 'https://acme.example.com', mouSignedOn: '2026-01-05',
  });
  job = await root.post('/api/admin/placements/jobs', {
    companyId: company.id, title: 'Junior developer', description: 'Build things', location: 'Bengaluru',
    employmentType: 'full_time', experienceLevel: 'entry', salaryMin: 400000, salaryMax: 600000, skills: ['Java', 'SQL'],
  });
});

test('partners are public; jobs need a plan to apply', async () => {
  assert.ok((await call('GET', '/api/placements/companies')).some((c) => c.id === company.id));
  await refused(402, free.post(`/api/placements/jobs/${job.id}/apply`, { resumeLink: 'https://example.com/cv.pdf' }));
  await refused(403, student.get('/api/admin/placements/stats'));
  await refused(403, student.del(`/api/admin/placements/jobs/${job.id}`));
  const found = await student.get('/api/placements/jobs?q=junior');
  assert.ok(found.content.some((j) => j.id === job.id));
});

test('apply with a file, get a recommendation, be selected and download the letter', async () => {
  const pdf = Buffer.from('%PDF-1.4 resume');
  await refused(400, student.post('/api/placements/resume-upload', { fileName: 'cv.zip', contentType: 'application/zip', sizeBytes: 5 }));
  const upload = await student.post('/api/placements/resume-upload', { fileName: 'cv.pdf', contentType: 'application/pdf', sizeBytes: pdf.length });
  assert.ok((await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf', ...upload.headers }, body: pdf })).ok);
  const application = await student.post(`/api/placements/jobs/${job.id}/apply`, { resumeKey: upload.key, coverLetter: 'Please' });
  assert.equal(application.status, 'pending');
  await refused(409, student.post(`/api/placements/jobs/${job.id}/apply`, { resumeKey: upload.key }));

  const list = await teacher.get('/api/placements/applications/teaching');
  assert.ok(JSON.stringify(list).includes(application.id));
  await teacher.put(`/api/placements/applications/${application.id}/recommendation`, {
    rating: 5, technicalSkills: 'Strong Java', softSkills: 'Clear', strengths: 'Curious', improvements: '', verdict: 'highly_recommended',
  });
  const { url } = await root.get(`/api/placements/applications/${application.id}/resume`);
  assert.equal(await (await fetch(url)).text(), pdf.toString());
  await refused(404, free.get(`/api/placements/applications/${application.id}`));

  await assert.rejects(student.get(`/api/placements/applications/${application.id}/letter`));
  await root.put(`/api/admin/placements/applications/${application.id}/status`, { status: 'selected', response: 'Welcome' });
  const mine = (await student.get('/api/placements/applications/me')).find((x) => x.id === application.id);
  assert.equal(mine.status, 'selected');
  assert.equal(mine.letterAvailable, true);
  const letter = await student.get(`/api/placements/applications/${application.id}/letter`);
  assert.equal(letter.subarray(0, 4).toString(), '%PDF');
  await eventually(async () => {
    const page = await student.get('/api/notifications');
    return page.content.some((n) => JSON.stringify(n).includes(`/placements/application/${application.id}`));
  }, 'No notification about the decision');
  assert.ok((await root.get('/api/admin/placements/stats')).selected >= 1);
});

test('job boards answer honestly without keys, and saved jobs are per student', async () => {
  const external = await student.get('/api/placements/external?q=java');
  assert.equal(external.configured, false);
  await refused(400, student.post('/api/placements/saved', { source: 'adzuna', externalId: '1', title: 'X', url: 'javascript:alert(1)' }));
  const saved = await student.post('/api/placements/saved', { source: 'adzuna', externalId: '1', title: 'Java job', url: 'https://example.com/1' });
  assert.equal((await student.get('/api/placements/saved')).length, 1);
  await student.del(`/api/placements/saved/${saved.id}`);
  assert.equal((await student.get('/api/placements/saved')).length, 0);
});
