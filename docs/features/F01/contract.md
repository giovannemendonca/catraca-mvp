# F01 Contrato de avaliação

Pré-requisitos: Node 22 LTS, npm; para os itens de Docker, WSL Ubuntu com Docker e Compose v2 e acesso ao registry para baixar `node:22-bookworm-slim`.

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm ci && npm test` na raiz | Sai com código 0; lint, typecheck e testes passam. (A01.2) |
| C02 | `node -e` com `openDatabase(':memory:')` + `seed` duas vezes | Primeira chamada retorna 3, segunda retorna 0, e há 2 organizadores e 1 participante. (A01.3) |
| C03 | `docker compose up -d --build` e depois `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` | Código 200. (A01.1) |
| C04 | `curl -s http://localhost:3000/health` | Corpo `{"status":"ok"}`. (A01.1) |
| C05 | `docker compose down` e depois `curl` em `localhost:3000` | Container removido; `curl` falha (conexão recusada). (A01.4) |
| C06 | Leitura de `src/db.js` | Tabela `tickets` tem CHECK de status com os 5 valores de R10. (R10) |
| C07 | Leitura de `AGENTS.md` e `README.md` | Comandos de subida, derrubada, gates e seed presentes. (harness) |
