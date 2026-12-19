'use strict';

const express = require('express');
const { loadUser } = require('./auth');
const { authRouter } = require('./routes/auth');
const { organizerRouter } = require('./routes/organizer');
const { partnerRouter, partnerJsonErrors } = require('./routes/partner');
const { storefrontRouter } = require('./routes/storefront');
const { createGateway } = require('./gateway');

/**
 * Cria a aplicacao Express. Recebe o banco e a configuracao por injecao, para testes.
 * @param {{db: import('node:sqlite').DatabaseSync, config: {partnerApiKey: string}, gateway?: {submit: (id: number, last4: string) => unknown}}} deps
 * @returns {import('express').Express}
 */
function createApp(deps) {
  const app = express();
  app.locals.db = deps.db;
  app.locals.config = deps.config;
  app.locals.gateway = deps.gateway || createGateway({ db: deps.db });

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(loadUser);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(storefrontRouter());
  app.use(authRouter());

  // Area do organizador: visitante vai ao login, participante recebe 403.
  app.use('/org', organizerRouter());

  // API de parceiros (contrato fixo, X-Api-Key obrigatorio).
  app.use('/api/partner', partnerRouter());
  app.use(partnerJsonErrors);

  app.use((_req, res) => {
    res.status(404).type('text').send('Nao encontrado');
  });

  return app;
}

module.exports = { createApp };
