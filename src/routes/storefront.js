'use strict';

const express = require('express');
const { requireRole } = require('../auth');
const { esc, layout } = require('../views');
const { occupiedCount } = require('../events');
const { purchaseTicket } = require('../tickets');

/**
 * Formata valor em centavos para reais.
 * @param {number} cents
 * @returns {string}
 */
function reais(cents) {
  return `R$ ${(Number(cents) / 100).toFixed(2).replace('.', ',')}`;
}

/**
 * Disponibilidade: lotacao - ocupadas (R05). Evento nao publicado/cancelado tem 0.
 * @param {any} event
 * @param {import('node:sqlite').DatabaseSync} db
 * @returns {number}
 */
function availableSeats(event, db) {
  if (event.status !== 'published') return 0;
  return Math.max(0, Number(event.capacity) - occupiedCount(db, Number(event.id)));
}

/**
 * Router publico (vitrine), do participante (compra e Meus ingressos).
 * @returns {import('express').Router}
 */
function storefrontRouter() {
  const router = express.Router();

  router.get('/', (req, res) => {
    const db = req.app.locals.db;
    const list = /** @type {any[]} */ (
      db.prepare("SELECT * FROM events WHERE status = 'published' ORDER BY starts_at").all()
    );
    const items = list
      .map((e) => {
        const seats = availableSeats(e, db);
        const availability = seats > 0 ? `${seats} vagas` : '<strong>Ingressos esgotados</strong>';
        return `<li><a href="/events/${e.id}">${esc(e.name)}</a> · ${esc(e.location)} · ${reais(e.price_cents)} · ${availability}</li>`;
      })
      .join('');
    const body = list.length ? `<ul>${items}</ul>` : '<p>Nenhum evento disponível.</p>';
    res.type('html').send(layout({ title: 'Vitrine', user: res.locals.user, body }));
  });

  router.get('/events/:id', (req, res) => {
    const db = req.app.locals.db;
    const event = /** @type {any} */ (db.prepare("SELECT * FROM events WHERE id = ? AND status = 'published'").get(Number(req.params.id)));
    if (!event) {
      res.status(404).type('text').send('Evento não encontrado');
      return;
    }
    const seats = availableSeats(event, db);
    let action;
    if (seats <= 0) {
      action = '<p><strong>Ingressos esgotados</strong></p>';
    } else if (res.locals.user && res.locals.user.role === 'participant') {
      action =
        `<form method="post" action="/events/${event.id}/buy">` +
        '<p><label>Número do cartão (16 dígitos) <input name="cardNumber" inputmode="numeric" required></label></p>' +
        '<button type="submit">Comprar</button></form>';
    } else {
      action = '<p><a href="/login">Entre como participante para comprar</a></p>';
    }
    const body =
      `<p>${esc(event.location)} · ${reais(event.price_cents)} · ${seats} vagas</p>` + action;
    res.type('html').send(layout({ title: event.name, user: res.locals.user, body }));
  });

  router.post('/events/:id/buy', requireRole('participant'), (req, res) => {
    const db = req.app.locals.db;
    const result = purchaseTicket(
      { db, gateway: req.app.locals.gateway },
      { eventId: Number(req.params.id), userId: res.locals.user.id, cardNumber: req.body.cardNumber }
    );
    if (!result.ok) {
      const messages = {
        invalid_card: 'Cartão inválido: informe 16 dígitos.',
        event_not_available: 'Evento indisponível para compra.',
        sold_out: 'Ingressos esgotados.',
      };
      const status = result.error === 'sold_out' ? 409 : result.error === 'event_not_available' ? 404 : 422;
      res.status(status).type('html').send(
        layout({ title: 'Compra', user: res.locals.user, body: `<p role="alert">${esc(messages[result.error])}</p>` })
      );
      return;
    }
    res.status(202).type('html').send(
      layout({
        title: 'Compra recebida',
        user: res.locals.user,
        body:
          `<p>Pagamento em processamento. Código do ingresso: <strong>${esc(result.code)}</strong></p>` +
          '<p><a href="/meus-ingressos">Ver meus ingressos</a></p>',
      })
    );
  });

  router.get('/meus-ingressos', requireRole('participant'), (req, res) => {
    const rows = /** @type {any[]} */ (
      req.app.locals.db
        .prepare(
          'SELECT t.code, t.status, e.name FROM tickets t JOIN events e ON e.id = t.event_id WHERE t.user_id = ? ORDER BY t.id DESC'
        )
        .all(res.locals.user.id)
    );
    const body = rows.length
      ? '<table><thead><tr><th>Evento</th><th>Status</th><th>Código</th></tr></thead><tbody>' +
        rows.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.status)}</td><td>${esc(r.code)}</td></tr>`).join('') +
        '</tbody></table>'
      : '<p>Você ainda não tem ingressos.</p>';
    res.type('html').send(layout({ title: 'Meus ingressos', user: res.locals.user, body }));
  });

  return router;
}

module.exports = { storefrontRouter };
