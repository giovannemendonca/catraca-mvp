# catraca-mvp

Catraca: MVP de venda de ingressos construído em modo agente (desafio 8 do MBA IA Full Cycle).

Stack: Node.js 22 LTS, Express, SQLite via `node:sqlite` (embutido no Node, sem compilação nativa), processo único.

## Como rodar

### Pré-requisitos

- Node.js 22 LTS e npm (para gates e testes locais).
- Docker e Docker Compose v2 (para subir o app). No Windows, rodar no WSL Ubuntu.

### Subir

```sh
docker compose up -d --build
```

### Derrubar

```sh
docker compose down
```

### Gates (lint, typecheck e testes)

```sh
npm ci
npm test
```

### Seed (idempotente)

Roda automaticamente na subida do container. Localmente: `npm run seed`.

### Endereços

- `$WEB` = `http://localhost:3000` (vitrine e áreas web)
- `$API` = `http://localhost:3000/api` (API de parceiros)

### Credenciais da seed

| Papel | E-mail | Senha |
|-------|--------|-------|
| Organizador A | `organizador.a@catraca.test` | `senha-org-a-123` |
| Organizador B | `organizador.b@catraca.test` | `senha-org-b-123` |
| Participante | `participante@catraca.test` | `senha-part-123` |

Chave de parceiro (header `X-Api-Key`): `chave-parceiro-dev-catraca` (sobrescrevível pela variável `PARTNER_API_KEY`).

Senhas e chave são de desenvolvimento, não de produção.

## Mapa de artefatos

- PRD: `docs/prd.md`
- Features (spec, plano, contrato): `docs/features/F01` a `docs/features/F08`
- Estado: `docs/state.json`
- Relatórios de avaliação: `docs/evaluations/`
- Fluxo do avaliador: `docs/fluxo-avaliador.md`
- Guia do agente: `AGENTS.md`
- Pull requests da wave: ver seção abaixo

## Status de verificação do ambiente

Ver `docs/fluxo-avaliador.md` para o resultado de cada passo.

## Regras de entrega

- Commits na `main` com gates passando.
- Cada feature tem spec, plano e contrato antes do código.
- Avaliação independente por subagente novo, com relatório commitado e imutável.
- Reprovado volta para correção e nova avaliação.
