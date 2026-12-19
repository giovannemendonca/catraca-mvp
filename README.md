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

- PRD: `docs/prd.md` (regras R01 a R13, features, waves, critérios, fora de escopo)
- Features (spec, plano, contrato): `docs/features/F01` a `docs/features/F08`
- Estado: `docs/state.json` (status por feature e relatório mais recente)
- Relatórios de avaliação: `docs/evaluations/`
- Fluxo do avaliador: `docs/fluxo-avaliador.md`
- Guia do agente: `AGENTS.md`

## Waves e pull requests

| Wave | Features | Integração |
|------|----------|------------|
| W1 | F01 | commit direto na `main` (`5276781`) |
| W2 (paralela) | F02, F03 | PR #1 (F02) e PR #2 (F03), worktrees separados |
| W3 | F04 | PR #3 |
| W4 | F05 | PR #4 |
| W5 (paralela) | F06, F07, F08 | PR #5 (F06), PR #6 (F07), PR #7 (F08, em reavaliação) |

Links: https://github.com/giovannemendonca/catraca-mvp/pull/1 a /pull/7.

## Decisões

- **Stack**: Node 22 LTS e Express. Banco com `node:sqlite` embutido, sem compilação nativa, o que evita build de addon no Docker. Processo único atende web e API.
- **R07 sob concorrência**: a compra roda em `BEGIN IMMEDIATE`. Dentro da transação, confere-se o evento, conta-se as vagas ocupadas (pendentes + confirmados) e insere-se o ingresso `pending`. Só depois do `COMMIT` o gateway é acionado. Como o SQLite com `BEGIN IMMEDIATE` adquire o lock de escrita antes da leitura, duas compras não leem a mesma vaga. A rajada de 30 compras com lotação 5 foi verificada: exatamente 5 × 202 e 25 × 409.
- **Gateway assíncrono**: `submit` agenda um `setTimeout` com atraso sorteado na faixa da tabela R08 e retorna imediatamente. Quem resolve é `resolveTicket`, que só altera ingressos ainda `pending`. Por isso um cancelamento (que muda pendentes para `cancelled`) congela o status mesmo que o gateway responda depois. Na subida, `resumePending` reagenda os pendentes, já que timers não sobrevivem a reinício. O número completo do cartão nunca é guardado, só os 4 últimos dígitos.
- **Avaliação isolada**: cada feature foi avaliada por um subagente novo, de contexto vazio, que não escreveu o código. Ele recebe apenas o contrato, a spec e a PRD, roda os comandos com porta e banco próprios e registra um relatório com hash do commit, data, ferramenta e modelo. O relatório é commitado e não é alterado depois.
- **Datas**: formulário em horário de Fortaleza (UTC-3, sem horário de verão), gravado em ISO UTC.

## Status de verificação

Resultado de cada passo do fluxo do avaliador em `docs/fluxo-avaliador.md`. Itens não verificados e o motivo estão registrados lá.

Limitação principal: no WSL Ubuntu deste ambiente o DNS configurado (`10.20.1.18/.19`) não resolve, então `docker compose up --build` não consegue baixar a imagem `node:22-bookworm-slim`. Os gates e os testes foram rodados no Windows com Node 22.23.2.

## Regras de entrega

- Commits na `main` com gates passando (`npm test`).
- Cada feature tem spec, plano e contrato antes do código.
- Avaliação independente por subagente novo, com relatório commitado e imutável.
- Reprovado volta para correção e nova avaliação.
- Push feito pelo git do Windows (o WSL não resolve github.com neste ambiente).

## Limitações conhecidas

- Sessões sem expiração e sem proteção CSRF além do `SameSite=Lax`.
- Cancelamento verifica o status antes do `BEGIN IMMEDIATE` (`src/cancel.js`); corrida entre dois cancelamentos simultâneos não foi testada.
