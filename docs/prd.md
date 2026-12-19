# PRD: Catraca (MVP de venda de ingressos)

Desafio 8 do MBA IA Full Cycle. Produto: plataforma web + API de parceiros para organizadores publicarem eventos e venderem ingressos com lotação controlada.

Stack: Node.js 22 LTS, Express, SQLite via `node:sqlite` (módulo embutido, sem compilação nativa), processo único.

## 1. Regras de negócio (R01 a R13)

- **R01 Eventos**: evento tem nome, data/hora de início, local, lotação (inteiro >= 1) e preço em reais (> 0). A data de início precisa estar no futuro na criação e na edição. Todo evento nasce em rascunho.
- **R02 Visibilidade**: só evento publicado e não cancelado aparece na vitrine e na API de parceiros e aceita compras.
- **R03 Edição**: a lotação não pode ficar abaixo das vagas ocupadas. Mudança de preço vale só para compras posteriores.
- **R04 Gestão**: cada evento tem página de gestão com URL própria, onde o organizador edita, publica, cancela, faz check-in e vê o painel.
- **R05 Vagas**: vagas ocupadas = pendentes + confirmados. Disponíveis = lotação − ocupadas. Em evento cancelado, disponíveis = 0.
- **R06 Compra**: compra de um ingresso nasce `pending`, ocupa vaga e responde sem esperar o gateway. Sem vaga, a vitrine mostra "Ingressos esgotados" e a API responde 409 `sold_out`.
- **R07 Lotação sob concorrência**: nunca se passa da lotação. Compra e contagem de vagas ocorrem na mesma transação `BEGIN IMMEDIATE`.
- **R08 Gateway simulado**: o gateway decide pelos últimos 4 dígitos do cartão (16 dígitos; fora disso, compra rejeitada antes de criar ingresso). Final 0001 aprova em 2–5 s; 0002 recusa em 2–5 s; 0003 aprova em 30–40 s; 0004 recusa em 30–40 s; outro final recusa em 2–5 s. Aprovado → `confirmed`; recusado → `declined` e libera a vaga. A resposta do gateway é assíncrona.
- **R09 Conta e código**: participante cria conta (nome, e-mail, senha), entra, sai, compra e vê "Meus ingressos" com evento, status e código. Cada ingresso tem código único de 8 caracteres.
- **R10 Status**: pendente (`pending`), confirmado (`confirmed`), recusado (`declined`), cancelado (`cancelled`; pendente quando o evento é cancelado), estornado (`refunded`; confirmado quando o evento é cancelado). `checkedIn` é campo à parte.
- **R11 Check-in**: o organizador informa um código. A primeira condição verdadeira define a mensagem: código inexistente ou de outro evento → "Ingresso inválido para este evento"; evento cancelado → "Evento cancelado"; não confirmado → "Ingresso não confirmado"; já com check-in → "Ingresso já utilizado"; senão → "Entrada liberada" e marca o check-in.
- **R12 Cancelamento**: o organizador cancela evento publicado, em ação irreversível. O evento sai da vitrine e da API, não vende, não se edita nem se republica. Em até 10 s: confirmados → `refunded`, pendentes → `cancelled`. Resposta do gateway que chegue depois não altera esses status.
- **R13 Painel e acesso**: o painel de gestão mostra Confirmados (inclui os com check-in), Pendentes, Check-ins, Vagas disponíveis, Receita (soma do preço vigente na compra dos confirmados) e Estornados. A área de organizador só mostra e opera os próprios eventos, inclusive por URL direta (404 para evento de outro organizador). Participante acessando área de organizador recebe 403. Visitante é redirecionado ao login. Visitante vê a vitrine sem login.

## 2. Features

| ID | Feature | Provê | Consome |
|----|---------|-------|---------|
| F01 | Base do projeto e harness | app Express, schema SQLite, seed idempotente, scripts `up/down/test`, compose, AGENTS.md | — |
| F02 | Contas, sessão e papéis | cadastro/login/logout de participante, papéis organizador/participante, middleware de acesso | F01 (DB, seed) |
| F03 | Gateway simulado | módulo `gateway` com decisão por final do cartão e resposta assíncrona com atraso | F01 (tabela `tickets`) |
| F04 | Eventos do organizador | CRUD de evento, rascunho/publicação, regras de lotação e preço, página de gestão, isolamento por dono | F02 (sessão, papéis) |
| F05 | Vitrine e compra | vitrine pública, página do evento, compra transacional (R07), "Meus ingressos" | F03 (gateway), F04 (eventos publicados), F02 (conta) |
| F06 | Check-in e painel | check-in com 5 mensagens, painel com 6 indicadores | F05 (ingressos) |
| F07 | Cancelamento de evento | cancelamento irreversível, transição de status em até 10 s, congelamento | F05 (ingressos, gateway) |
| F08 | API de parceiros | três rotas com `X-Api-Key`, contrato fixo, mesma regra de compra da vitrine | F05 (compra), F04 (eventos) |

## 3. Grafo de dependências

```
F01 ──┬── F02 ──── F04 ──┬── F05 ──┬── F06
      │                  │         ├── F07
      └── F03 ───────────┘         └── F08
```

