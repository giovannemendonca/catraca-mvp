'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { createApp } = require('../src/app');
const events = require('../src/events');

const FUTURE_LOCAL = '2030-06-10T19:00';
const PAST_LOCAL = '2020-01-10T19:00';

/**
 * Sobe app com banco semeado em porta efemera.
 * @returns {Promise<{db: any, base: string, close: () => void}>}
 */
async function startApp() {
  const db = openDatabase(':memory:');
  seed(db);
  const app = createApp({ db, config: { partnerApiKey: 'k' } });
  const server = app.listen(0);
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return {
    db,
    base: `http://127.0.0.1:${port}`,
    close: () => {
      server.close();
      db.close();
    },
  };
}

/**
 * Login e devolve cookie de sessao.
 * @param {string} base
 * @param {string} email
 * @param {string} password
 * @returns {Promise<string>}
 */
async function login(base, email, password) {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }).toString(),
    redirect: 'manual',
  });
  const match = (res.headers.get('set-cookie') || '').match(/catraca_session=([^;]+)/);
  if (!match) throw new Error('login sem cookie de sessao');
  return `catraca_session=${match[1]}`;
}

/**
 * Envia formulario autenticado.
 * @param {string} url
 * @param {Record<string,string>} form
 * @param {string} cookie
 */
function send(url, form, cookie) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
    body: new URLSearchParams(form).toString(),
    redirect: 'manual',
  });
}

const VALID = {
  name: 'Show de Teste',
  location: 'Auditório 1',
  startsAt: FUTURE_LOCAL,
  capacity: '10',
  price: '25,50',
};

test('parseEventInput: data passada, lotacao 0 e preco 0 sao rejeitados; preco aceita virgula (A04.1, R01)', () => {
  const now = new Date('2026-12-19T12:00:00-03:00');
  assert.equal(events.parseEventInput({ ...VALID, startsAt: PAST_LOCAL }, now).ok, false);
  assert.equal(events.parseEventInput({ ...VALID, capacity: '0' }, now).ok, false);
  assert.equal(events.parseEventInput({ ...VALID, price: '0' }, now).ok, false);
  const ok = events.parseEventInput(VALID, now);
  assert.equal(ok.ok, true);
  assert.equal(ok.value.priceCents, 2550);
  assert.equal(ok.value.startsAt, '2030-06-10T22:00:00.000Z');
});

test('A04.1 criacao via formulario com data passada nao cria evento; valida cria em rascunho', async () => {
  const app = await startApp();
  try {
    const cookie = await login(app.base, 'organizador.a@catraca.test', 'senha-org-a-123');
    const bad = await send(`${app.base}/org/events`, { ...VALID, startsAt: PAST_LOCAL }, cookie);
    assert.equal(bad.status, 422);
    assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM events').get().n, 0);

    const good = await send(`${app.base}/org/events`, VALID, cookie);
    assert.equal(good.status, 302);
    const row = app.db.prepare('SELECT status FROM events').get();
    assert.equal(row.status, 'draft');
  } finally {
    app.close();
  }
});

test('A04.2 reducao abaixo das ocupadas e rejeitada; aumento aceito; preco nao altera compras anteriores (R03)', async () => {
  const app = await startApp();
  try {
    const now = new Date().toISOString();
    const cookie = await login(app.base, 'organizador.a@catraca.test', 'senha-org-a-123');
    const id = events.createEvent(app.db, 1, { name: 'E', location: 'L', startsAt: '2030-01-01T00:00:00.000Z', capacity: 5, priceCents: 1000 }, new Date());
    app.db.prepare(
      "INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (?, 3, 'AAAAAAAA', 'confirmed', 1000, '0001', ?, ?), (?, 3, 'BBBBBBBB', 'pending', 1000, '0001', ?, ?)"
    ).run(id, now, now, id, now, now);
    const priorPrice = app.db.prepare("SELECT price_cents FROM tickets WHERE code = 'AAAAAAAA'").get().price_cents;

    const reduce = await send(`${app.base}/org/events/${id}`, { ...VALID, startsAt: FUTURE_LOCAL, capacity: '1', price: '30' }, cookie);
    assert.equal(reduce.status, 422);
    assert.equal(app.db.prepare('SELECT capacity FROM events WHERE id = ?').get(id).capacity, 5);

    const raise = await send(`${app.base}/org/events/${id}`, { ...VALID, startsAt: FUTURE_LOCAL, capacity: '20', price: '30' }, cookie);
    assert.equal(raise.status, 302);
    const after = app.db.prepare('SELECT capacity, price_cents FROM events WHERE id = ?').get(id);
    assert.equal(after.capacity, 20);
    assert.equal(after.price_cents, 3000);
    assert.equal(app.db.prepare("SELECT price_cents FROM tickets WHERE code = 'AAAAAAAA'").get().price_cents, priorPrice);
  } finally {
    app.close();
  }
});

test('A04.3 organizador B recebe 404 no evento de A; participante recebe 403 (R13, R04)', async () => {
  const app = await startApp();
  try {
    const cookieA = await login(app.base, 'organizador.a@catraca.test', 'senha-org-a-123');
    await send(`${app.base}/org/events`, VALID, cookieA);
    const id = app.db.prepare('SELECT id FROM events').get().id;

    const cookieB = await login(app.base, 'organizador.b@catraca.test', 'senha-org-b-123');
    const b = await fetch(`${app.base}/org/events/${id}`, { headers: { cookie: cookieB }, redirect: 'manual' });
    assert.equal(b.status, 404);

    const listB = await fetch(`${app.base}/org`, { headers: { cookie: cookieB }, redirect: 'manual' });
    assert.equal(listB.status, 200);
    assert.ok(!(await listB.text()).includes('Show de Teste'));

    const cookieP = await login(app.base, 'participante@catraca.test', 'senha-part-123');
    const p = await fetch(`${app.base}/org/events/${id}`, { headers: { cookie: cookieP }, redirect: 'manual' });
    assert.equal(p.status, 403);
  } finally {
    app.close();
  }
});

test('A04.4 publicar rascunho muda status para published (R02)', async () => {
  const app = await startApp();
  try {
    const cookie = await login(app.base, 'organizador.a@catraca.test', 'senha-org-a-123');
    await send(`${app.base}/org/events`, VALID, cookie);
    const id = app.db.prepare('SELECT id FROM events').get().id;
    const res = await send(`${app.base}/org/events/${id}/publish`, {}, cookie);
    assert.equal(res.status, 302);
    assert.equal(app.db.prepare('SELECT status FROM events WHERE id = ?').get(id).status, 'published');
  } finally {
    app.close();
  }
});
