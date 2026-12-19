'use strict';

const path = require('node:path');

/**
 * Configuracao lida do ambiente, com padroes para desenvolvimento local.
 * @returns {{port:number, dbPath:string, partnerApiKey:string}}
 */
function loadConfig() {
  return {
    port: Number(process.env.PORT || 3000),
    dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'catraca.sqlite'),
    partnerApiKey: process.env.PARTNER_API_KEY || 'chave-parceiro-dev-catraca',
  };
}

module.exports = { loadConfig };
