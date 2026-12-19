'use strict';

/**
 * Cancela evento publicado (R12). Irreversivel.
 * Em uma unica transacao: evento vira cancelled, confirmados viram refunded e pendentes viram cancelled.
 * Respostas tardias do gateway nao alteram esses status, porque resolveTicket so altera ingressos pending.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{id: number, status: string}} event
 * @param {Date} now
 * @returns {{ok: boolean, error?: string}}
 */
function cancelEvent(db, event, now) {
  if (event.status !== 'published') {
    return { ok: false, error: 'Só evento publicado pode ser cancelado.' };
  }
  const stamp = now.toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare("UPDATE events SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'published'").run(stamp, event.id);
    db.prepare("UPDATE tickets SET status = 'refunded', updated_at = ? WHERE event_id = ? AND status = 'confirmed'").run(stamp, event.id);
    db.prepare("UPDATE tickets SET status = 'cancelled', updated_at = ? WHERE event_id = ? AND status = 'pending'").run(stamp, event.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { ok: true };
}

module.exports = { cancelEvent };
