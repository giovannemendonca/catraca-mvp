'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { createApp } = require('../src/app');

test('seed cria tres usuarios e e idempotente (F01 A01.3)', () => {
  const db = openDatabase(':memory:');
  assert.equal(seed(db), 3);
  assert.equal(seed(db), 0);
  const rows = db.prepare('SELECT role, COUNT(*) AS n FROM users GROUP BY role ORDER BY role').all();
  assert.deepEqual(
    rows.map((r) => [r.role, Number(r.n)]),
    [['organizer', 2], ['participant', 1]]
  );
  db.close();
});

test('esquema rejeita status de ingresso invalido (base da regra R10)', () => {
  const db = openDatabase(':memory:');
  seed(db);
  db.prepare(
    "INSERT INTO events (owner_id, name, location, starts_at, capacity, price_cents, status, created_at, updated_at) VALUES (1, 'E', 'L', '2030-01-01T00:00:00.000Z', 5, 100, 'draft', 'x', 'x')"
  ).run();
  assert.throws(() =>
    db.prepare(
      "INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (1, 3, 'ABCDEFGH', 'invalido', 100, '0001', 'x', 'x')"
    ).run()
  );
  db.close();
});

test('GET / e /health respondem 200 (F01 A01.1)', async () => {
  const db = openDatabase(':memory:');
  const app = createApp({ db, config: { partnerApiKey: 'k' } });
  const server = app.listen(0);
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  try {
    const home = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(home.status, 200);
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
  } finally {
    server.close();
    db.close();
  }
});
