# F05 Plano

1. `src/tickets.js`: `purchaseTicket` faz `BEGIN IMMEDIATE`, confere publicado, confere vaga com `occupiedCount`, gera código único, insere `pending` e faz `COMMIT`. Só depois chama `gateway.submit`.
2. `src/routes/storefront.js`: `GET /` (vitrine), `GET /events/:id` (página com compra), `POST /events/:id/buy` (participante; 202, 409 sold_out, 404 indisponível, 422 cartão), `GET /meus-ingressos`.
3. `src/app.js` monta o router e expõe `app.locals.gateway`; `src/server.js` cria o gateway e reagenda pendentes na subida.
4. Testes em `tests/f05-vitrine.test.js`: vitrine, compra com 0001, rajada de 30 com lotação 5 (gateway de substituição para manter pendentes), cartão inválido.
