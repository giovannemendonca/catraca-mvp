# F01 Plano

1. `src/config.js`: porta, caminho do banco e chave de parceiro vindos do ambiente.
2. `src/db.js`: abre o SQLite com WAL, `foreign_keys` e `busy_timeout`; aplica o esquema (users, sessions, events, tickets).
3. `src/seed.js`: insere organizador A, organizador B e participante por `INSERT OR IGNORE` pelo e-mail; senhas com scrypt.
4. `src/app.js` e `src/server.js`: Express com `/health` e `/` (placeholder da vitrine).
5. Harness: `package.json` (scripts), `eslint.config.js`, `tsconfig.json`, `Dockerfile` (Node 22 LTS), `docker-compose.yml` (porta 3000, volume de dados), `.gitattributes` (LF).
6. Testes em `tests/f01-base.test.js`.
7. Documentação: AGENTS.md, README, `docs/state.json`.
