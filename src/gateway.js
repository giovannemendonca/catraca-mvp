'use strict';

/**
 * Gateway de pagamento simulado (R08). Decide pelo final do cartao e responde de forma assincrona.
 * Nunca guarda o numero completo do cartao: so os 4 ultimos digitos.
 */

/** @typedef {{approve: boolean, minMs: number, maxMs: number}} Decision */

/** @type {Record<string, Decision>} */
const RULES = {
  '0001': { approve: true, minMs: 2000, maxMs: 5000 },
  '0002': { approve: false, minMs: 2000, maxMs: 5000 },
  '0003': { approve: true, minMs: 30000, maxMs: 40000 },
  '0004': { approve: false, minMs: 30000, maxMs: 40000 },
};
const DEFAULT_RULE = { approve: false, minMs: 2000, maxMs: 5000 };

/**
 * Valida o numero do cartao: exatamente 16 digitos, espacos e hifens ignorados.
 * @param {unknown} raw
 * @returns {{ok: true, last4: string} | {ok: false}}
 */
function validateCardNumber(raw) {
  const digits = String(raw ?? '').replace(/[\s-]/g, '');
  if (!/^\d{16}$/.test(digits)) return { ok: false };
  return { ok: true, last4: digits.slice(-4) };
}

/**
 * Regra de decisao pelo final do cartao (tabela R08).
 * @param {string} last4
 * @returns {Decision}
 */
function decide(last4) {
  return RULES[last4] || DEFAULT_RULE;
}

/**
 * Resolve um ingresso pendente. So altera ingressos ainda `pending` (R10).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} ticketId
 * @param {boolean} approve
 * @returns {number} linhas alteradas (0 se o ingresso ja nao estava pendente)
 */
function resolveTicket(db, ticketId, approve) {
  const status = approve ? 'confirmed' : 'declined';
  const result = db
    .prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ? AND status = 'pending'")
    .run(status, new Date().toISOString(), ticketId);
  return Number(result.changes);
}

/**
 * Cria o gateway simulado.
 * @param {{db: import('node:sqlite').DatabaseSync, scale?: number, random?: () => number}} opts
 *   scale multiplica os atrasos (1 em producao; menor em testes).
 * @returns {{submit: (ticketId: number, last4: string) => {delayMs: number}}}
 */
function createGateway({ db, scale = 1, random = Math.random }) {
  return {
    submit(ticketId, last4) {
      const rule = decide(last4);
      const baseMs = rule.minMs + random() * (rule.maxMs - rule.minMs);
      const delayMs = Math.round(baseMs * scale);
      setTimeout(() => {
        resolveTicket(db, ticketId, rule.approve);
      }, delayMs);
      return { delayMs };
    },
  };
}

/**
 * Reagenda ingressos pendentes ao subir o servidor (timers nao sobrevivem a reinicio).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{submit: (ticketId: number, last4: string) => unknown}} gateway
 * @returns {number} quantidade reagendada
 */
function resumePending(db, gateway) {
  const rows = /** @type {Array<{id: number, card_last4: string}>} */ (
    db.prepare("SELECT id, card_last4 FROM tickets WHERE status = 'pending'").all()
  );
  for (const row of rows) {
    gateway.submit(Number(row.id), row.card_last4);
  }
  return rows.length;
}

module.exports = { validateCardNumber, decide, resolveTicket, createGateway, resumePending, RULES };

/** @typedef {typeof RULES[string]} _RuleType */
