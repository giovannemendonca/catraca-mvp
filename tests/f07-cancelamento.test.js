'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const events = require('../src/events');
const { cancelEvent } = require('../src/cancel');
const { resolveTicket } = require('../src/gateway');
const { purchaseTicket } = require('../src/tickets');

/**
 * Banco com evento publicado de A (id 1) e ingressos confirmados e pendentes.
 * @returns {import('node:sqlite').DatabaseSync}
 */
function setup() {
  const db = openDatabase(':memory:');
  seed(db);
  const id = events.createEvent(db, 1, { name: 'E', location: 'L', startsAt: '2030-01-01T00:00:00.000Z', capacity: 10, priceCents: 1000 }, new Date());
  db.prepare("UPDATE events SET status = 'published' WHERE id = ?").run(id);
  const now = new Date().toISOString();
  const insert = db.prepare(
    'INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (?, 3, ?, ?, 1000, ?, ?, ?)'
  );
  insert.run(id, 'CONF0001', 'confirmed', '0001', now, now);
  insert.run(id, 'CONF0002', 'confirmed', '0001', now, now);
  insert.run(id, 'PEND0001', 'pending', '0003', now, now);
  return db;
}

/**
 * @param {import('node:sqlite').DatabaseSync} db
 * @returns {Record<string, string>}
 */
function statuses(db) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const r of db.prepare('SELECT code, status FROM tickets').all()) {
    out[/** @type {any} */ (r).code] = /** @type {any} */ (r).status;
  }
  return out;
}

test('A07.1 cancelamento: confirmados viram refunded e pendentes cancelled na mesma transacao (R12)', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  assert.deepEqual(cancelEvent(db, ev, new Date()), { ok: true });
  assert.equal(/** @type {any} */ (db.prepare('SELECT status FROM events WHERE id = 1').get()).status, 'cancelled');
  assert.deepEqual(statuses(db), { CONF0001: 'refunded', CONF0002: 'refunded', PEND0001: 'cancelled' });
  db.close();
});

test('A07.2 resposta tardia do gateway nao altera status congelados (R12, R08)', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  const pendingId = Number(/** @type {any} */ (db.prepare("SELECT id FROM tickets WHERE code = 'PEND0001'").get()).id);
  cancelEvent(db, ev, new Date());
  assert.equal(resolveTicket(db, pendingId, true), 0);
  assert.equal(resolveTicket(db, pendingId, false), 0);
  assert.deepEqual(statuses(db), { CONF0001: 'refunded', CONF0002: 'refunded', PEND0001: 'cancelled' });
  db.close();
});

test('A07.3 evento cancelado nao vende, nao edita, nao republica e sai da vitrine (R12, R02)', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  cancelEvent(db, ev, new Date());
  const cancelled = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());

  const sale = purchaseTicket({ db, gateway: { submit: () => ({}) } }, { eventId: 1, userId: 3, cardNumber: '4111111111110001' });
  assert.deepEqual(sale, { ok: false, error: 'event_not_available' });

  const edit = events.updateEvent(db, cancelled, { name: 'X', location: 'L', startsAt: '2030-02-01T00:00:00.000Z', capacity: 20, priceCents: 900 }, new Date());
  assert.equal(edit.ok, false);
  assert.equal(events.publishEvent(db, cancelled, new Date()).ok, false);
  assert.equal(cancelEvent(db, cancelled, new Date()).ok, false);

  const visible = db.prepare("SELECT COUNT(*) AS n FROM events WHERE status = 'published'").get();
  assert.equal(Number(/** @type {any} */ (visible).n), 0);
  db.close();
});
