# F01 Base do projeto e harness

Provê: app Express em processo único, schema SQLite (`node:sqlite`), seed idempotente de organizadores A e B e de um participante, scripts `npm test`, `npm start`, `npm run seed`, `docker compose up -d --build` e `docker compose down`, AGENTS.md e README.
Consome: nada.
Regras citadas: R02 (rota pública da vitrine existe), R07 (base do banco com `BEGIN IMMEDIATE` a ser usada pelas features seguintes), R09 e R13 (usuários da seed), R10 (constraint de status).

Critérios de aceite:
- A01.1: subida com Docker responde 200 em `/` na porta 3000.
- A01.2: `npm test` passa e inclui teste de esquema.
- A01.3: seed cria três usuários e é idempotente.
- A01.4: derrubada encerra o container.
