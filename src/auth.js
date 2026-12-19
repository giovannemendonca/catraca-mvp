'use strict';

const crypto = require('node:crypto');

const COOKIE = 'catraca_session';

/**
 * Lê um cookie do cabecalho Cookie.
 * @param {string | undefined} header
 * @param {string} name
 * @returns {string | undefined}
 */
function readCookie(header, name) {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

/**
 * Confere uma senha contra o hash no formato scrypt$salt$hash.
 * @param {string} password
 * @param {string} stored
 * @returns {boolean}
 */
function verifyPassword(password, stored) {
  const [scheme, salt, hashHex] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

/**
 * Cria sessao para o usuario e devolve o token.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} userId
 * @returns {string}
 */
function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    new Date().toISOString()
  );
  return token;
}

/**
 * Remove a sessao.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} token
 */
function destroySession(db, token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/**
 * Busca o usuario logado pelo token.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string | undefined} token
 * @returns {{id:number,name:string,email:string,role:string} | undefined}
 */
function findSessionUser(db, token) {
  if (!token) return undefined;
  const row = db
    .prepare(
      'SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
    )
    .get(token);
  return row ? /** @type {any} */ (row) : undefined;
}

/**
 * Middleware: preenche res.locals.user e res.locals.sessionToken quando ha sessao valida.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function loadUser(req, res, next) {
  const token = readCookie(req.headers.cookie, COOKIE);
  res.locals.user = findSessionUser(req.app.locals.db, token);
  res.locals.sessionToken = token;
  next();
}

/**
 * Middleware: visitante e redirecionado ao login.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function requireUser(_req, res, next) {
  if (!res.locals.user) {
    res.redirect(302, '/login');
    return;
  }
  next();
}

/**
 * Middleware: exige um papel. Visitante vai ao login; usuario com papel errado recebe 403.
 * @param {string} role
 * @returns {import('express').RequestHandler}
 */
function requireRole(role) {
  return (req, res, next) => {
    requireUser(req, res, () => {
      if (res.locals.user.role !== role) {
        res.status(403).type('text').send('Acesso negado');
        return;
      }
      next();
    });
  };
}

module.exports = {
  COOKIE,
  readCookie,
  verifyPassword,
  createSession,
  destroySession,
  findSessionUser,
  loadUser,
  requireUser,
  requireRole,
};
