'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { createApp } = require('../src/app');
const events = require('../src/events');

const KEY = 'chave-teste';

/**
 * App com banco semeado, gateway que nao resolve (ingressos ficam pending) e um evento publicado (id 1),
 * um rascunho (id 2) e um cancelado (id 3).
 * @returns {Promise<{db: any, base: string, close: () => void}>}
 */
async function startApp() {
  const db = openDatabase(':memory:');
  seed(db);
  const gateway = { submit: () => ({ delayMs: 0 }) };
  const app = createApp({ db, config: { partnerApiKey: KEY }, gateway });
  const server = app.listen(0);
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  const mk = (capacity, status) => {
    const id = events.createEvent(db, 1, { name: `E${capacity}`, location: 'L', startsAt: '2030-01-01T00:00:00.000Z', capacity, priceCents: 2550 }, new Date());
    db.prepare('UPDATE events SET status = ? WHERE id = ?').run(status, id);
    return id;
  };
  mk(5, 'published');
  mk(5, 'draft');
  mk(5, 'cancelled');
  return { db, base: `http://127.0.0.1:${port}/api/partner`, close: () => { server.close(); db.close(); } };
}

/**
 * @param {string} url
 * @param {RequestInit} [init]
 */
function call(url, init = {}) {
  const headers = { 'x-api-key': KEY, ...(init.headers || {}) };
  return fetch(url, { ...init, headers });
}

test('A08.1 sem chave ou com chave invalida: 401 unauthorized nas tres rotas (contrato)', async () => {
  const app = await startApp();
  try {
    for (const [method, path] of [['GET', '/events'], ['POST', '/events/1/purchases'], ['GET', '/tickets/1']]) {
      const none = await fetch(`${app.base}${path}`, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
      assert.equal(none.status, 401);
      assert.deepEqual(await none.json(), { error: 'unauthorized' });
      const bad = await fetch(`${app.base}${path}`, { method, headers: { 'x-api-key': 'errada', 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
      assert.equal(bad.status, 401);
      assert.deepEqual(await bad.json(), { error: 'unauthorized' });
    }
  } finally {
    app.close();
  }
});

test('GET /events lista so publicados e nao cancelados com availableSeats (R02, R05)', async () => {
  const app = await startApp();
  try {
    const list = await (await call(`${app.base}/events`)).json();
    assert.equal(list.length, 1);
    assert.deepEqual(Object.keys(list[0]).sort(), ['availableSeats', 'id', 'name', 'priceCents', 'startsAt']);
    assert.equal(typeof list[0].id, 'string');
    assert.equal(list[0].priceCents, 2550);
    assert.equal(list[0].availableSeats, 5);
  } finally {
    app.close();
  }
});

test('A08.2 POST: 422 invalid_request, 404 event_not_available, 409 sold_out, 202 pending (R06, R02)', async () => {
  const app = await startApp();
  try {
    const post = (eventId, body) =>
      call(`${app.base}/events/${eventId}/purchases`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    const ok = { buyerEmail: 'comprador@exemplo.test', cardNumber: '4111111111110001' };

    const bad1 = await post(1, { cardNumber: '4111111111110001' });
    assert.equal(bad1.status, 422);
    assert.deepEqual(await bad1.json(), { error: 'invalid_request' });
    const bad2 = await post(1, { buyerEmail: 'nao-e-email', cardNumber: '4111111111110001' });
    assert.equal(bad2.status, 422);
    const bad3 = await post(1, { buyerEmail: 'a@b.test', cardNumber: '123' });
    assert.equal(bad3.status, 422);

    const draft = await post(2, ok);
    assert.equal(draft.status, 404);
    assert.deepEqual(await draft.json(), { error: 'event_not_available' });
    const cancelled = await post(3, ok);
    assert.equal(cancelled.status, 404);
    assert.deepEqual(await cancelled.json(), { error: 'event_not_available' });
    const missing = await post(999, ok);
    assert.equal(missing.status, 404);

    const accepted = await post(1, ok);
    assert.equal(accepted.status, 202);
    const body = await accepted.json();
    assert.equal(body.status, 'pending');
    assert.equal(body.code.length, 8);
    assert.equal(typeof body.ticketId, 'string');

    for (let i = 0; i < 4; i++) await post(1, ok);
    const soldOut = await post(1, ok);
    assert.equal(soldOut.status, 409);
    assert.deepEqual(await soldOut.json(), { error: 'sold_out' });
  } finally {
    app.close();
  }
});

test('JSON malformado no corpo do POST responde 422 invalid_request (A08.2)', async () => {
  const app = await startApp();
  try {
    const res = await call(`${app.base}/events/1/purchases`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"buyerEmail":',
    });
    assert.equal(res.status, 422);
    assert.deepEqual(await res.json(), { error: 'invalid_request' });
  } finally {
    app.close();
  }
});

test('GET /tickets/:id devolve dados do ingresso e 404 ticket_not_found (contrato)', async () => {
  const app = await startApp();
  try {
    const purchase = await call(`${app.base}/events/1/purchases`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ buyerEmail: 'c@exemplo.test', cardNumber: '4111111111110001' }),
    });
    const { ticketId, code } = await purchase.json();
    assert.equal(typeof ticketId, 'string');
    const res = await call(`${app.base}/tickets/${ticketId}`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ticketId, code, eventId: '1', status: 'pending', checkedIn: false });
    const missing = await call(`${app.base}/tickets/999999`);
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: 'ticket_not_found' });
  } finally {
    app.close();
  }
});
