import assert from 'node:assert/strict';
import { test } from 'node:test';

import { API } from './lib.mjs';

// Run on its own (`npm test` does): it uses up this address's contact allowance for a minute.
test('floods are answered with 429 and a Retry-After header', async () => {
  const answers = [];
  for (let i = 0; i < 14; i++) {
    answers.push(await fetch(`${API}/api/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
  }
  const limited = answers.filter((r) => r.status === 429);
  assert.ok(limited.length >= 1, answers.map((r) => r.status).join(' '));
  assert.ok(Number(limited[0].headers.get('retry-after')) >= 1);
});
