# F05 Contrato de avaliação

Pré-requisitos: F01 a F04 aplicados; `npm ci`; app em porta e banco próprios (`PORT=3105 DB_PATH=<arquivo novo> node src/server.js`) após `npm run seed` com o mesmo banco; evento publicado de teste criado pelo organizador A.

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | Vitrine `GET /` como visitante, com um rascunho e um evento cancelado no banco | Rascunho e cancelado não aparecem; publicado aparece. (A05.1, R02) |
| C03 | Login participante; `POST /events/<id>/buy` com cartão `4111111111110001` | 202 com código de 8 caracteres; status `pending`; em até 5 s o ingresso vira `confirmed` no banco e aparece em `/meus-ingressos`. (A05.2, R09, R10) |
| C04 | Rajada de 30 `POST /events/<id>/buy` simultâneos em evento de lotação 5, com gateway que não resolve | Exatamente 5 respostas 202 e 25 respostas 409; 5 ingressos no banco. (A05.3, R07) |
| C05 | Após C04, `GET /` | Evento aparece com "Ingressos esgotados". (A05.4, R06) |
| C06 | Compra com cartão de 15 dígitos | 422; nenhum ingresso criado. (R08) |
| C07 | Compra em evento rascunho | 404 `event_not_available`; nenhum ingresso criado. (R02) |
| C08 | Leitura de `src/tickets.js` | Transação com `BEGIN IMMEDIATE`; `gateway.submit` chamado após `COMMIT`. (R07, R06) |
