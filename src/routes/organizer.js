'use strict';

const express = require('express');
const { requireRole } = require('../auth');
const { esc, layout } = require('../views');
const events = require('../events');
const { cancelEvent } = require('../cancel');
const { eventPanel } = require('../panel');
const { checkIn } = require('../checkin');

/**
 * Formulario de cancelamento (irreversivel, R12).
 * @param {number} id
 * @returns {string}
 */
function cancelForm(id) {
  return (
    `<form method="post" action="/org/events/${id}/cancel" onsubmit="return confirm('Cancelar o evento? Esta ação é irreversível.')">` +
    '<button type="submit">Cancelar evento</button></form>'
  );
}

/**
 * Painel de gestao em HTML (R13).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {any} event
 * @returns {string}
 */
function panelHtml(db, event) {
  const p = eventPanel(db, event);
  const reais = `R$ ${(p.revenueCents / 100).toFixed(2).replace('.', ',')}`;
  return (
    '<h2>Painel</h2><ul>' +
    `<li>Confirmados: ${p.confirmed}</li>` +
    `<li>Pendentes: ${p.pending}</li>` +
    `<li>Check-ins: ${p.checkins}</li>` +
    `<li>Vagas disponíveis: ${p.available}</li>` +
    `<li>Receita: ${reais}</li>` +
    `<li>Estornados: ${p.refunded}</li></ul>`
  );
}

/**
 * Formata data de Fortaleza para exibicao.
 * @param {string} iso
 * @returns {string}
 */
function formatWhen(iso) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' });
}

/**
 * Valor de datetime-local (Fortaleza) a partir de ISO.
 * @param {string} iso
 * @returns {string}
 */
function toLocalInput(iso) {
  const local = new Date(new Date(iso).getTime() - 3 * 3600 * 1000);
  return local.toISOString().slice(0, 16);
}

const STATUS_LABEL = { draft: 'Rascunho', published: 'Publicado', cancelled: 'Cancelado' };

/**
 * Formulario de evento (criacao e edicao).
 * @param {{action: string, values: any, error?: string | null}} opts
 * @returns {string}
 */
function eventForm({ action, values, error }) {
  const price = values.price_cents != null ? (Number(values.price_cents) / 100).toFixed(2).replace('.', ',') : values.price || '';
  return (
    `<form method="post" action="${esc(action)}">` +
    `<p><label>Nome <input name="name" value="${esc(values.name || '')}" required></label></p>` +
    `<p><label>Local <input name="location" value="${esc(values.location || '')}" required></label></p>` +
    `<p><label>Início (horário de Fortaleza) <input name="startsAt" type="datetime-local" value="${esc(values.startsAtLocal || '')}" required></label></p>` +
    `<p><label>Lotação <input name="capacity" type="number" min="1" step="1" value="${esc(values.capacity || '')}" required></label></p>` +
    `<p><label>Preço (R$) <input name="price" value="${esc(price)}" required></label></p>` +
    (error ? `<p role="alert">${esc(error)}</p>` : '') +
    '<button type="submit">Salvar</button></form>'
  );
}

/**
 * Router de /org. Todas as rotas exigem papel organizador; eventos de outro dono viram 404.
 * @returns {import('express').Router}
 */
