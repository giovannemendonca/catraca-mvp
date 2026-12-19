# AGENTS.md

Guia para agentes que trabalham neste repositório.

## Comandos

- Instalar: `npm ci`
- Subir (web e API na porta 3000): `docker compose up -d --build`
- Derrubar (encerra tudo): `docker compose down`
- Gates (lint, typecheck, testes): `npm test`
- Seed (idempotente): `npm run seed`
- Rodar sem Docker: `npm start`

## Regras

1. A especificação está em `docs/prd.md` (R01 a R13). Toda mudança de comportamento cita a regra.
2. Cada feature tem `docs/features/<ID>/{spec,plan,contract}.md`. Mudança de feature atualiza o contrato antes do código.
3. Avaliação é feita por subagente novo, de contexto vazio, que não implementou a feature. O relatório vai em `docs/evaluations/` e não é alterado depois de commitado.
4. Estado em `docs/state.json`: status por feature e caminho do relatório mais recente.
5. Não usar chave de API real. O gateway é simulado.
6. Não alterar configuração global do Git, permissões ou CLAUDE.md.
7. `main` deve passar em `npm test` e na subida com Docker.

## Mapa de artefatos

- `docs/prd.md`: PRD, regras, features, waves, critérios, fora de escopo.
- `docs/features/F0X/`: spec, plano e contrato por feature.
- `docs/evaluations/`: relatórios de avaliação independente.
- `docs/state.json`: estado das features.
- `docs/fluxo-avaliador.md`: resultado dos passos do fluxo do avaliador.
- `src/`: código do app. `tests/`: testes automatizados.
- `Dockerfile`, `docker-compose.yml`: execução.
