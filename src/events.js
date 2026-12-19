'use strict';

/**
 * Regras de evento do organizador (R01, R02, R03, R05).
 * Datas informadas no horario de Fortaleza (UTC-3, sem horario de verao) e guardadas em ISO UTC.
 */

const LOCAL_OFFSET = '-03:00';

/**
 * Converte valor de datetime-local (YYYY-MM-DDTHH:mm) em Date, no fuso de Fortaleza.
 * @param {string} value
 * @returns {Date | null}
 */
function parseLocalDateTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00${LOCAL_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Converte preco em reais ("25", "25.5", "25,50") em centavos inteiros.
 * @param {string} raw
 * @returns {number | null} centavos, ou null se invalido ou <= 0
 */
function parsePriceCents(raw) {
  const text = String(raw || '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents > 0 ? cents : null;
}

/**
 * Valida e normaliza o corpo do formulario de evento.
 * @param {Record<string, unknown>} body
 * @param {Date} now
 * @returns {{ok: true, value: {name:string, location:string, startsAt:string, capacity:number, priceCents:number}} | {ok: false, error:string}}
 */
function parseEventInput(body, now) {
  const name = String(body.name || '').trim();
  const location = String(body.location || '').trim();
  if (!name) return { ok: false, error: 'Informe o nome do evento.' };
  if (!location) return { ok: false, error: 'Informe o local.' };

  const startsAtDate = parseLocalDateTime(String(body.startsAt || ''));
  if (!startsAtDate) return { ok: false, error: 'Data e hora de início inválidas.' };
  if (startsAtDate.getTime() <= now.getTime()) {
    return { ok: false, error: 'A data de início precisa estar no futuro.' };
  }

  const capacityText = String(body.capacity || '').trim();
  if (!/^\d+$/.test(capacityText) || Number(capacityText) < 1) {
    return { ok: false, error: 'A lotação precisa ser um inteiro maior ou igual a 1.' };
  }

  const priceCents = parsePriceCents(String(body.price || ''));
  if (priceCents === null) return { ok: false, error: 'O preço precisa ser maior que zero.' };

  return {
    ok: true,
    value: {
      name,
      location,
      startsAt: startsAtDate.toISOString(),
      capacity: Number(capacityText),
      priceCents,
    },
  };
}

/**
 * Vagas ocupadas = pendentes + confirmados (R05).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} eventId
 * @returns {number}
 */
function occupiedCount(db, eventId) {
  const row = /** @type {{n: number | bigint}} */ (
    db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE event_id = ? AND status IN ('pending', 'confirmed')").get(eventId)
  );
  return Number(row.n);
}

/**
 * Cria evento em rascunho.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} ownerId
 * @param {{name:string, location:string, startsAt:string, capacity:number, priceCents:number}} input
 * @param {Date} now
 * @returns {number} id do evento
 */
function createEvent(db, ownerId, input, now) {
  const stamp = now.toISOString();
  const result = db
    .prepare(
      "INSERT INTO events (owner_id, name, location, starts_at, capacity, price_cents, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?)"
    )
    .run(ownerId, input.name, input.location, input.startsAt, input.capacity, input.priceCents, stamp, stamp);
  return Number(result.lastInsertRowid);
}

/**
 * Lista somente os eventos do organizador.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} ownerId
 * @returns {Array<any>}
 */
function listOwnEvents(db, ownerId) {
  return db.prepare('SELECT * FROM events WHERE owner_id = ? ORDER BY starts_at').all(ownerId);
}

/**
 * Busca evento do proprio organizador. Evento de outro dono retorna undefined (vira 404).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} ownerId
 * @param {number} eventId
 * @returns {any | undefined}
 */
function getOwnEvent(db, ownerId, eventId) {
  return db.prepare('SELECT * FROM events WHERE id = ? AND owner_id = ?').get(eventId, ownerId) || undefined;
}

/**
 * Edita evento. Regras: cancelado nao edita (R12), lotacao nao abaixo das ocupadas (R03), data futura (R01).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {any} event linha atual
 * @param {{name:string, location:string, startsAt:string, capacity:number, priceCents:number}} input
 * @param {Date} now
 * @returns {{ok: true} | {ok: false, error: string}}
 */
function updateEvent(db, event, input, now) {
  if (event.status === 'cancelled') return { ok: false, error: 'Evento cancelado não pode ser editado.' };
  if (new Date(input.startsAt).getTime() <= now.getTime()) {
    return { ok: false, error: 'A data de início precisa estar no futuro.' };
  }
  const occupied = occupiedCount(db, Number(event.id));
  if (input.capacity < occupied) {
    return { ok: false, error: `A lotação não pode ficar abaixo das ${occupied} vagas ocupadas.` };
  }
  db.prepare(
    'UPDATE events SET name = ?, location = ?, starts_at = ?, capacity = ?, price_cents = ?, updated_at = ? WHERE id = ?'
  ).run(input.name, input.location, input.startsAt, input.capacity, input.priceCents, now.toISOString(), event.id);
  return { ok: true };
}

/**
 * Publica um rascunho com data futura (R02).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {any} event
 * @param {Date} now
 * @returns {{ok: true} | {ok: false, error: string}}
 */
function publishEvent(db, event, now) {
  if (event.status !== 'draft') return { ok: false, error: 'Só rascunhos podem ser publicados.' };
  if (new Date(event.starts_at).getTime() <= now.getTime()) {
    return { ok: false, error: 'A data de início já passou; edite o evento antes de publicar.' };
  }
  db.prepare("UPDATE events SET status = 'published', updated_at = ? WHERE id = ?").run(now.toISOString(), event.id);
  return { ok: true };
}

module.exports = {
  parseEventInput,
  parsePriceCents,
  parseLocalDateTime,
  occupiedCount,
  createEvent,
  listOwnEvents,
  getOwnEvent,
  updateEvent,
  publishEvent,
};
