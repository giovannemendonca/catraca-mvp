'use strict';

const { occupiedCount } = require('./events');

/**
 * Indicadores do painel de gestao (R13, R05, R10).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{id: number, status: string, capacity: number}} event
 * @returns {{confirmed: number, pending: number, checkins: number, available: number, revenueCents: number, refunded: number}}
 */
function eventPanel(db, event) {
  const count = (sql) => Number(/** @type {{n: number | bigint}} */ (db.prepare(sql).get(event.id)).n);
  const revenue = /** @type {{s: number | bigint | null}} */ (
    db.prepare("SELECT COALESCE(SUM(price_cents), 0) AS s FROM tickets WHERE event_id = ? AND status = 'confirmed'").get(event.id)
  );
  const available = event.status === 'cancelled' ? 0 : Math.max(0, Number(event.capacity) - occupiedCount(db, event.id));
  return {
    confirmed: count("SELECT COUNT(*) AS n FROM tickets WHERE event_id = ? AND status = 'confirmed'"),
    pending: count("SELECT COUNT(*) AS n FROM tickets WHERE event_id = ? AND status = 'pending'"),
    checkins: count("SELECT COUNT(*) AS n FROM tickets WHERE event_id = ? AND status = 'confirmed' AND checked_in = 1"),
    available,
    revenueCents: Number(revenue.s),
    refunded: count("SELECT COUNT(*) AS n FROM tickets WHERE event_id = ? AND status = 'refunded'"),
  };
}

module.exports = { eventPanel };
