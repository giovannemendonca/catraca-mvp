'use strict';

const express = require('express');
const { loadUser, requireRole } = require('./auth');
const { authRouter } = require('./routes/auth');
const { layout } = require('./views');

/**
 * Cria a aplicacao Express. Recebe o banco e a configuracao por injecao, para testes.
 * @param {{db: import('node:sqlite').DatabaseSync, config: {partnerApiKey: string}}} deps
 * @returns {import('express').Express}
 */
function createApp(deps) {
  const app = express();
  app.locals.db = deps.db;
  app.locals.config = deps.config;

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(loadUser);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/', (_req, res) => {
    res.type('html').send(
      layout({ title: 'Vitrine', user: res.locals.user, body: '<p>Vitrine em construção.</p>' })
    );
  });

  app.use(authRouter());

  // Area do organizador: visitante vai ao login, participante recebe 403.
  app.get('/org', requireRole('organizer'), (_req, res) => {
    res.type('html').send(
      layout({ title: 'Meus eventos', user: res.locals.user, body: '<p>Nenhum evento ainda.</p>' })
    );
  });

  app.use((_req, res) => {
    res.status(404).type('text').send('Nao encontrado');
  });

  return app;
}

module.exports = { createApp };
