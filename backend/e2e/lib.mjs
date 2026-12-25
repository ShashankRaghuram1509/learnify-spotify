// Helpers for the end-to-end API tests. They run against a local stack started with `docker compose up -d`,
// plus `--env-file .env.local` if you have that file: the tests read their settings from it too.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const API = process.env.API_URL ?? 'http://localhost:8080';
export const MAIL = process.env.MAILPIT_URL ?? 'http://localhost:8025';

function setting(name) {
  if (process.env[name]) return process.env[name];
  for (const file of ['../../.env.local', '../../.env.example']) {
    try {
      const match = readFileSync(new URL(file, import.meta.url), 'utf8').match(new RegExp(`^${name}=(.*)$`, 'm'));
      if (match) return match[1].trim();
    } catch {
      // no such file
    }
  }
  return '';
}

export const demoPassword = setting('SEED_DEMO_PASSWORD');
export const webhookSecret = setting('RAZORPAY_WEBHOOK_SECRET');
/** For the accounts the tests create; they exist only in the local databases. */
export const testPassword = `Test-${Math.random().toString(36).slice(2, 10)}9!`;

export class Http extends Error {
  constructor(status, body, where) {
    super(`${where} -> ${status} ${typeof body === 'string' ? body.slice(0, 200) : JSON.stringify(body)?.slice(0, 400)}`);
    this.status = status;
    this.body = body;
  }
}

export async function call(method, path, { token, body, raw, headers } = {}) {
  const response = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const type = response.headers.get('content-type') ?? '';
  const data = type.includes('json')
    ? await response.json()
    : /pdf|octet|image/.test(type)
      ? Buffer.from(await response.arrayBuffer())
      : await response.text();
  if (!response.ok) throw new Http(response.status, data, `${method} ${path}`);
  return data;
}

/** Runs the request and checks that it is refused with this status. Returns the problem body. */
export async function refused(status, promise) {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof Http)) throw error;
    assert.equal(error.status, status, error.message);
    return error.body;
  }
  assert.fail(`Expected ${status}, but the request succeeded`);
}

/** A signed-in user with get/post/put/del helpers. */
export class Session {
  constructor(auth) {
    this.refreshToken = auth.refreshToken;
    this.token = auth.accessToken;
    this.user = auth.user;
    this.id = auth.user.id;
  }
  get(path) {
    return call('GET', path, { token: this.token });
  }
  post(path, body = {}) {
    return call('POST', path, { token: this.token, body });
  }
  put(path, body = {}) {
    return call('PUT', path, { token: this.token, body });
  }
  del(path) {
    return call('DELETE', path, { token: this.token });
  }
}

export async function login(email, password = demoPassword) {
  return new Session(await call('POST', '/api/auth/login', { body: { email, password } }));
}

let counter = 0;
export const uniqueEmail = (name) => `${name}-${Date.now().toString(36)}${process.pid}${counter++}@learnify.test`;

export async function register(name = 'Test Student') {
  const email = uniqueEmail('e2e');
  return new Session(await call('POST', '/api/auth/register', { body: { email, password: testPassword, fullName: name } }));
}

export const admin = () => login('admin@learnify.test');

export async function newTeacher(adminSession, name = 'Test Teacher') {
  const email = uniqueEmail('teacher');
  await adminSession.post('/api/admin/users/instructors', { email, fullName: name, password: testPassword });
  return login(email, testPassword);
}

export async function eventually(check, message, timeoutMs = 15_000) {
  const until = Date.now() + timeoutMs;
  let last;
  while (Date.now() < until) {
    try {
      const value = await check();
      if (value) return value;
      last = value;
    } catch (error) {
      last = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  assert.fail(`${message} (last: ${last instanceof Error ? last.message : JSON.stringify(last)})`);
}

/** Pays an order on the simulated checkout. */
export async function pay(session, order) {
  const created = await session.post('/api/payments/orders', { ...order, returnUrl: 'learnify://payment-result' });
  await call('POST', `/api/payments/checkout/${created.paymentId}/complete`, { body: {} });
  return session.get(`/api/payments/${created.paymentId}`);
}

/** Buys a plan and signs in again once it is active, so the new token carries it. */
export async function withPlan(session, planName) {
  await pay(session, { planName });
  session.user = await eventually(async () => {
    const me = await session.get('/api/users/me');
    return me.subscription.active ? me : null;
  }, 'The plan did not become active');
  return session;
}

/** A published course with one module of two text lessons. */
export async function newCourse(teacher, changes = {}) {
  const course = await teacher.post('/api/courses', {
    title: `E2E course ${Date.now().toString(36)}`,
    description: 'Made by the API tests',
    premium: false,
    price: 0,
    categoryIds: [],
    tags: ['e2e'],
    published: true,
    ...changes,
  });
  // Curriculum changes answer with the whole course content.
  const withModule = await teacher.post(`/api/courses/${course.id}/modules`, { title: 'Module one' });
  const module = withModule.modules[0];
  let content = withModule;
  for (const title of ['First lesson', 'Second lesson']) {
    content = await teacher.post(`/api/courses/${course.id}/modules/${module.id}/lessons`, {
      title,
      contentType: 'text',
      contentText: `# ${title}\n\nPhotosynthesis turns light into sugar.`,
      durationMinutes: 5,
    });
  }
  const lessons = content.modules[0].lessons;
  return { ...course, module, lessons };
}

export const inHours = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString();