Arestas: F02→F04; F03→F05; F04→F05; F05→F06; F05→F07; F05→F08 (F03 e F04 também alimentam F05).

## 4. Waves

- **W1**: F01.
- **W2 (paralela, 2 features)**: F02 e F03, cada uma em branch e worktree próprios, integradas por PR.
- **W3**: F04.
- **W4**: F05.
- **W5 (paralela, 3 features)**: F06, F07 e F08, cada uma em branch e worktree próprios, integradas por PR.

## 5. Critérios de aceite por feature

Cada critério cita a regra que cobre.

**F01 Base e harness**
- A01.1: `docker compose up -d --build` sobe o app na porta 3000 e `GET /` responde 200 (R02).
- A01.2: `npm test` passa (lint, typecheck e testes), e a suíte de testes cobre a regra de lotação via DB (R07).
- A01.3: seed cria organizadores A e B e um participante; rodar duas vezes não duplica registros (R09, R13).
- A01.4: `docker compose down` encerra o container (harness).

**F02 Contas, sessão e papéis**
- A02.1: participante se cadastra (nome, e-mail, senha), entra e sai (R09).
- A02.2: participante acessando `/org` recebe 403; visitante é redirecionado ao login (R13).
- A02.3: organizador entra com credenciais da seed (R13).

**F03 Gateway simulado**
- A03.1: cartão com menos de 16 dígitos é rejeitado antes de qualquer ingresso ser criado (R08).
- A03.2: final 0001 resulta em `confirmed` entre 2 e 5 s; final 0004 resulta em `declined` entre 30 e 40 s (R08).
- A03.3: a resposta do gateway não bloqueia a resposta HTTP de quem chama (R08, R06).

**F04 Eventos do organizador**
- A04.1: criação com data passada ou lotação 0 é rejeitada; evento nasce `draft` (R01).
- A04.2: edição que reduz lotação abaixo das ocupadas é rejeitada; aumento é aceito; mudança de preço não altera compras anteriores (R03).
- A04.3: organizador B recebe 404 ao abrir a gestão do evento do organizador A (R13, R04).
- A04.4: publicar um rascunho o torna visível na vitrine (R02).

**F05 Vitrine e compra**
- A05.1: vitrine sem rascunho e sem cancelado (R02).
- A05.2: compra com cartão 0001 fica `confirmed` em até 5 s e aparece em "Meus ingressos" com código de 8 caracteres (R09, R10).
- A05.3: lotação 5 com 30 compras simultâneas gera exatamente 5 respostas 202 e 25 409 (R07, R06).
- A05.4: evento lotado mostra "Ingressos esgotados" (R06).

**F06 Check-in e painel**
- A06.1: check-in exibe cada uma das 5 mensagens na ordem de R11.
- A06.2: painel mostra os números esperados de Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados (R13, R05, R10).

**F07 Cancelamento**
- A07.1: após cancelamento, confirmados viram `refunded` e pendentes `cancelled` em até 10 s (R12).
- A07.2: resposta do gateway tardia não altera os status congelados (R12, R08).
- A07.3: evento cancelado não aceita compra nem edição, e sai da vitrine (R12, R02).

**F08 API de parceiros**
- A08.1: sem `X-Api-Key` ou com chave inválida, as três rotas respondem 401 `unauthorized` (contrato).
- A08.2: corpo inválido → 422 `invalid_request`; evento inexistente, rascunho ou cancelado → 404 `event_not_available`; sem vaga → 409 `sold_out` (R06, R02).
- A08.3: compra pela API com cartão 0004 fica `declined` em 45 s e libera a vaga (R08, R05).

## 6. Critérios cross-feature (uma por dependência)

- **X1 F01→F02**: a seed de F01 cria os usuários que F02 usa para login (R09, R13).
- **X2 F01→F03**: a tabela `tickets` de F01 aceita a atualização de status feita pelo gateway (R10).
- **X3 F02→F04**: a sessão de organizador de F02 identifica o dono dos eventos de F04 (R13).
- **X4 F03→F05**: a compra de F05 cria ingresso `pending` e o gateway de F03 o resolve sem bloquear (R06, R08).
- **X5 F04→F05**: só eventos publicados de F04 aparecem e aceitam compra em F05 (R02).
- **X6 F05→F06**: ingressos confirmados de F05 aparecem no painel e no check-in de F06 (R11, R13).
- **X7 F05→F07**: o cancelamento de F07 altera os ingressos criados por F05 e congela os status (R12).
- **X8 F05→F08**: a API de F08 usa a mesma função de compra de F05, com a mesma lotação (R07).

## 7. Fora de escopo

Deploy em nuvem; gateway real; envio de e-mail; app mobile; design visual além do mínimo funcional; cadastro de organizador pela interface (organizadores vêm da seed); mais de um ingresso por compra; mapa de assentos; transferência ou cancelamento de ingresso pelo participante; atualização em tempo real (sem websocket); reembolso real.

## 8. Artefatos

- Spec, plano e contrato por feature em `docs/features/<ID>/`.
- Estado em `docs/state.json`.
- Relatórios de avaliação em `docs/evaluations/`.
- Fluxo do avaliador em `docs/fluxo-avaliador.md`.
