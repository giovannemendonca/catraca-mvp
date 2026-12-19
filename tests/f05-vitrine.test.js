'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { createApp } = require('../src/app');
const { createGateway } = require('../src/gateway');
const events = require('../src/events');

/**
 * Sobe app com banco semeado. scale reduz os atrasos do gateway nos testes de rajada.
 * @param {number} [scale]
 */
async function startApp(scale = 1, stub = false) {
  const db = openDatabase(':memory:');
  seed(db);
  // stub: gateway que nao resolve nada, para manter os ingressos pendentes durante o teste.
  const gateway = stub ? { submit: () => ({ delayMs: 0 }) } : createGateway({ db, scale });
  const app = createApp({ db, config: { partnerApiKey: 'k' }, gateway });
  const server = app.listen(0);
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return { db, base: `http://127.0.0.1:${port}`, close: () => { server.close(); db.close(); } };
}

/**
 * Login e cookie.
 * @param {string} base
 * @param {string} email
 * @param {string} password
 */
async function login(base, email, password) {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }).toString(),
    redirect: 'manual',
  });
  const match = (res.headers.get('set-cookie') || '').match(/catraca_session=([^;]+)/);
  if (!match) throw new Error('sem cookie');
  return `catraca_session=${match[1]}`;
}

/**
 * Cria evento publicado direto no banco (organizador A, id 1).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} capacity
 * @param {string} status
 */
function makeEvent(db, capacity, status = 'published') {
  const id = events.createEvent(db, 1, { name: `Evento ${capacity}`, location: 'Auditório', startsAt: '2030-01-01T00:00:00.000Z', capacity, priceCents: 5000 }, new Date());
  db.prepare('UPDATE events SET status = ? WHERE id = ?').run(status, id);
  return id;
}

/**
 * Compra como participante.
 * @param {string} base
 * @param {number} eventId
 * @param {string} cookie
 * @param {string} card
 */
function buy(base, eventId, cookie, card) {
  return fetch(`${base}/events/${eventId}/buy`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
    body: new URLSearchParams({ cardNumber: card }).toString(),
    redirect: 'manual',
  });
}

test('A05.1 vitrine nao mostra rascunho nem cancelado (R02)', async () => {
  const app = await startApp();
  try {
    makeEvent(app.db, 5, 'draft');
    makeEvent(app.db, 6, 'cancelled');
    makeEvent(app.db, 7, 'published');
    const html = await (await fetch(`${app.base}/`)).text();
    assert.ok(html.includes('Evento 7'));
    assert.ok(!html.includes('Evento 5'));
    assert.ok(!html.includes('Evento 6'));
  } finally {
    app.close();
  }
});

test('A05.2 compra com cartao 0001 fica confirmed em ate 5 s e aparece em Meus ingressos (R09, R10)', async () => {
  const app = await startApp(1);
  try {
    const id = makeEvent(app.db, 10);
    const cookie = await login(app.base, 'participante@catraca.test', 'senha-part-123');
    const started = Date.now();
    const res = await buy(app.base, id, cookie, '4111111111110001');
    assert.equal(res.status, 202);
    const body = await res.text();
    const code = body.match(/Código do ingresso: <strong>([A-Z2-9]{8})<\/strong>/)[1];
    assert.equal(code.length, 8);
    let status = 'pending';
    while (status === 'pending' && Date.now() - started < 6000) {
      await new Promise((r) => setTimeout(r, 50));
      status = /** @type {any} */ (app.db.prepare('SELECT status FROM tickets WHERE code = ?').get(code)).status;
    }
    assert.equal(status, 'confirmed');
    assert.ok(Date.now() - started <= 5000, 'confirmacao acima de 5 s');
    const mine = await (await fetch(`${app.base}/meus-ingressos`, { headers: { cookie } })).text();
    assert.ok(mine.includes(code) && mine.includes('confirmed'));
  } finally {
    app.close();
  }
});

test('A05.3 rajada de 30 compras com lotacao 5 gera exatamente 5 x 202 e 25 x 409 (R07, R06)', async () => {
  const app = await startApp(1, true);
  try {
    const cookie = await login(app.base, 'participante@catraca.test', 'senha-part-123');
    for (const eventId of [makeEvent(app.db, 5), makeEvent(app.db, 5)]) {
      const responses = await Promise.all(Array.from({ length: 30 }, () => buy(app.base, eventId, cookie, '4111111111111111')));
      const codes = responses.map((r) => r.status);
      assert.equal(codes.filter((c) => c === 202).length, 5, `codigos: ${codes}`);
      assert.equal(codes.filter((c) => c === 409).length, 25, `codigos: ${codes}`);
      const count = app.db.prepare('SELECT COUNT(*) AS n FROM tickets WHERE event_id = ?').get(eventId).n;
      assert.equal(Number(count), 5);
    }
    // evento esgotado aparece na vitrine
    const html = await (await fetch(`${app.base}/`)).text();
    assert.ok(html.includes('Ingressos esgotados'));
  } finally {
    app.close();
  }
});

test('cartao sem 16 digitos e rejeitado antes de criar ingresso (R08)', async () => {
  const app = await startApp(0.001);
  try {
    const id = makeEvent(app.db, 5);
    const cookie = await login(app.base, 'participante@catraca.test', 'senha-part-123');
    const res = await buy(app.base, id, cookie, '123');
    assert.equal(res.status, 422);
    assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM tickets').get().n, 0);
  } finally {
    app.close();
  }
});
