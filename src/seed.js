'use strict';

const crypto = require('node:crypto');
const { loadConfig } = require('./config');
const { openDatabase } = require('./db');

/**
 * Credenciais da seed. Documentadas no README.
 * Senhas de desenvolvimento; nao usar em producao.
 */
const SEED_USERS = [
  { name: 'Organizador A', email: 'organizador.a@catraca.test', password: 'senha-org-a-123', role: 'organizer' },
  { name: 'Organizador B', email: 'organizador.b@catraca.test', password: 'senha-org-b-123', role: 'organizer' },
  { name: 'Participante Seed', email: 'participante@catraca.test', password: 'senha-part-123', role: 'participant' },
];

/**
 * Hash de senha com scrypt (embutido no Node). Formato: scrypt$salt$hash.
 * @param {string} password
 * @returns {string}
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

/**
 * Insere os usuarios da seed que ainda nao existem. Idempotente: chaveado pelo e-mail.
 * @param {import('node:sqlite').DatabaseSync} db
 * @returns {number} quantidade de usuarios criados nesta execucao
 */
function seed(db) {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  let created = 0;
  const now = new Date().toISOString();
  for (const user of SEED_USERS) {
    const result = insert.run(user.name, user.email, hashPassword(user.password), user.role, now);
    created += Number(result.changes);
  }
  return created;
}

if (require.main === module) {
  const db = openDatabase(loadConfig().dbPath);
  const created = seed(db);
  console.log(`Seed concluida: ${created} usuario(s) criado(s).`);
  db.close();
}

module.exports = { seed, SEED_USERS, hashPassword };
