import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { before, test } from 'node:test';

import { admin, call, eventually, newCourse, newTeacher, pay, refused, register, webhookSecret } from './lib.mjs';

let root, teacher, course;
before(async () => {
  root = await admin();
  teacher = await newTeacher(root);
  course = await newCourse(teacher, { premium: true, price: 499 });
});

test('a premium course needs a purchase, and a refund takes the access back', async () => {
  const s = await register();
  await refused(402, s.post('/api/enrollments', { courseId: course.id }));
  const payment = await pay(s, { courseId: course.id });
  assert.equal(payment.status, 'completed');
  await eventually(async () => (await s.get('/api/enrollments/me')).length === 1, 'Buying did not enroll the student');
  await s.get(`/api/courses/${course.id}/content`);

  const revenue = await teacher.get('/api/payments/teaching/revenue');
  assert.equal(Number(revenue.total), 499);
  assert.equal(revenue.courses[0].sales, 1);
  await refused(403, s.get('/api/payments/teaching/revenue'));

  await refused(403, s.post(`/api/admin/payments/${payment.id}/refund`));
  const refunded = await root.post(`/api/admin/payments/${payment.id}/refund`);
  assert.equal(refunded.status, 'refunded');
  await eventually(async () => {
    try {
      await s.get(`/api/courses/${course.id}/content`);
      return false;
    } catch (error) {
      return error.status === 402 || error.status === 403;
    }
  }, 'The refunded course is still open');
  assert.equal(Number((await teacher.get('/api/payments/teaching/revenue')).total), 0);
});

test('opening the checkout again reuses the unpaid order; paying twice is not possible', async () => {
  const s = await register();
  const order = () => s.post('/api/payments/orders', { courseId: course.id, returnUrl: 'learnify://payment-result' });
  const first = await order();
  const second = await order();
  assert.equal(first.paymentId, second.paymentId);
  await call('POST', `/api/payments/checkout/${first.paymentId}/complete`, { body: {} });
  await call('POST', `/api/payments/checkout/${first.paymentId}/complete`, { body: {} });
  await refused(409, order());
  assert.equal((await s.get('/api/payments/me')).filter((p) => p.status === 'completed').length, 1);
});

test('nobody else can read a payment', async () => {
  const [s, stranger] = await Promise.all([register(), register()]);
  const order = await s.post('/api/payments/orders', { planName: 'Lite', returnUrl: 'learnify://payment-result' });
  await refused(404, stranger.get(`/api/payments/${order.paymentId}`));
  const refreshed = await s.post(`/api/payments/${order.paymentId}/refresh`);
  assert.equal(refreshed.status, 'created');
});

test('admin sales statistics', async () => {
  const stats = await root.get('/api/admin/payments/stats?days=30');
  assert.ok(stats.perDay.length >= 1);
  assert.ok(Array.isArray(stats.plans) && Array.isArray(stats.courses));
});

test('a Razorpay webhook needs a valid signature', { skip: !webhookSecret && 'RAZORPAY_WEBHOOK_SECRET is not set' }, async () => {
  const s = await register();
  const order = await s.post('/api/payments/orders', { courseId: course.id, returnUrl: 'learnify://payment-result' });
  const send = (event, signature) => {
    const raw = JSON.stringify(event);
    return call('POST', '/api/payments/webhooks/razorpay', {
      raw,
      headers: {
        'Content-Type': 'application/json',
        'X-Razorpay-Signature': signature ?? createHmac('sha256', webhookSecret).update(raw).digest('hex'),
      },
    });
  };
  const captured = (amount) => ({
    event: 'payment.captured',
    payload: { payment: { entity: { id: `pay_${Date.now()}`, order_id: order.providerOrderId, amount } } },
  });
  await refused(401, send(captured(49900), 'bad'));
  await send(captured(49900));
  // The event is accepted, but Razorpay has no say over an order that was opened with the simulated provider.
  const expected = order.provider === 'razorpay' ? 'completed' : 'created';
  assert.equal((await s.get(`/api/payments/${order.paymentId}`)).status, expected);
});
