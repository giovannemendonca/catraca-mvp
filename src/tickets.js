'use strict';

const crypto = require('node:crypto');
const { validateCardNumber } = require('./gateway');
const { occupiedCount } = require('./events');

// Alfabeto sem caracteres ambiguos (0/O, 1/I).
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Gera codigo de 8 caracteres.
 * @returns {string}
 */
function randomCode() {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return code;
}

/**
 * Compra um ingresso (R06, R07). Verificacao de vaga e insercao ocorrem na mesma transacao
 * BEGIN IMMEDIATE, o que serializa compras concorrentes e garante que a lotacao nunca e ultrapassada.
 * O gateway so e acionado depois do COMMIT, e a resposta nao espera por ele.
 * @param {{db: import('node:sqlite').DatabaseSync, gateway: {submit: (id: number, last4: string) => unknown}}} deps
 * @param {{eventId: number, userId: number, cardNumber: unknown}} input
 * @returns {{ok: boolean, ticketId?: number, code?: string, status?: 'pending', error?: 'invalid_card' | 'event_not_available' | 'sold_out'}}
 */
function purchaseTicket({ db, gateway }, { eventId, userId, cardNumber }) {
  const card = validateCardNumber(cardNumber);
  if (!card.ok) return { ok: false, error: 'invalid_card' };

  let ticketId = 0;
  let code = '';
  db.exec('BEGIN IMMEDIATE');
  try {
    const event = /** @type {any} */ (db.prepare('SELECT * FROM events WHERE id = ?').get(eventId));
    if (!event || event.status !== 'published') {
      db.exec('ROLLBACK');
      return { ok: false, error: 'event_not_available' };
    }
    if (occupiedCount(db, eventId) >= Number(event.capacity)) {
      db.exec('ROLLBACK');
      return { ok: false, error: 'sold_out' };
    }
    let taken = true;
    for (let attempt = 0; attempt < 10 && taken; attempt++) {
      code = randomCode();
      taken = Boolean(db.prepare('SELECT 1 FROM tickets WHERE code = ?').get(code));
    }
    if (taken) throw new Error('nao foi possivel gerar codigo unico');
    const now = new Date().toISOString();
    const result = db
      .prepare(
        "INSERT INTO tickets (event_id, user_id, code, status, price_cents, card_last4, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)"
      )
      .run(eventId, userId, code, Number(event.price_cents), card.last4, now, now);
    ticketId = Number(result.lastInsertRowid);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  gateway.submit(ticketId, card.last4);
  return { ok: true, ticketId, code, status: 'pending' };
}

module.exports = { purchaseTicket, randomCode, CODE_ALPHABET };
