# F08 Contrato de avaliação

Pré-requisitos: F01 a F05 aplicados; `npm ci`; app em porta e banco próprios (`PORT=3108 PARTNER_API_KEY=<chave de teste> DB_PATH=<arquivo novo> node src/server.js`) após `npm run seed`; evento publicado de A (id conhecido), um rascunho e um cancelado.

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | `GET /api/partner/events` sem header, e com chave errada; idem para `POST` e `GET /tickets/1` | 401 com `{"error":"unauthorized"}` nas três rotas. (A08.1) |
| C03 | `GET /api/partner/events` com chave correta | 200; lista só o publicado, com `id,name,startsAt,priceCents,availableSeats`, com `id` string. (R02, R05) |
| C04 | `POST /api/partner/events/<id>/purchases` com e-mail mal formado, sem cartão, cartão com 15 dígitos | 422 `invalid_request` em cada caso. (A08.2) |
| C05 | Mesmo POST com id de rascunho, de cancelado e inexistente | 404 `event_not_available`. (A08.2, R02) |
| C06 | POST válido com cartão final 0001 | 202 com `ticketId` string, `code` de 8 caracteres e `status: pending`. (A08.2) |
| C07 | Repetir POST até lotação esgotar (lotação 5 com 5 compras) | Próxima resposta 409 `{"error":"sold_out"}`. (A08.2, R06) |
| C08 | POST com cartão final 0004; consultar `GET /api/partner/tickets/<ticketId>` a cada segundo | Status `declined` entre 30 e 40 s; `availableSeats` do evento volta a subir em 1. (A08.3, R08, R05) |
| C09 | `GET /api/partner/tickets/999999` | 404 `ticket_not_found`. (contrato) |
| C10 | Compra pela API e pela vitrine no mesmo evento de lotação 5 | Total de ingressos criados nunca passa de 5. (R07, X8) |
| C11 | Conferir o tipo JSON de `id` (lista), `ticketId` (compra e consulta) e `eventId` (consulta) | Todos são strings, como no contrato fixo do brief. (A08.2) |
