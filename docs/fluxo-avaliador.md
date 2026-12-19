# Fluxo do avaliador: resultado por passo

Data: 2026-12-19. Commit da main verificado: `460e024` (gates `npm test` passam com 30 testes).

Legenda: PASS = verificado com evidência; FAIL = falhou; NAO VERIFICADO = não executado, com motivo.

## Limitações do ambiente

- O WSL Ubuntu não resolve o resolvedor DNS configurado (`10.20.1.18/.19` não respondem; `1.1.1.1` e `8.8.8.8` respondem). Sem isso, `docker compose up --build` não consegue baixar `node:22-bookworm-slim` nem rodar `npm ci` no build. Build de teste com a imagem local `node:25.6.0-slim` também falhou no `npm ci` pelo mesmo motivo.
- Consequência: a subida por Docker, a derrubada e o C03 a C05 do F01 não foram verificados. Os testes foram rodados no Windows com Node 22.23.2.
- Corrigir exige editar `/etc/resolv.conf` no WSL como root. Não foi feito.

## Passos

Observação: o enunciado cita 18 passos. Neste contexto a lista de verificações do fluxo tem 12 itens. Os itens 13 a 18 não foram identificados com certeza e não foram verificados.

| # | Verificação | Resultado | Evidência |
|---|-------------|-----------|-----------|
| 1 | Vitrine não mostra rascunho nem cancelado | PASS | Avaliação F05 (8979014), C02 |
| 2 | Data passada rejeitada na criação | PASS | Avaliação F04 (3f99a3e), C02: 422 e nenhum evento criado |
| 3 | Compra pela vitrine com cartão 0001 fica confirmada em até 5 s | PASS | Avaliação F05 (8979014), C03: confirmada em 4533 ms (margem pequena) |
| 4 | Compra 0004 pela API fica declined em 45 s e libera vaga | PASS | Reavaliação F08 (d18d445), C08: disponíveis 4 antes, 3 durante o pending, recusa em ~36 s, 4 depois |
| 5 | Sold out: vitrine "Ingressos esgotados" e API 409 `sold_out` | PASS | F05 C05 e F08 C07 |
| 6 | Redução de lotação abaixo das ocupadas rejeitada; aumento aceito | PASS | Avaliação F04, C05 e C06 |
| 7 | Painel com os números esperados | PASS | Avaliação F06 (8d34e48), C07: 3 confirmados, 1 pendente, 1 check-in, 6 vagas, receita R$ 150,00, 1 estornado |
| 8 | Check-in com as cinco mensagens | PASS | Avaliação F06, C02 a C06. O cenário de evento cancelado foi montado alterando o status no banco |
| 9 | Organizador B sem acesso ao evento de A (lista e URL) | PASS | Avaliação F04, C08 e C11; avaliação F07, C07 |
| 10 | Cancelamento: refunded e cancelled, status congelados | PASS | Avaliação F07 (c8ba141), C02 e C03: status mantidos 45,9 s depois |
| 11 | Rajada de 30 compras com lotação 5: 5 × 202 e 25 × 409, em dois eventos | PASS | Avaliação F05, C04 (dois eventos, mesmo resultado). Teste automatizado `A05.3` também cobre |
| 12 | Respostas 401, 422 e 404 corretas | PASS | Avaliação F08, C02 a C05 (antes da reavaliação do JSON malformado, corrigido em d18d445) |
| 13 a 18 | Não identificados neste contexto | NAO VERIFICADO | Ver observação acima |
| — | Subida com `docker compose up -d --build` e `GET /` em 3000 | NAO VERIFICADO | Bloqueado pelo DNS do WSL |
| — | Fluxo completo em um clone limpo da main, em sequência | NAO VERIFICADO | Não executado como uma única passada; cada item foi verificado em avaliações por commit de feature |

## Pendências conhecidas

- F01 foi avaliado como APROVADO COM RESSALVAS: os itens C03 a C05 (Docker) não foram verificados.
- F08 foi reprovado na primeira avaliação (JSON malformado respondia 400 HTML), corrigido e reavaliado como APROVADO no commit d18d445 (PR #7 mesclado).
- Merge do F07 com a `main` (commit `0ccb123`) não foi reavaliado; a mudança foi só a resolução de conflito em `organizer.js`.
- A checagem de status do cancelamento fica antes do `BEGIN IMMEDIATE` (`src/cancel.js`). Duas requisições concorrentes de cancelamento poderiam passar; apontado na avaliação F07.
