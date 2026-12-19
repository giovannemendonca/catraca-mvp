# F07 Plano

1. `src/cancel.js`: `cancelEvent` exige evento publicado; em `BEGIN IMMEDIATE` atualiza evento, confirmados (`refunded`) e pendentes (`cancelled`).
2. `src/routes/organizer.js`: `POST /org/events/:id/cancel` e botão de cancelamento com confirmação na página de gestão (só para publicado).
3. Testes em `tests/f07-cancelamento.test.js`: transição, congelamento com `resolveTicket`, bloqueio de compra, edição e republicação.

Mapeamento critério → item do contrato: A07.1 → C02; A07.2 → C03; A07.3 → C04, C05, C06; acesso de outro organizador (R13) → C07.
