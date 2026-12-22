'use strict';

const crypto = require('node:crypto');
const express = require('express');
const { occupiedCount } = require('../events');
const { purchaseTicket } = require('../tickets');
const { validateCardNumber } = require('../gateway');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Exige X-Api-Key valida (contrato fixo: 401 {"error":"unauthorized"}).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function requirePartnerKey(req, res, next) {
  const expected = Buffer.from(String(req.app.locals.config.partnerApiKey));
  const given = Buffer.from(String(req.get('x-api-key') || ''));
  const ok = given.length === expected.length && crypto.timingSafeEqual(given, expected);
  if (!ok) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  next();
}

/**
 * Garante um usuario participante para o e-mail do comprador. Conta sem senha (nao loga pela web).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {string} email
 * @returns {number} id do usuario
 */
function ensureBuyer(db, email) {
  const existing = /** @type {any} */ (db.prepare('SELECT id FROM users WHERE email = ?').get(email));
  if (existing) return Number(existing.id);
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(email.split('@')[0], email, 'sem-senha-api', 'participant', new Date().toISOString());
  return Number(result.lastInsertRowid);
}

/**
 * Router da API de parceiros, montado em /api/partner.
 * @returns {import('express').Router}
 */
function partnerRouter() {
  const router = express.Router();
  router.use(requirePartnerKey);

  router.get('/events', (req, res) => {
    const db = req.app.locals.db;
    const rows = /** @type {any[]} */ (
      db.prepare("SELECT * FROM events WHERE status = 'published' ORDER BY starts_at").all()
    );
    res.json(
      rows.map((e) => ({
        id: String(e.id),
        name: e.name,
        startsAt: e.starts_at,
        priceCents: Number(e.price_cents),
        availableSeats: Math.max(0, Number(e.capacity) - occupiedCount(db, Number(e.id))),
      }))
    );
  });

  router.post('/events/:eventId/purchases', (req, res) => {
    const db = req.app.locals.db;
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const buyerEmail = typeof body.buyerEmail === 'string' ? body.buyerEmail.trim().toLowerCase() : '';
    const card = validateCardNumber(body.cardNumber);
    if (!EMAIL_RE.test(buyerEmail) || !card.ok) {
      res.status(422).json({ error: 'invalid_request' });
      return;
    }
    const eventId = Number(req.params.eventId);
    const event = /** @type {any} */ (db.prepare("SELECT status FROM events WHERE id = ?").get(eventId));
    if (!event || event.status !== 'published') {
      res.status(404).json({ error: 'event_not_available' });
      return;
    }
    const userId = ensureBuyer(db, buyerEmail);
    const result = purchaseTicket({ db, gateway: req.app.locals.gateway }, { eventId, userId, cardNumber: body.cardNumber });
    if (!result.ok) {
      if (result.error === 'sold_out') res.status(409).json({ error: 'sold_out' });
      else if (result.error === 'invalid_card') res.status(422).json({ error: 'invalid_request' });
      else res.status(404).json({ error: 'event_not_available' });
      return;
    }
    res.status(202).json({ ticketId: String(result.ticketId), code: result.code, status: 'pending' });
  });

  router.get('/tickets/:ticketId', (req, res) => {
    const ticket = /** @type {any} */ (
      req.app.locals.db.prepare('SELECT * FROM tickets WHERE id = ?').get(Number(req.params.ticketId))
    );
    if (!ticket) {
      res.status(404).json({ error: 'ticket_not_found' });
      return;
    }
    res.json({
      ticketId: String(ticket.id),
      code: ticket.code,
      eventId: String(ticket.event_id),
      status: ticket.status,
      checkedIn: Number(ticket.checked_in) === 1,
    });
  });

  return router;
}

/**
 * Converte JSON malformado em 422 invalid_request (contrato). Deve ser montado depois do router de parceiros,
 * porque o erro de parse do express.json() acontece antes dele.
 * @param {unknown} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function partnerJsonErrors(err, req, res, next) {
  const e = /** @type {any} */ (err);
  if (req.path.startsWith('/api/partner') && e && e.type === 'entity.parse.failed') {
    res.status(422).json({ error: 'invalid_request' });
    return;
  }
  next(err);
}

module.exports = { partnerRouter, partnerJsonErrors };
