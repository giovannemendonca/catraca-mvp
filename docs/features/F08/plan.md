# F08 Plano

1. `src/routes/partner.js`: middleware `requirePartnerKey` (comparação em tempo constante) responde 401. `GET /events` lista publicados com `availableSeats`. `POST /events/:id/purchases` valida corpo (422), confere evento (404), garante usuário comprador sem senha e chama `purchaseTicket` (409 sold_out, 202). `GET /tickets/:id` responde o ingresso ou 404.
2. Erro de JSON malformado vira 422 `invalid_request`.
3. `src/app.js` monta o router em `/api/partner`.
4. Testes em `tests/f08-api-parceiros.test.js` cobrem A08.1 e A08.2 e o formato de GET /tickets.
