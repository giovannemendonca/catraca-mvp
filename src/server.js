'use strict';

const { loadConfig } = require('./config');
const { openDatabase } = require('./db');
const { createApp } = require('./app');
const { createGateway, resumePending } = require('./gateway');

/**
 * Sobe o servidor HTTP. Um unico processo atende web e API.
 * @returns {import('node:http').Server}
 */
function start() {
  const config = loadConfig();
  const db = openDatabase(config.dbPath);
  const gateway = createGateway({ db });
  const app = createApp({ db, config, gateway });
  const resumed = resumePending(db, gateway);
  if (resumed) console.log(`Reagendados ${resumed} pagamento(s) pendente(s).`);
  const server = app.listen(config.port, () => {
    console.log(`Catraca no ar em http://localhost:${config.port}`);
  });
  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

if (require.main === module) {
  start();
}

module.exports = { start };
