'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const events = require('../src/events');
const { checkIn } = require('../src/checkin');
const { eventPanel } = require('../src/panel');

/**
 * Banco semeado com um evento publicado (A, id 1) e um de outro dono (B, id 2).
 * @returns {import('node:sqlite').DatabaseSync}
 */
function setup() {
  const db = openDatabase(':memory:');
  seed(db);
  const a = events.createEvent(db, 1, { name: 'A', location: 'L', startsAt: '2030-01-01T00:00:00.000Z', capacity: 10, priceCents: 1000 }, new Date());
  db.prepare("UPDATE events SET status = 'published' WHERE id = ?").run(a);
  const b = events.createEvent(db, 2, { name: 'B', location: 'L', startsAt: '2030-01-01T00:00:00.000Z', capacity: 10, priceCents: 1000 }, new Date());
  db.prepare("UPDATE events SET status = 'published' WHERE id = ?").run(b);
  return db;
}

/**
 * Insere ingresso.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} eventId
 * @param {string} code
 * @param {string} status
 * @param {number} [price]
 */
function ticket(db, eventId, code, status, price = 1000) {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (?, 3, ?, ?, ?, ?, ?, ?)'
  ).run(eventId, code, status, price, '0001', now, now);
}

test('A06.1 check-in: cinco mensagens na ordem de R11', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  ticket(db, 2, 'OTHER001', 'confirmed');
  ticket(db, 1, 'PEND0001', 'pending');
  ticket(db, 1, 'CONF0001', 'confirmed');

  assert.equal(checkIn(db, ev, 'NAOEXISTE').message, 'Ingresso inválido para este evento');
  assert.equal(checkIn(db, ev, 'OTHER001').message, 'Ingresso inválido para este evento');
  assert.equal(checkIn(db, ev, 'PEND0001').message, 'Ingresso não confirmado');
  assert.equal(checkIn(db, ev, 'CONF0001').message, 'Entrada liberada');
  assert.equal(checkIn(db, ev, 'CONF0001').message, 'Ingresso já utilizado');

  const cancelled = { ...ev, status: 'cancelled' };
  assert.equal(checkIn(db, cancelled, 'CONF0001').message, 'Evento cancelado');
  // ordem: invalido vence evento cancelado
  assert.equal(checkIn(db, cancelled, 'OTHER001').message, 'Ingresso inválido para este evento');
  db.close();
});

test('A06.2 painel mostra os numeros esperados (R13, R05, R10)', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  ticket(db, 1, 'CONF0001', 'confirmed', 1000);
  ticket(db, 1, 'CONF0002', 'confirmed', 2000);
  ticket(db, 1, 'CONF0003', 'confirmed', 1500);
  ticket(db, 1, 'PEND0001', 'pending', 1000);
  ticket(db, 1, 'REFU0001', 'refunded', 1000);
  ticket(db, 1, 'DECL0001', 'declined', 1000);
  checkIn(db, ev, 'CONF0001');
  const panel = eventPanel(db, ev);
  assert.deepEqual(panel, {
    confirmed: 3,
    pending: 1,
    checkins: 1,
    available: 10 - 4,
    revenueCents: 4500,
    refunded: 1,
  });
  db.close();
});

test('painel de evento cancelado zera vagas disponiveis (R05)', () => {
  const db = setup();
  const ev = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = 1').get());
  assert.equal(eventPanel(db, { ...ev, status: 'cancelled' }).available, 0);
  db.close();
});
