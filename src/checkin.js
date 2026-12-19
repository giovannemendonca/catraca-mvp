'use strict';

/**
 * Check-in na porta (R11). A primeira condicao verdadeira define a mensagem.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{id: number, status: string}} event
 * @param {unknown} rawCode
 * @returns {{ok: boolean, message: string}}
 */
function checkIn(db, event, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  const ticket = /** @type {any} */ (db.prepare('SELECT * FROM tickets WHERE code = ?').get(code));
  if (!ticket || Number(ticket.event_id) !== Number(event.id)) {
    return { ok: false, message: 'Ingresso inválido para este evento' };
  }
  if (event.status === 'cancelled') {
    return { ok: false, message: 'Evento cancelado' };
  }
  if (ticket.status !== 'confirmed') {
    return { ok: false, message: 'Ingresso não confirmado' };
  }
  if (Number(ticket.checked_in) === 1) {
    return { ok: false, message: 'Ingresso já utilizado' };
  }
  db.prepare('UPDATE tickets SET checked_in = 1, checked_in_at = ?, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    new Date().toISOString(),
    ticket.id
  );
  return { ok: true, message: 'Entrada liberada' };
}

module.exports = { checkIn };
