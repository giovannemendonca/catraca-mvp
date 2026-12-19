'use strict';

const express = require('express');
const { COOKIE, verifyPassword, createSession, destroySession } = require('../auth');
const { hashPassword } = require('../seed');
const { esc, layout } = require('../views');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Define o cookie de sessao.
 * @param {import('express').Response} res
 * @param {string} token
 */
function setSessionCookie(res, token) {
  res.append('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax`);
}

/**
 * Rotas de cadastro, login e logout do participante.
 * @returns {import('express').Router}
 */
function authRouter() {
  const router = express.Router();

  const registerForm = (errors, values) =>
    '<form method="post" action="/register">' +
    `<p><label>Nome <input name="name" value="${esc(values.name)}" required></label></p>` +
    `<p><label>E-mail <input name="email" type="email" value="${esc(values.email)}" required></label></p>` +
    '<p><label>Senha (mínimo 8) <input name="password" type="password" minlength="8" required></label></p>' +
    (errors ? `<p role="alert">${esc(errors)}</p>` : '') +
    '<button type="submit">Criar conta</button></form>';

  router.get('/register', (req, res) => {
    res.type('html').send(layout({ title: 'Criar conta', user: res.locals.user, body: registerForm(null, {}) }));
  });

  router.post('/register', (req, res) => {
    const db = req.app.locals.db;
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    let error = null;
    if (!name) error = 'Informe o nome.';
    else if (!EMAIL_RE.test(email)) error = 'E-mail inválido.';
    else if (password.length < 8) error = 'A senha precisa ter pelo menos 8 caracteres.';
    else if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) error = 'Já existe conta com este e-mail.';
    if (error) {
      res.status(422).type('html').send(
        layout({ title: 'Criar conta', user: res.locals.user, body: registerForm(error, { name, email }) })
      );
      return;
    }
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(name, email, hashPassword(password), 'participant', new Date().toISOString());
    setSessionCookie(res, createSession(db, Number(result.lastInsertRowid)));
    res.redirect(302, '/');
  });

  const loginForm = (error, email) =>
    '<form method="post" action="/login">' +
    `<p><label>E-mail <input name="email" type="email" value="${esc(email)}" required></label></p>` +
    '<p><label>Senha <input name="password" type="password" required></label></p>' +
    (error ? `<p role="alert">${esc(error)}</p>` : '') +
    '<button type="submit">Entrar</button></form>';

  router.get('/login', (req, res) => {
    res.type('html').send(layout({ title: 'Entrar', user: res.locals.user, body: loginForm(null, '') }));
  });

  router.post('/login', (req, res) => {
    const db = req.app.locals.db;
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = /** @type {any} */ (db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email));
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).type('html').send(
        layout({ title: 'Entrar', user: res.locals.user, body: loginForm('E-mail ou senha inválidos.', email) })
      );
      return;
    }
    setSessionCookie(res, createSession(db, Number(user.id)));
    res.redirect(302, '/');
  });

  router.post('/logout', (req, res) => {
    if (res.locals.sessionToken) {
      destroySession(req.app.locals.db, res.locals.sessionToken);
    }
    res.append('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
    res.redirect(302, '/');
  });

  return router;
}

module.exports = { authRouter };
