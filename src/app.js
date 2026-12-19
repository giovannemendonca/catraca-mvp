'use strict';

const express = require('express');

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

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/', (_req, res) => {
    res.type('html').send(
      '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Catraca</title></head>' +
        '<body><h1>Catraca</h1><p>Vitrine em construcao.</p></body></html>'
    );
  });

  app.use((_req, res) => {
    res.status(404).type('text').send('Nao encontrado');
  });

  return app;
}

module.exports = { createApp };
