'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { validateCardNumber, decide, resolveTicket, createGateway, resumePending } = require('../src/gateway');

/**
 * Cria um evento e um ingresso pendente de teste.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} last4
 * @param {string} [status]
 * @returns {number} id do ingresso
 */
function makeTicket(db, last4, status = 'pending') {
  db.prepare(
    "INSERT OR IGNORE INTO events (id, owner_id, name, location, starts_at, capacity, price_cents, status, created_at, updated_at) VALUES (1, 1, 'E', 'L', '2030-01-01T00:00:00.000Z', 50, 1000, 'published', 'x', 'x')"
  ).run();
  const code = `C${Math.random().toString(36).slice(2, 9).toUpperCase().padEnd(7, 'X')}`.slice(0, 8);
  const r = db
    .prepare(
      'INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (1, 3, ?, ?, 1000, ?, ?, ?)'
    )
    .run(code, status, last4, 'x', 'x');
  return Number(r.lastInsertRowid);
}

test('A03.1 cartao sem exatamente 16 digitos e rejeitado (R08)', () => {
  assert.equal(validateCardNumber('4111111111111').ok, false);
  assert.equal(validateCardNumber('41111111111111111').ok, false);
  assert.equal(validateCardNumber('411111111111abcd').ok, false);
  assert.equal(validateCardNumber(undefined).ok, false);
  assert.deepEqual(validateCardNumber('4111-1111-1111-0001'), { ok: true, last4: '0001' });
});

test('tabela de decisao pelo final do cartao (R08)', () => {
  assert.deepEqual(decide('0001'), { approve: true, minMs: 2000, maxMs: 5000 });
  assert.deepEqual(decide('0002'), { approve: false, minMs: 2000, maxMs: 5000 });
  assert.deepEqual(decide('0003'), { approve: true, minMs: 30000, maxMs: 40000 });
  assert.deepEqual(decide('0004'), { approve: false, minMs: 30000, maxMs: 40000 });
  assert.deepEqual(decide('9999'), { approve: false, minMs: 2000, maxMs: 5000 });
});

test('A03.2 final 0001 confirma e 0004 recusa, com atraso dentro da faixa (R08, R10)', async () => {
  const db = openDatabase(':memory:');
  seed(db);
  const approved = makeTicket(db, '0001');
  const declined = makeTicket(db, '0004');
  const gateway = createGateway({ db, scale: 0.001 });
  const a = gateway.submit(approved, '0001');
  const d = gateway.submit(declined, '0004');
  assert.ok(a.delayMs >= 2 && a.delayMs <= 5, `atraso 0001 fora de 2-5 ms escalado: ${a.delayMs}`);
  assert.ok(d.delayMs >= 30 && d.delayMs <= 40, `atraso 0004 fora de 30-40 ms escalado: ${d.delayMs}`);
  await new Promise((r) => setTimeout(r, 80));
  const statuses = db.prepare('SELECT id, status FROM tickets ORDER BY id').all();
  assert.equal(statuses.find((t) => Number(t.id) === approved).status, 'confirmed');
  assert.equal(statuses.find((t) => Number(t.id) === declined).status, 'declined');
  db.close();
});

test('A03.2 real: final 0001 vira confirmed entre 2 e 5 s (escala 1, R08)', async () => {
  const db = openDatabase(':memory:');
  seed(db);
  const id = makeTicket(db, '0001');
  const gateway = createGateway({ db });
  const started = Date.now();
  gateway.submit(id, '0001');
  let status = 'pending';
  while (status === 'pending' && Date.now() - started < 8000) {
    await new Promise((r) => setTimeout(r, 50));
    status = /** @type {any} */ (db.prepare('SELECT status FROM tickets WHERE id = ?').get(id)).status;
  }
  const elapsed = Date.now() - started;
  assert.equal(status, 'confirmed');
  assert.ok(elapsed >= 2000 && elapsed <= 5200, `tempo fora da faixa: ${elapsed} ms`);
  db.close();
});

test('A03.3 submit retorna antes da resolucao (R06)', async () => {
  const db = openDatabase(':memory:');
  seed(db);
  const id = makeTicket(db, '0003');
  const gateway = createGateway({ db, scale: 0.001 });
  const started = Date.now();
  gateway.submit(id, '0003');
  assert.ok(Date.now() - started < 50);
  const row = /** @type {any} */ (db.prepare('SELECT status FROM tickets WHERE id = ?').get(id));
  assert.equal(row.status, 'pending');
  await new Promise((r) => setTimeout(r, 80));
  db.close();
});

test('resolveTicket nao altera ingresso cancelado ou estornado (R10, X2)', () => {
  const db = openDatabase(':memory:');
  seed(db);
  const cancelled = makeTicket(db, '0001', 'cancelled');
  const refunded = makeTicket(db, '0001', 'refunded');
  assert.equal(resolveTicket(db, cancelled, true), 0);
  assert.equal(resolveTicket(db, refunded, false), 0);
  const rows = db.prepare('SELECT id, status FROM tickets').all();
  assert.equal(rows.find((r) => Number(r.id) === cancelled).status, 'cancelled');
  assert.equal(rows.find((r) => Number(r.id) === refunded).status, 'refunded');
  db.close();
});

test('resumePending reagenda pendentes na subida (R08)', async () => {
  const db = openDatabase(':memory:');
  seed(db);
  const id = makeTicket(db, '0001');
  const gateway = createGateway({ db, scale: 0.001 });
  assert.equal(resumePending(db, gateway), 1);
  await new Promise((r) => setTimeout(r, 80));
  const row = /** @type {any} */ (db.prepare('SELECT status FROM tickets WHERE id = ?').get(id));
  assert.equal(row.status, 'confirmed');
  db.close();
});