function organizerRouter() {
  const router = express.Router();
  router.use(requireRole('organizer'));

  router.get('/', (req, res) => {
    const list = events.listOwnEvents(req.app.locals.db, res.locals.user.id);
    const rows = list
      .map(
        (e) =>
          `<tr><td><a href="/org/events/${e.id}">${esc(e.name)}</a></td><td>${esc(formatWhen(e.starts_at))}</td>` +
          `<td>${esc(STATUS_LABEL[e.status])}</td><td>${e.capacity}</td></tr>`
      )
      .join('');
    const body =
      '<p><a href="/org/events/new">Criar evento</a></p>' +
      (list.length
        ? `<table><thead><tr><th>Evento</th><th>Início</th><th>Status</th><th>Lotação</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<p>Nenhum evento ainda.</p>');
    res.type('html').send(layout({ title: 'Meus eventos', user: res.locals.user, body }));
  });

  router.get('/events/new', (req, res) => {
    res.type('html').send(
      layout({
        title: 'Novo evento',
        user: res.locals.user,
        body: eventForm({ action: '/org/events', values: {} }),
      })
    );
  });

  router.post('/events', (req, res) => {
    const parsed = events.parseEventInput(req.body, new Date());
    if (!parsed.ok) {
      res.status(422).type('html').send(
        layout({
          title: 'Novo evento',
          user: res.locals.user,
          body: eventForm({ action: '/org/events', values: { ...req.body }, error: parsed.error }),
        })
      );
      return;
    }
    const id = events.createEvent(req.app.locals.db, res.locals.user.id, parsed.value, new Date());
    res.redirect(302, `/org/events/${id}`);
  });

  /**
   * Carrega evento do organizador ou responde 404.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {any | undefined}
   */
  function loadOwn(req, res) {
    const event = events.getOwnEvent(req.app.locals.db, res.locals.user.id, Number(req.params.id));
    if (!event) {
      res.status(404).type('text').send('Evento não encontrado');
      return undefined;
    }
    return event;
  }

  router.get('/events/:id', (req, res) => {
    const event = loadOwn(req, res);
    if (!event) return;
    const actions =
      event.status === 'draft'
        ? '<form method="post" action="/org/events/' + event.id + '/publish"><button type="submit">Publicar</button></form>'
        : '';
    const body =
      `<p>Status: <strong>${esc(STATUS_LABEL[event.status])}</strong> · Início: ${esc(formatWhen(event.starts_at))}</p>` +
      actions +
      (event.status === 'published' ? cancelForm(event.id) : '') +
      panelHtml(req.app.locals.db, event) +
      '<h2>Check-in</h2>' +
      `<form method="post" action="/org/events/${event.id}/checkin"><p><label>Código do ingresso <input name="code" required></label></p><button type="submit">Validar</button></form>` +
      '<h2>Dados do evento</h2>' +
      eventForm({
        action: `/org/events/${event.id}`,
        values: { ...event, startsAtLocal: toLocalInput(event.starts_at) },
      });
    res.type('html').send(layout({ title: event.name, user: res.locals.user, body }));
  });

  router.post('/events/:id', (req, res) => {
    const event = loadOwn(req, res);
    if (!event) return;
    const parsed = events.parseEventInput(req.body, new Date());
    if (!parsed.ok) {
      res.status(422).type('html').send(
        layout({
          title: event.name,
          user: res.locals.user,
          body: eventForm({ action: `/org/events/${event.id}`, values: { ...req.body, id: event.id }, error: parsed.error }),
        })
      );
      return;
    }
    const result = events.updateEvent(req.app.locals.db, event, parsed.value, new Date());
    if (!result.ok) {
      res.status(422).type('html').send(
        layout({
          title: event.name,
          user: res.locals.user,
          body: eventForm({ action: `/org/events/${event.id}`, values: { ...req.body }, error: result.error }),
        })
      );
      return;
    }
    res.redirect(302, `/org/events/${event.id}`);
  });

  router.post('/events/:id/publish', (req, res) => {
    const event = loadOwn(req, res);
    if (!event) return;
    const result = events.publishEvent(req.app.locals.db, event, new Date());
    if (!result.ok) {
      res.status(422).type('text').send(result.error);
      return;
    }
    res.redirect(302, `/org/events/${event.id}`);
  });

  router.post('/events/:id/cancel', (req, res) => {
    const event = loadOwn(req, res);
    if (!event) return;
    const result = cancelEvent(req.app.locals.db, event, new Date());
    if (!result.ok) {
      res.status(422).type('text').send(result.error);
      return;
    }
    res.redirect(302, `/org/events/${event.id}`);
  });

  router.post('/events/:id/checkin', (req, res) => {
    const event = loadOwn(req, res);
    if (!event) return;
    const result = checkIn(req.app.locals.db, event, req.body.code);
    const body =
      `<p><strong>${esc(result.message)}</strong></p>` +
      `<p><a href="/org/events/${event.id}">Voltar à gestão</a></p>`;
    res.status(result.ok ? 200 : 422).type('html').send(layout({ title: 'Check-in', user: res.locals.user, body }));
  });

  return router;
}

module.exports = { organizerRouter };
