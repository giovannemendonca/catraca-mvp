# F06 Plano

1. `src/checkin.js`: `checkIn(db, event, code)` avalia, nesta ordem: inexistente ou de outro evento; evento cancelado; não confirmado; já com check-in; senão marca `checked_in`.
2. `src/panel.js`: `eventPanel(db, event)` calcula os seis indicadores; Receita soma `price_cents` (preço da compra) dos confirmados; vagas usam `occupiedCount` (F04).
3. `src/routes/organizer.js`: página de gestão mostra o painel e um formulário de check-in; `POST /org/events/:id/checkin` responde a mensagem.
4. Testes em `tests/f06-checkin.test.js` (A06.1 e A06.2 em nível de módulo, com banco em memória).

Mapeamento critério → item do contrato: A06.1 → C02 a C06; A06.2 → C07; R13 de acesso (404 a outro dono) → C08.
