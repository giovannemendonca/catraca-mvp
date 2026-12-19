'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../src/db');
const { seed } = require('../src/seed');
const { createApp } = require('../src/app');

/**
 * Sobe o app em porta efemera com banco em memoria e semeado.
 * @returns {Promise<{base:string, close:() => void}>}
 */
function startApp() {
  const db = openDatabase(':memory:');
  seed(db);
  const app = createApp({ db, config: { partnerApiKey: 'k' } });
  const server = app.listen(0);
  const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;
  return Promise.resolve({
    base: `http://127.0.0.1:${port}`,
    close: () => {
      server.close();
      db.close();
    },
  });
}

/**
 * Pega o cookie de sessao de uma resposta.
 * @param {Response} res
 * @returns {string}
 */
function sessionCookie(res) {
  const raw = res.headers.get('set-cookie') || '';
  const match = raw.match(/catraca_session=([^;]+)/);
  return match ? `catraca_session=${match[1]}` : '';
}

/**
 * Faz POST de formulario sem seguir redirecionamentos.
 * @param {string} url
 * @param {Record<string,string>} form
 * @param {string} [cookie]
 */
function postForm(url, form, cookie) {
  const headers = { 'content-type': 'application/x-www-form-urlencoded' };
  if (cookie) headers.cookie = cookie;
  return fetch(url, {
    method: 'POST',
    headers,
    body: new URLSearchParams(form).toString(),
    redirect: 'manual',
  });
}

test('A02.1 participante cadastra, sai e entra (R09)', async () => {
  const app = await startApp();
  try {
    const reg = await postForm(`${app.base}/register`, {
      name: 'Ana Teste',
      email: 'ana@exemplo.test',
      password: 'senha-forte-1',
    });
    assert.equal(reg.status, 302);
    const cookie = sessionCookie(reg);
    assert.ok(cookie.startsWith('catraca_session='));

    const out = await postForm(`${app.base}/logout`, {}, cookie);
    assert.equal(out.status, 302);
    assert.match(out.headers.get('set-cookie') || '', /Max-Age=0/);

    const login = await postForm(`${app.base}/login`, {
      email: 'ana@exemplo.test',
      password: 'senha-forte-1',
    });
    assert.equal(login.status, 302);
    assert.ok(sessionCookie(login).length > 0);
  } finally {
    app.close();
  }
});

test('login com senha errada nao cria sessao (R09)', async () => {
  const app = await startApp();
  try {
    const res = await postForm(`${app.base}/login`, {
      email: 'participante@catraca.test',
      password: 'errada',
    });
    assert.equal(res.status, 401);
    assert.equal(sessionCookie(res), '');
  } finally {
    app.close();
  }
});

test('A02.2 participante recebe 403 em /org e visitante e redirecionado ao login (R13)', async () => {
  const app = await startApp();
  try {
    const login = await postForm(`${app.base}/login`, {
      email: 'participante@catraca.test',
      password: 'senha-part-123',
    });
    const cookie = sessionCookie(login);
    const denied = await fetch(`${app.base}/org`, { headers: { cookie }, redirect: 'manual' });
    assert.equal(denied.status, 403);

    const visitor = await fetch(`${app.base}/org`, { redirect: 'manual' });
    assert.equal(visitor.status, 302);
    assert.equal(visitor.headers.get('location'), '/login');
  } finally {
    app.close();
  }
});

test('A02.3 organizadores A e B entram e acessam /org (R13)', async () => {
  const app = await startApp();
  try {
    for (const [email, password] of [
      ['organizador.a@catraca.test', 'senha-org-a-123'],
      ['organizador.b@catraca.test', 'senha-org-b-123'],
    ]) {
      const login = await postForm(`${app.base}/login`, { email, password });
      assert.equal(login.status, 302);
      const page = await fetch(`${app.base}/org`, {
        headers: { cookie: sessionCookie(login) },
        redirect: 'manual',
      });
      assert.equal(page.status, 200);
    }
  } finally {
    app.close();
  }
});

test('senha e armazenada com scrypt, nunca em texto puro (R09)', async () => {
  const db = openDatabase(':memory:');
  seed(db);
  const row = /** @type {any} */ (db.prepare('SELECT password_hash FROM users LIMIT 1').get());
  assert.match(row.password_hash, /^scrypt\$/);
  assert.ok(!row.password_hash.includes('senha-'));
  db.close();
});
